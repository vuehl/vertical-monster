import {heroRank,maxHeroRank,nextForms} from './companion-progress.js';

export const talentSteps=6;
export const talentCost=8;
export const stageNodeCount=hero=>maxHeroRank(hero)===2?talentSteps:3;
export function talentProgress(p,hero){
  const entry=p.growth.heroes[hero];
  return Math.max(entry.talentStep||0,(heroRank(hero,entry.form)-1)*3);
}
export function talentCompletion(p,hero){
  if(hero!==4&&hero!==16)return 0;
  const optional=hero===4?1:0;
  const lit=talentProgress(p,hero)+(optional&&p.growth.heroes[hero].talentSpark?1:0);
  return Math.round(100*lit/(talentSteps+optional));
}
export function talentMultiplier(p,hero){
  return 100+4*(talentProgress(p,hero)+(p.growth.heroes[hero].talentSpark?1:0));
}
// Combat already grants 12 percentage points at each change of form.
export function withTalents(stats,p,hero){
  const entry=p?.growth?.heroes?.[hero];
  if(!entry)return stats;
  const extra=talentMultiplier(p,hero)-(100+12*(heroRank(hero,entry.form)-1));
  return extra?{...stats,damage:(stats.damage||0)+extra/100}:stats;
}

export function pendingTalentForm(p,hero){
  const entry=p.growth.heroes[hero],rank=heroRank(hero,entry.form);
  if(talentProgress(p,hero)!==rank*stageNodeCount(hero))return;
  return nextForms(hero,entry.form)[entry.talentSwift?1:0];
}
export function confirmTalentPromotion(p,{hero,from,to}){
  if(![4,16].includes(hero)||!p.league.includes(hero))throw Error('尚未拥有可进阶的角色');
  const entry=p.growth.heroes[hero];
  if(!to||entry.form!==from||pendingTalentForm(p,hero)!==to)throw Error('当前没有可激活的进阶');
  entry.form=to;entry.failures=0;delete entry.talentSwift;
  if(!p.forms.includes(to))p.forms.push(to);
  p.counters.evolutions=(p.counters.evolutions||0)+1;
  return {from,form:to,step:entry.talentStep};
}
export function talentNode(p,hero,node){
  const entry=p.growth.heroes[hero],step=talentProgress(p,hero);
  const swift=node==='swift',spark=node==='spark';
  const n=swift?3:spark?4:node;
  const key=n<=stageNodeCount(hero)?'middle':'high';
  const windFast=[58,59].includes(entry.form)||entry.talentSwift===true;
  const exclusive=hero===16&&step>=3&&n===3&&(swift!==windFast);
  const lit=!exclusive&&(spark?!!entry.talentSpark:step>=n);
  const pending=!!pendingTalentForm(p,hero);
  const ready=!pending&&!exclusive&&!lit&&(spark?step>=4:n===step+1);
  const cost=talentCost,crystals=p.growth.crystals[key];
  const reason=lit?'已点亮':exclusive?'已选择另一条路线':pending?'先激活角色进阶':!ready?'先点亮前置天赋':
    !(p.biomes?.forest>=1)?'通关普通后开放':crystals<cost?'晶石不足':'';
  return {key,cost,crystals,lit,ready,reason};
}
export function activateTalent(p,{hero,node}){
  if(![4,16].includes(hero)||!p.league.includes(hero))throw Error('尚未拥有可进阶的角色');
  const main=Number.isInteger(node)&&node>=1&&node<=talentSteps;
  if(!main&&!(hero===16&&node==='swift')&&!(hero===4&&node==='spark'))throw Error('无效的天赋节点');
  const state=talentNode(p,hero,node);
  if(state.reason)throw Error(state.reason);
  const entry=p.growth.heroes[hero];
  p.growth.crystals[state.key]-=state.cost;
  if(node==='spark')entry.talentSpark=true;
  else entry.talentStep=node==='swift'?3:node;
  if(node==='swift')entry.talentSwift=true;
  return {form:entry.form,step:talentProgress(p,hero),pending:pendingTalentForm(p,hero)};
}
// Plan against a disposable hero and wallet. The same planner quotes the UI
// and revalidates the purchase inside the existing receipted growth action.
export function talentBatch(p,hero,section,route){
  const nodes=[],g=p.growth,entry=g.heroes[hero];
  const key=section===1?'middle':'high',plan={nodes,key,chooseRoute:false,cost:0};
  if(![4,16].includes(hero)||!p.league.includes(hero)||!entry)return plan;
  const length=stageNodeCount(hero);
  if(section!==1&&!(hero===16&&section===2))return plan;
  const end=section*length,step=talentProgress(p,hero);
  if(step<(section-1)*length||step>end)return plan;
  const draft={...p,growth:{...g,heroes:{...g.heroes,[hero]:{...entry}},crystals:{...g.crystals}}};
  function buy(node){
    if(talentNode(draft,hero,node).reason)return false;
    activateTalent(draft,{hero,node});nodes.push(node);plan.cost+=talentCost;return true;
  }
  for(let n=step+1;n<=end;n++){
    // Buy the optional leaf only out of surplus after budgeting the main path.
    if(hero===4&&n>=5&&!draft.growth.heroes[hero].talentSpark
        &&draft.growth.crystals[key]>=(end-n+2)*talentCost)buy('spark');
    const fork=hero===16&&n===3;
    if(!buy(fork&&route==='swift'?'swift':n))break;
    if(fork&&route!=='swift'&&route!==3)plan.chooseRoute=true;
  }
  return plan;
}
export function activateTalentBatch(p,{hero,section,route,nodes}){
  const plan=talentBatch(p,hero,section,route);
  if(plan.chooseRoute||plan.nodes.length<3||!Array.isArray(nodes)||nodes.length!==plan.nodes.length
      ||plan.nodes.some((id,i)=>id!==nodes[i]))throw Error('可点亮的天赋已变化，请重新选择');
  for(const node of plan.nodes)activateTalent(p,{hero,node});
  return {nodes:plan.nodes,step:talentProgress(p,hero),cost:plan.cost};
}
