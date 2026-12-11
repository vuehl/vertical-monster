// Lit folds and shadowed hollows of the smoke front, sampled in polar
// coordinates. Columns wrap around the ring. Rows progress from the hole
// to the outer wisps. Each six-bit sample contains opacity and light.
export const oniWaveStyle=7,oniWaveDuration=.46;
const cell=160,side=4,columns=128,rows=25;
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const smoke=
  '~MA~CI~/A~rAI~CA~EIAIIIAAII~DAIII~EAII~RAI~LAI~lA~AI~AQII~AAI~AQ~PIAAAIAIIA~AIAIAAAIAAA~LIAIIAAA'+
  '~JIAAAII~DAI~FAIAAA~CIAAAIIYggooYYQ~AIQ~AYQ~BIQQQY~AQYQ~HIQQQ~DIAAAIIQQQ~AIQIIIQQ~PIA~CIKNN~AI~B'+
  'A~FIQQIIAIAISgwwowwogYQQYgogYYY~DQYYZZYgoYQQ~BIQIIQYQYQQQYYQIIAAIIggQIIIQQIIIQQ~AIQQYQYYQ~CIQ~CI'+
  'RMTbkcTRIIAIJKAQQYQYY~AQ~AIKNa~Cgoogop~Ao~AgZYYYQQYgachwwgYYQ~AIQ~EYZggQ~BIQoogQIIIYQIR~CIQYYYgg'+
  'YIIIQY~BQIIQJJJZgpiiQKKLKTTYYYggYYQQQIQIZdbkYYgggYYgghy~Bogggi~BYgggj0xoYYQY~AIYYgY~BQhgoYQQIQQY'+
  'gooYQQQYYQ~CJIRiZYggYJJRQYQQJRYQQRIIIQgooqgiljjrkagYhgggYYYaigtu0sbYggYYQgooqpoowwgghaZ~AYooopzs'+
  'ppYQQQIIQYYgYQYYQYhgogYYYQQQYhoo~AgYSJJKNKLKVmigggYRSSSZRJPbricRIIQZpoorzz0r00tlZZh~Aoggs0z321sc'+
  'YYggYQgwoqqoowwppZZaZhYYwxxxyqpqZRQYQQYYYggQQZQZhggoogYQQYZbrp~AgcWMLNOLKLenshggYaTSRabVXluuubQQ'+
  'gxxwwz+1rr001mjigooopop222/980jZYYhYYgxorpoowxyqZZaZhZg~AxqqpqiZYgg~AYogQSaZiihgooggYYYZbjjgghrn'+
  'VULVWLKVnvurqpkbTRRbcefn333lYgpxyxxy/0rz8113tqpwooppy3///98zrjhisjZpxpjiooxxzyhZaZiqz~Axpppqqjho'+
  'oggYgooabaaqiggo~AgYYabjjhhhsncbaUUWWf~ButedUUVeffn~Avuihqy0pp030yzz13331~Axz0+///+88zsmkm2lk0ys'+
  'llqx5z2zqiaZiyzxxx~Apqz1yxxpogowwqaZippgoogoggYZaaaihgotnbZibRTfesstunm~Aefefejsvvvuihpytqp1usyy'+
  'z2~A3zyxx7+/3v3087ztedevvu212uv108110zriipxyyxpoohpz0106yywowwxzrqppp~Ao~AgYZZaihpp2ujiiaQQdlrrr'+
  'lmkcdefXWVahqlvvuhgwxsrrtnkz0sv331330yy7+3vusrzzzlcSevtq111231811rz0zrhoxyyppoohpz0rz6yqooowxtsr'+
  'phgooogYYggYYYhihppusjjjZQQSkqyqjkiabdeULRQYhjuvtggwwqqrtmmt2vvv20uu2zyz2vlkihyyqdRRcljpqz0128zz'+
  '0ppssqYgxyqp~AgpyqoxyqigooopqjqpYYoogYQY~AgYZhhohjkjrqYYYZiqqqjihZacSQIIIQYhtuiYgooppqkln~Avturr'+
  'rszphmljihghpiTIIQZZgopy00yxqqoghiYYYwphgYYggoogYghhaZggoogYgoYYgoYQQQYgYYQRYYgYSbjjogggYZRZihgh'+
  'ZYZQQQIIQYYhjYQY~AohiadmvvtqsjhhhgYYdjhZYYYhZRIIQYQgggppxxgZhgYYYQQYoo~AYggogQIIQQQSYgggYYggQQYg'+
  'YIIQYY~CQYQJLTSgoggYIJIQQ~BYQQQIIQ~AYIQYgoooYYYZblthghYYgYgYQbh~AYQQQ~AIQQYQYYgogYQ~AYQQIQggYQQQ'+
  'YYgYQ~BIJQ~AYQYYIAQYQIIIQQQIIIQQQIIAAAQgggQI~AAIIIYYQ~AIQYYYQIIQgoggYQQYZahYYY~AQYQQR~AYQ~DIQIQQ'+
  'QYYgQQQ~AYQQIQYY~BQYYQQ~CI~EQAA~MI~BAQYgI~EAQQ~BI~AQ~AIYgYY~CQYQQQI~BQII~AQI~DA~AIQYY~DQYQIIIQII'+
  'QQQIQQ~HIQQIIAAAIIIAAA~GI~CAQYI~EAIQ~JIQYQYIIQQIIQ~DIQ~BIQI~HAIIAI~FQ~LIA~HI~IAIA~AIAAAIIIAIYI~E'+
  'A~AIAA~CIAII~AQ~RIA~CI~FA~UIAIIAAA~BI~QA~FI~EAII~AA~AIAAA~SI~CA~CIA~BIAIIA~MIA~BI~GAI~SAI~LAII~B'+
  'AII~CA~LI~NA~FIAA~GI~/A~HAIAAII~BAI~QAI~AAII~/A~qA';
let atlas;
function prepare(){
  const alpha=new Float32Array(columns*rows),light=new Float32Array(alpha.length);
  let offset=0;
  for(let j=0;j<smoke.length;){
    const repeats=smoke[j]==='~'?4+alphabet.indexOf(smoke[++j]):1;
    if(repeats>1)j++;
    const sample=alphabet.indexOf(smoke[j++]),a=((sample>>3)/7)**2;
    alpha.fill(a,offset,offset+repeats);
    // Interpolate premultiplied light so clear pixels cannot darken a fine edge.
    light.fill(a*(sample&7)/7,offset,offset+repeats);offset+=repeats;
  }
  const canvas=document.createElement('canvas');canvas.width=canvas.height=cell*side;
  const ctx=canvas.getContext('2d'),field=new Float32Array(cell*cell*4);
  for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
    const dx=x+.5-cell/2,dy=y+.5-cell/2,a=Math.atan2(dy,dx);
    const i=(y*cell+x)*4,r=Math.hypot(dx,dy)*224/cell;
    field[i]=a*columns/(2*Math.PI)+columns;
    field[i+1]=(r-36)/3.5;
    // Inner and outer lips drift in opposite directions within each fold.
    field[i+2]=(.35+(r-62)/29)*(2.3*Math.sin(6*a+.3)+1.5*Math.cos(9*a-.7));
    field[i+3]=1.6*Math.cos(5*a-.4)+.85*Math.sin(12*a)+.11*(r-78);
  }
  return {canvas,ctx,field,alpha,light,frame:ctx.createImageData(cell,cell),ready:new Uint8Array(16)};
}

function bake(tile){
  if(atlas.ready[tile])return;
  const {field,alpha,light,frame,ctx}=atlas,pixels=frame.data;
  const phase=tile/15-.5;
  for(let i=0;i<pixels.length;i+=4){
    const v=field[i+1]-phase*field[i+3];
    if(v<0||v>=rows-1){pixels[i+3]=0;continue;}
    const u=field[i]+phase*field[i+2],col=Math.floor(u),row=Math.floor(v)*columns;
    const left=row+(col&127),right=row+((col+1)&127);
    const du=u-col,dv=v-Math.floor(v);
    const tl=(1-du)*(1-dv),tr=du*(1-dv),bl=(1-du)*dv,br=du*dv;
    const a=alpha[left]*tl+alpha[right]*tr+alpha[left+columns]*bl+alpha[right+columns]*br;
    if(a<.006){pixels[i+3]=0;continue;}
    const ink=(light[left]*tl+light[right]*tr+light[left+columns]*bl+light[right+columns]*br)/a;
    // Earth shadow #745432, the original ochre #d9ae70 and an ivory crest.
    const ochre=Math.min(1,2*ink),crest=Math.max(0,2*ink-1);
    pixels[i]=116+101*ochre+38*crest;pixels[i+1]=84+90*ochre+68*crest;
    pixels[i+2]=50+62*ochre+91*crest;pixels[i+3]=255*a;
  }
  ctx.putImageData(frame,(tile%side)*cell,Math.floor(tile/side)*cell);
  atlas.ready[tile]=1;
}
export function oniWaveAtlas(tile){
  atlas??=prepare();
  if(tile===undefined){
    for(let i=0;i<16;i++)bake(i);
  }else bake(tile);
  return atlas.canvas;
}
export function paintOniWave(ctx,radius,t){
  const i=Math.min(15,Math.floor(t*16));
  const r=radius*(1-.92*(1-t)*(1-t));
  ctx.globalAlpha=Math.min(1,t/.08,(1-t)/.55);
  ctx.drawImage(oniWaveAtlas(i),i%side*cell,Math.floor(i/side)*cell,cell,cell,-r,-r,2*r,2*r);
}
