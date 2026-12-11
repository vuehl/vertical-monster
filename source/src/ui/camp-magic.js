// Artwork coordinates are shared by the backdrop, spell light and hero feet.
export function campPortalLayout(width,height,viewport={}){
  const fullW=viewport.width||width,fullH=viewport.height||height;
  const scale=Math.max(fullW/922,fullH/2048);
  const w=922*scale,h=2048*scale;
  const x=(fullW-w)/2-(viewport.x||0),y=(fullH-h)/2-(viewport.y||0);
  return {x,y,width:w,height:h,cx:x+w*.5,floorY:y+h*1127/2048,scale};
}

// Only this small transparent tile changes; the full-screen illustration and
// controls keep their cached textures on the native renderer.
export function createCampMagic(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const crop={x:20,y:430,width:882,height:840},raster=.625;
  canvas.width=Math.ceil(crop.width*raster);canvas.height=Math.ceil(crop.height*raster);
  const mote=document.createElement('canvas');mote.width=mote.height=32;
  const m=mote.getContext('2d'),light=m.createRadialGradient(16,16,0,16,16,16);
  light.addColorStop(0,'rgba(255,248,255,1)');light.addColorStop(.15,'rgba(225,198,255,.95)');
  light.addColorStop(.4,'rgba(163,109,255,.5)');light.addColorStop(1,'rgba(139,72,255,0)');
  m.fillStyle=light;m.fillRect(0,0,32,32);
  // A small deterministic mist texture breaks up the light into soft wisps.
  // Built once and reused; no per-frame pixel readback or full-screen blur.
  const mist=document.createElement('canvas');mist.width=mist.height=192;
  const mc=mist.getContext('2d');
  for(let i=0;i<78;i++){
    const x=(i*73.13)%192,y=(i*117.71)%192,r=6+(i*13%23);
    const fog=mc.createRadialGradient(x,y,0,x,y,r);
    fog.addColorStop(0,'rgba(229,192,255,'+(.13+i%4*.025)+')');fog.addColorStop(1,'rgba(138,69,228,0)');
    mc.fillStyle=fog;mc.fillRect(x-r,y-r,r*2,r*2);
  }
  let frame=-1;
  function glow(x,y,rx,ry,color,alpha){
    ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);
    const g=ctx.createRadialGradient(0,0,0,0,0,rx);
    g.addColorStop(0,'rgba('+color+','+alpha+')');g.addColorStop(.55,'rgba('+color+','+alpha*.6+')');g.addColorStop(1,'rgba('+color+',0)');
    ctx.fillStyle=g;ctx.fillRect(-rx,-rx,rx*2,rx*2);ctx.restore();
  }
  function spark(x,y,size,alpha){
    ctx.globalAlpha=alpha;ctx.drawImage(mote,x-size/2,y-size/2,size,size);
  }
  // Tapered ribbons have different angular speeds and breathing curves. Their
  // bright cores travel with the flow, rather than rotating a dotted outline.
  function ribbon(t,phase,speed,strength,outer=137){
    const points=[],turn=phase-t*speed,steps=80;
    for(let j=0;j<=steps;j++){
      const u=j/steps,a=turn+(u-1)*3.9+Math.sin(u*6.8+t*.55+phase)*.075;
      const r=61+(outer-61)*Math.pow(u,.78)+Math.sin(u*10-t*.7+phase)*2.5+Math.sin(u*26-t*1.25+phase)*.75;
      const width=Math.pow(Math.sin(u*Math.PI),.8)*(15+4.6*Math.sin(u*5+phase+t*.7))*(1+.10*Math.sin(u*19-t*1.65+phase));
      points.push({x:Math.cos(a),y:Math.sin(a),r,width});
    }
    function shape(spread){
      ctx.beginPath();
      for(let j=0;j<=steps;j++){
        const p=points[j],r=p.r+p.width*spread;
        if(j)ctx.lineTo(p.x*r,p.y*r);else ctx.moveTo(p.x*r,p.y*r);
      }
      for(let j=steps;j>=0;j--){const p=points[j],r=p.r-p.width*spread;ctx.lineTo(p.x*r,p.y*r);}
      ctx.closePath();
    }
    for(const [spread,color,alpha] of [[2.8,'93,20,231',.038],[1.9,'137,33,255',.085],[1.15,'170,34,250',.23],[.70,'235,70,241',.31]]){
      shape(spread);ctx.fillStyle='rgba('+color+','+alpha*strength+')';ctx.fill();
    }
    // The hottest part is a long pink-white streak with a soft violet wake.
    const at=steps*(.69+.065*Math.sin(t*.83+phase)),lo=Math.floor(at),blend=at-lo;
    const p0=points[lo],p1=points[lo+1];
    const hx=p0.x*p0.r*(1-blend)+p1.x*p1.r*blend,hy=p0.y*p0.r*(1-blend)+p1.y*p1.r*blend;
    const hot=ctx.createRadialGradient(hx,hy,0,hx,hy,78);
    hot.addColorStop(0,'rgba(255,238,255,'+.90*strength+')');
    hot.addColorStop(.18,'rgba(255,183,242,'+.76*strength+')');
    hot.addColorStop(.48,'rgba(245,103,250,'+.39*strength+')');hot.addColorStop(1,'rgba(178,59,255,0)');
    shape(.44);ctx.fillStyle=hot;ctx.fill();
    shape(.13);ctx.fillStyle=hot;ctx.fill();
    ctx.save();shape(.95);ctx.clip();ctx.rotate(turn*.23+t*.17);
    ctx.globalAlpha=.28*strength;ctx.drawImage(mist,-164,-164,328,328);ctx.restore();
    // Fine strands inside the broad light keep it from looking like a flat logo.
    for(let strand=0;strand<9;strand++){
      ctx.beginPath();
      const start=5+strand%3*3,end=steps-4-strand%4*2;
      for(let j=start;j<end;j++){
        const p=points[j],r=p.r+p.width*((strand-4)*.21)+Math.sin(j*.25+strand*1.8+t*1.35)*.9;
        if(j===start)ctx.moveTo(p.x*r,p.y*r);else ctx.lineTo(p.x*r,p.y*r);
      }
      ctx.lineWidth=strand===4?1.15:.60;ctx.strokeStyle=hot;ctx.globalAlpha=.48;ctx.stroke();ctx.globalAlpha=1;
    }
    glow(hx,hy,35,35,'231,106,255',.15*strength);
    // A few bright grains follow the ribbon itself, rather than a dotted ring.
    for(let i=0;i<7;i++){
      const life=(t*.17+i*.137+phase*.09)%1;
      const at=(.18+life*.70)*steps,j=Math.floor(at),mix=at-j;
      const a=points[j],b=points[j+1],offset=Math.sin(i*2.7)*.5;
      const ar=a.r+a.width*offset,br=b.r+b.width*offset;
      const x=a.x*ar*(1-mix)+b.x*br*mix,y=a.y*ar*(1-mix)+b.y*br*mix;
      const alpha=Math.sin(life*Math.PI)**2*(.32+.38*Math.sin(t*1.9+i)**8)*strength;
      spark(x,y,5+i%3*1.7,alpha);
    }
    ctx.globalAlpha=1;
  }
  function vortex(t,pulse){
    ctx.save();ctx.translate(461,685);ctx.scale(1,1.25);
    const haze=ctx.createRadialGradient(0,0,44,0,0,157);
    haze.addColorStop(0,'rgba(89,20,181,0)');haze.addColorStop(.17,'rgba(103,23,218,.09)');
    haze.addColorStop(.45,'rgba(134,29,232,.24)');haze.addColorStop(.68,'rgba(203,46,241,'+(.18+.035*pulse)+')');
    haze.addColorStop(.85,'rgba(117,35,227,.17)');haze.addColorStop(1,'rgba(98,24,204,0)');
    ctx.fillStyle=haze;ctx.fillRect(-157,-157,314,314);
    // Dim, smaller eddies recede into a near-black center, underneath the rim.
    for(let i=0;i<5;i++){
      const phase=i*1.51-t*(.24+i*.025),radius=25+i*10;
      ctx.beginPath();
      for(let j=0;j<=40;j++){
        const u=j/40,a=phase+u*4.1,r=radius+u*13;
        if(j)ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      ctx.lineWidth=.9;ctx.strokeStyle='rgba(144,82,227,'+(.035+i*.014)+')';ctx.stroke();
    }
    // Low-contrast outer wisps and inner eddies curl into the same dark opening.
    for(let i=0;i<24;i++){
      const phase=i*2.399-t*(.60+i%4*.12),span=1.3+(i%5)*.31;
      const radius=80+(i*17%65),alpha=.06+(i%4)*.018;
      ctx.beginPath();
      for(let j=0;j<=34;j++){
        const u=j/34,a=phase+u*span,r=radius-(1-u)*22+Math.sin(u*8+i+t*.6)*2;
        if(j)ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      ctx.lineWidth=1.6+i%3;ctx.strokeStyle='rgba(173,67,245,'+alpha*.8+')';ctx.stroke();
      ctx.lineWidth=.65;ctx.strokeStyle='rgba(211,124,255,'+alpha*1.3+')';ctx.stroke();
    }
    ribbon(t,.35,2.05,1,141);
    ribbon(t,3.63,1.88,.94,138);
    ribbon(t,1.9,.92,.32,145);
    // Sparse, tiny embers move inward; the continuous ribbons carry the shape.
    for(let i=0;i<30;i++){
      const life=(t*.20+i*.618034)%1,r=121*Math.pow(1-life,1.05)+4;
      const a=i*2.399-t*1.45-life*4.9,size=3.4+i%4*.85;
      for(let tail=1;tail>=0;tail--){
        const q=a+tail*.038;
        spark(Math.cos(q)*r,Math.sin(q)*r,size*(1-tail*.25),Math.sin(life*Math.PI)*(.76-tail*.3));
      }
    }
    ctx.globalAlpha=1;ctx.restore();
  }
  function draw(now,calm=false){
    const next=calm?0:Math.floor(now*30/1000);
    if(next===frame)return {canvas,frame,crop};
    frame=next;const t=next/30,pulse=.5+.5*Math.sin(t*1.55);
    ctx.setTransform(raster,0,0,raster,-crop.x*raster,-crop.y*raster);ctx.clearRect(crop.x,crop.y,crop.width,crop.height);
    ctx.globalCompositeOperation='source-over';
    ctx.save();ctx.beginPath();ctx.moveTo(315,963);ctx.lineTo(315,634);
    ctx.bezierCurveTo(305,415,622,415,615,634);ctx.lineTo(615,963);ctx.closePath();ctx.clip();
    // Opaque depth removes the painted vortex while preserving the stone frame.
    const depth=ctx.createRadialGradient(461,685,32,461,720,295);
    depth.addColorStop(0,'#0c061b');depth.addColorStop(.32,'#180b2d');
    depth.addColorStop(.64,'#35204f');depth.addColorStop(1,'#63358b');
    ctx.fillStyle=depth;ctx.fillRect(300,440,330,530);
    ctx.globalCompositeOperation='lighter';
    vortex(t,pulse);
    ctx.restore();
    ctx.globalCompositeOperation='lighter';
    glow(461,720,205,280,'159,82,236',.055+.035*pulse);
    glow(461,916,102,139,'151,76,230',.035+.02*pulse);
    glow(461,980,163,26,'176,70,255',.07+.025*pulse);
    glow(461,1127,437,124,'191,99,255',.17+.13*pulse);
    ctx.save();ctx.translate(461,1127);ctx.scale(1,.245);
    ctx.beginPath();ctx.arc(0,0,403,0,Math.PI*2);ctx.lineWidth=8;ctx.strokeStyle='rgba(244,194,255,'+(.15+.22*pulse)+')';ctx.stroke();
    ctx.rotate(t*.32);
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3;
      ctx.beginPath();ctx.arc(0,0,397,a,a+.55);ctx.lineWidth=6;ctx.strokeStyle='rgba(255,243,255,.82)';ctx.stroke();
      const x=Math.cos(a+.55)*397,y=Math.sin(a+.55)*397;
      ctx.fillStyle='#fff7ff';ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    ctx.globalCompositeOperation='source-over';
    return {canvas,frame,crop};
  }
  return {draw,dispose(){canvas.width=canvas.height=mote.width=mote.height=mist.width=mist.height=1;frame=-1;}};
}
