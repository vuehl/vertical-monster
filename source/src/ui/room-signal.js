export function roomSignal(el,run,location,{still=false}={}){
  const hud=run.ui,room=run.survival;
  const title=run.tutorial?'新手试炼':room.boss?'首领挑战':room.bossMonster?'守护者来袭':'战斗开始';
  const goal=run.tutorial&&!room.boss
    ? (room.encounters.length?'留意精英，躲开攻击':'拖动摇杆移动，震震会自动攻击')+' · 坚持 '+room.duration+' 秒'
    : room.boss?'击败最终首领':room.bossMonster?'击败'+room.bossMonster.name:'坚持 '+room.duration+' 秒';
  const canvas=el('canvas','exp-room-signal',[],{width:640,height:252,role:'status','aria-label':[location,title,goal].join('，')});
  const wrap=hud.modal(canvas);wrap.className='zx zx-modal-wrap exp-signal-wrap';wrap.dataset.phase='start';
  const ctx=canvas.getContext('2d'),calm=run.meta.profile.settings.reduceFlashes;
  const start=performance.now(),duration=run.tutorial?2200:1250;
  const accent=room.boss?'#ffa97f':'#f6cf91';
  function path(points,fill){
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }
  function paint(t){
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,320,126);
    const enter=calm?1:Math.min(1,t/.15),fade=calm?1:Math.min(1,(1-t)/.13);
    ctx.globalAlpha=Math.max(0,Math.min(enter,fade));ctx.translate(0,calm?0:(1-enter)*(1-enter)*9);
    const band=ctx.createLinearGradient(0,0,320,0);
    for(const [at,color] of [[0,'rgba(44,29,34,0)'],[.18,'rgba(51,35,41,.94)'],[.5,'#3b2931'],[.82,'rgba(51,35,41,.94)'],[1,'rgba(44,29,34,0)']])band.addColorStop(at,color);
    ctx.fillStyle=band;ctx.fillRect(0,23,320,91);
    const trim=ctx.createLinearGradient(0,0,320,0);trim.addColorStop(0,'transparent');trim.addColorStop(.5,accent);trim.addColorStop(1,'transparent');
    ctx.fillStyle=trim;ctx.fillRect(0,23,320,1);ctx.fillRect(0,113,320,1);
    path([[160,9],[174,23],[160,37],[146,23]],'#573d32');
    path([[160,12],[171,23],[160,34],[149,23]],accent);
    path([[163,16],[155,23],[159,23],[157,30],[165,21],[161,21]],'#6a4432');
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px sans-serif';ctx.fillStyle='#e6c8a3';ctx.fillText(location,160,46);
    ctx.font='bold 30px sans-serif';ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#583725';ctx.strokeText(title,160,73);
    const ink=ctx.createLinearGradient(0,56,0,88);ink.addColorStop(0,'#fff6d2');ink.addColorStop(1,accent);
    ctx.fillStyle=ink;ctx.fillText(title,160,71);
    ctx.font='bold 13px sans-serif';ctx.fillStyle='#fff2d5';ctx.fillText(goal,160,98);
    ctx.globalAlpha=1;window.invalidateUI?.();
  }
  if(still){
    paint(.5);
    return Promise.resolve(true);
  }
  return new Promise(resolve=>{
    function frame(){
      if(run.disposed||hud.modalEl!==wrap||!wrap.isConnected){resolve(false);return;}
      const t=(performance.now()-start)/duration;
      if(t>=1){resolve(true);return;}
      if(!calm||!canvas.dataset.painted){paint(t);canvas.dataset.painted='true';}
      requestAnimationFrame(frame);
    }
    frame();
  });
}
