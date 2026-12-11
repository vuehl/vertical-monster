export async function readRoleRadar(page){
  return page.evaluate(async()=>{
    const ctx=app.screen.querySelector('.camp-art').getContext('2d'),draw=ctx.fillText,labels=[];
    ctx.fillText=function(text,...args){
      labels.push(String(text));
      return draw.call(this,text,...args);
    };
    try{
      for(let frame=0;frame<120;frame++){
        await new Promise(requestAnimationFrame);
        const start=labels.indexOf('开局数值'),end=labels.indexOf('角色技能',start+1);
        if(start>=0&&end>start)return labels.slice(start+1,end);
      }
      throw Error('未绘制角色开局属性');
    }finally{ctx.fillText=draw;}
  });
}

export function readCombatAttributes(page){
  return page.evaluate(()=>{
    const p=app.run.player,s=p.stats,pct=n=>Number((100*n).toFixed(1))+'%';
    return ['生命 '+p.maxHp,'物攻 '+pct(s.damage*s.physical),'护甲 '+Number(s.armor.toFixed(1)),
      '移速 '+pct(s.moveSpeed),'攻速 '+pct(s.attackSpeed),'特攻 '+pct(s.damage*s.special)];
  });
}
