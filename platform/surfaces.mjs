import {CanvasPath,roundRectPath} from './path.mjs';
import {LocalURL} from './url.mjs';
// The combat atlas uses ellipses and single-radius rounded rectangles even
// when the phone exposes only the original 2D path primitives.
const pathFallbacks={
  ellipse(x,y,rx,ry,angle,start,end,ccw=false) {
    this.save();
    this.translate(x,y);this.rotate(angle);this.scale(rx,ry);
    this.arc(0,0,1,start,end,ccw);
    this.restore();
  },
  roundRect(x,y,width,height,radius=0) {
    roundRectPath(this,x,y,width,height,radius);
  },
  // A context without dash support can still stroke the minimap paths.
  setLineDash() {}
};
export function installSurfaces(D,doc,host,device,invalidate=()=>{}) {
  const rawSet=D.Element.prototype.setAttribute;
  const prop=(obj,key,get,set)=>Object.defineProperty(obj,key,{configurable:true,get,set});
  const screen=doc.getElementById('game');screen._surface=host.canvas;
  // Boot already owns the screen. Further wx.createCanvas() calls return game
  // canvases that can be copied between 2D contexts and uploaded to WebGL.
  const ios=device.platform==='ios';
  const makeCanvas=ios||!wx.createOffscreenCanvas?()=>wx.createCanvas():
    ()=>wx.createOffscreenCanvas({type:'2d',width:1,height:1});
  function surface(el) {
    if(!el._surface){
      el._surface=makeCanvas();el._surface.width=el._width??300;el._surface.height=el._height??150;
    }
    return el._surface;
  }
  for(const dim of ['width','height'])prop(D.HTMLCanvasElement.prototype,dim,function(){return surface(this)[dim];},
    function(n){const dimValue=Math.max(1,Math.floor(Number(n)||1));this['_'+dim]=dimValue;surface(this)[dim]=dimValue;if(this.isConnected)invalidate(this);});
  function wrapContext(native,el,type) {
    const cache=Object.create(null);
    // A native context can lock its own canvas and methods. The game sees the
    // DOM canvas on a separate object; native getters and methods retain their receiver.
    const facade=Object.create(native,{canvas:{value:el,enumerable:true}});
    return new Proxy(facade,{
      get(_facade,k) {
        if(k==='canvas')return el;
        if(cache[k])return cache[k];
        let v=native[k];
        // The presence of roundRect alone doesn't guarantee a usable path on
        // iOS. Keep native handling for extended radii outside the game's set.
        if(ios&&type==='2d'&&k==='roundRect'&&typeof v==='function'){
          return cache[k]=(x,y,w,h,r=0)=>typeof r==='number'&&r>=0
            ?roundRectPath(native,x,y,w,h,r):v.call(native,x,y,w,h,r);
        }
        if(type==='2d'&&typeof v!=='function'&&Object.hasOwn(pathFallbacks,k))v=pathFallbacks[k];
        if(typeof v!=='function')return v;
        if(['drawImage','createPattern','texImage2D','texSubImage2D','texImage3D','texSubImage3D','copyImageSubData'].includes(k))
          cache[k]=(...args)=>v.apply(native,args.map(a=>a?._icon?.surface()||a?._surface||a));
        // WeChat ignores this browser-only unpack setting and logs a warning
        // for every texture upload. Keep all other native WebGL calls intact.
        else if(type.startsWith('webgl')&&k==='pixelStorei')cache[k]=(parameter,value)=>{
          if(parameter!==0x9243)return v.call(native,parameter,value);
        };
        else if(['fill','stroke','clip','isPointInPath'].includes(k))cache[k]=(...args)=>{
          if(args[0] instanceof CanvasPath){args.shift().trace(native);}return v.apply(native,args);
        };
        else cache[k]=v.bind(native);
        return cache[k];
      },
      set(_facade,k,v){
        if(k==='canvas')return false;
        if(k==='font'&&typeof v==='string'&&host.fonts){
          const family=/bold|[6-9]00/i.test(v)?host.fonts.bold:host.fonts.regular;
          v=v.replace(/['"]?Ziling Swei['"]?/g,'"'+family+'"');
        }
        const written=Reflect.set(native,k,v);
        if(written&&cache[k])delete cache[k];
        return written;
      }
    });
  }
  D.HTMLCanvasElement.prototype.getContext=function(type,attrs) {
    this._contexts ||= {};
    if(!this._contexts[type]){
      const c=surface(this).getContext(type,attrs);
      if(c)this._contexts[type]=wrapContext(c,this,type);
    }
    return this._contexts[type]||null;
  };
  D.HTMLCanvasElement.prototype.toDataURL=function(...args){return surface(this).toDataURL(...args);};
  const ip=D.HTMLImageElement.prototype;
  // Only the eight reusable draft prints stay resident. Card-specific item
  // icons keep their normal visibility and atlas loading rules.
  const printPaths=['upgrade-title','challenge-success','reward-title',...['common','uncommon','rare','epic','legendary'].map(q=>'upgrade-'+q)];
  const draftSources=new Set(printPaths.map(name=>'assets/ui-paper/'+name+'.webp')),prints=new Map();
  function draftPrint(src){
    if(prints.has(src))return prints.get(src);
    const entry={};prints.set(src,entry);
    const load=host.files.loadIcon?.(src)||host.files.resolvePath(src).then(path=>new Promise((resolve,reject)=>{
      if(!path){reject(Error(src));return;}
      const image=wx.createImage();
      image.onload=()=>resolve({image,x:0,y:0,width:image.width,height:image.height,surface:()=>image});
      image.onerror=reject;image.src=path;
    }));
    entry.job=load.then(region=>entry.region=region);
    entry.job.catch(()=>prints.delete(src));
    return entry;
  }
  function setImage(el,src) {
    src=String(src);if(el._src===src)return;el._src=src;el._ready=false;
    if(el._surface&&!el._icon){
      el._surface.onload=el._surface.onerror=null;
      // Explicit disposal of a private image can release its native backing
      // before the next JS collection. Atlas pages are shared by many nodes.
      if(!src)try{el._surface.src='';}catch{}
    }
    el._surface=null;el._icon=null;el._iconRequest=null;
    // GLTFLoader creates detached HTML images for embedded textures and awaits their load.
    const embedded=LocalURL.objectFiles?.get(src),eager=el._eagerImage||!!embedded;
    // DOM pictures are decoded only when painted. Hidden legacy HUDs and
    // cards replaced before their first frame must not allocate native images.
    el._loadImage=()=>{
      if(!eager&&!el.isConnected)return;
      el._loadImage=null;if(!src)return;
      const print=!embedded&&draftSources.has(src)?draftPrint(src):null;
      if(print?.region&&!eager){
        el._icon=print.region;el._surface=print.region.image;el._ready=true;
        el.dispatchEvent(new D.Event('load'));return;
      }
      const icon=!embedded && (print?.job||host.files.loadIcon?.(src));
      if(icon){
        el._iconRequest=icon;
        icon.then(region=>{
          if(icon!==el._iconRequest)return;
          el._icon=region;el._surface=region.image;el._ready=true;
          if(el.isConnected)invalidate(el);
          el.dispatchEvent(new D.Event('load'));
        },()=>{
          if(icon===el._iconRequest)el.dispatchEvent(new D.Event('error'));
        });
        return;
      }
      const image=wx.createImage();el._surface=image;
      const finish=ok=>{if(image!==el._surface)return;el._ready=ok;if(el.isConnected)invalidate(el);el.dispatchEvent(new D.Event(ok?'load':'error'));};
      image.onload=()=>finish(true);image.onerror=()=>finish(false);
      if(embedded)image.src=embedded;
      else host.files.resolvePath(src).then(path=>{
        if(image!==el._surface)return;
        if(path)image.src=path;else finish(false);
      }).catch(error=>{console.warn('[宝可梦] 图片读取失败',src,error);finish(false);});
    };
    if(eager)el._loadImage();
    if(el.isConnected)invalidate(el);
  }
  ip.setAttribute=function(name,value){rawSet.call(this,name,value);if(name==='src')setImage(this,value);};
  prop(ip,'src',function(){return this._src||'';},function(v){this.setAttribute('src',v);});
  prop(ip,'currentSrc',function(){return this.src;});
  prop(ip,'complete',function(){return !!this._ready;});
  for(const dim of ['width','height']){
    prop(ip,'natural'+dim[0].toUpperCase()+dim.slice(1),function(){return this._ready?(this._icon||this._surface)[dim]:0;});
    prop(ip,dim,function(){return Number(this.getAttribute(dim))||(this._icon||this._surface)?.[dim]||0;},function(v){rawSet.call(this,dim,String(v));});
  }
  // Explicit Image objects also serve texture/atlas loading without a DOM node.
  function Image(w,h){const img=doc.createElement('img');img._eagerImage=true;if(w)img.width=w;if(h)img.height=h;return img;}
  return {Image,makeCanvas,screen,prepareDraftPrints(){for(const src of draftSources)draftPrint(src);}};
}
