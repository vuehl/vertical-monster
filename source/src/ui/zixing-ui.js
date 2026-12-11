import {drawSkillSocket,drawAutoSkills,drawSkillTag,skillTag,drawBasicOrbit} from './paper-hud-art.js';
import {paintPet,petEggMarker} from './pet-art.js';
import {currencyNames,currencyIcon} from './camp-currency.js';
import {researchItemIcons} from '../data/item-icons.js';
import {dockBack} from './navigation-back.js';
import {playMilestone,revealRewardPanel,chapterVictory} from './milestone-feedback.js';
import {chapterClearEmblem,tutorialRewardEmblem} from './result-emblem.js';
import {formStrip as recruitStrip,paintForm as drawRecruit} from './camp-forms.js';
import {paintCampAction,paintSaleAction,ledgerSheet,campDialogContent,challengePanel,challengeSkillArt,challengeSkillPicker,challengeBag,challengeDraft,challengeControlIcon,petEncounterPanel,petRevealBody,petRevealStage} from './challenge-panels.js';
import {monsterForSpecies} from '../data/monster-roster.js';
import {campGrowthPages} from './camp-growth-pages.js';
import {campPage,campHome,campShop,campPetShop,shopMoves,campLabHeader,labPriceArt,campSheet,place,box,label} from './camp-pages.js';
import {rankOf,campPet,petSpecialNames,shopPetPrice,dailyPetLimit,remainingPetBuys,nextPetShopReset} from '../data/camp-progress.js';
import {roomSignal} from './room-signal.js';
import {legacyScenes,isFortressRun} from '../data/scene-profile.js';
import {fortressRooms} from '../world/fortress-court.js';
import {openNextGate,visibleSurvivalGuide} from '../combat/fortress-gates.js';
import {createSurvivalSpotlight} from './survival-spotlight.js';
import {crystalNames,clearRewards,currentHeroForm,heroOffers,pets,petById} from '../data/companion-progress.js';
import {survivalDuration} from '../data/survival-stages.js';
import {tutorialGift} from '../data/first-challenge.js';
import {oniSkills} from '../data/skill-availability.js';
import {tutorialOniSkillWait,tutorialOniRecoverySeconds} from '../actors/small-oni-motion.js';
import {h as assetUrl} from '../data/config.js';
import {journeyScene} from './journey-scene.js';
import {paintLoadingSlip} from './menu-scene.js';
import {headerCutout,titleRibbon,hudPaperIcon,paperIcon,rewardPaper,rewardChest,arrivalPennant,evolutionResult,settlementTicket,battleDialogHeading,battleDialogFrame,stagePortrait,choiceMark} from './first-batch-art.js';
import {albumTab,setAlbumTabActive,profileSwitch,dockDialogClose,mountMenuDialog,openPaperPrompt,paperDecisionPanel,paperDialogTitle,standardButton,fitPaperActionLabels,standardFooter,freePaperActions} from './paper-system.js';
import {upgradeStocks,upgradeQuality,choiceQuality,choiceModel,effectScope,frameChoiceCards} from './choice-presentation.js';
import {createCollectionUI} from './collection-ui.js';
import {branchRoutePreview} from './collection-profile.js';
import {attributeRows,runAttributeRows} from './battle-attributes.js';
import {canDeploy,collectionRewards} from './collection-rules.js';
import {installReviewBattle,itemOffer,qualityBadge,planBadge} from './battle-review-ui.js';
import {runPlan,planIncludes,plannedUpgrade} from '../combat/battle-plan.js';
import {savedSeat,rememberSeat,forgetSeat,savedProgress,saveProgress} from '../network/coop-resume.js';
import {RelayRoom} from '../network/multiplayer.js';
import {askCoopCode} from '../network/coop-join-dialog.js';
import {createPeerHud} from '../network/coop-peer-hud.js';
import {drawMenuGlyph,glyphWordForSpecies,releaseGlyphCanvasCache} from '../actors/paper-glyph-art.js';
import {menuSymbol,itineraryStamp} from './menu-paper-art.js';
import {drawBattleMinimap,drawBattleHealth,drawChallengeHealth,drawBattleCooldown,mapWorldScale,drawBattleStatus,drawChallengeStatus,drawStageCaption,drawUltimateSeal,drawHudClock} from './paper-hud-art.js';
import {readyDiamondFrame} from '../effects/ultimate-ready-diamonds.js';
import {skillIcon} from './skill-art.js';
import {regionAtlas} from './region-atlas-art.js';
import {paperStages} from '../world/paper-world.js';
import {laboratory} from '../data/catalogs.js';
import {ultimateResearchBonus} from '../combat/stat-multipliers.js';
import {prepareHudImage,waitForLoadingPaint} from '../performance/loading-work.js';
import {selectGraphicsQuality} from '../performance/performance-profile.js';
import {ExperienceRing} from '../combat/experience-ring.js';
import {characters,characterForSpecies,smallOniSpecies,windRoutes,windRushMultiplier,windRushDragonBonus,speedDuration} from '../data/starter-characters.js';
import {SINGLE_STAGE,survivalStageCount,survivalEnemyLimit,enemyDifficultyText,maxUnlockedTier,defaultStarter,isLiteSpecies,playableStarter,FOREST_COMBAT_ZONES,QUIT_REWARD_MIN_SECONDS,zoneClockSeconds,zoneClockLabel,formatGameTime as time} from '../data/lite-rules.js';
import {sceneAction} from '../combat/scene-action.js';
import {COOP_ROOM_SIZE} from '../network/multiplayer-config.js';
import {setFrameRateLock} from '../performance/frame-policy.js';

export {characters,icon as paperIcon};

const destinations=[
  {id:'forest',name:'桌上世界',art:'assets/ui-paper/arena-journey.webp',station:'第一站',released:true},
  {id:'attic',name:'玩具阁楼',art:'assets/ui-paper/attic.webp',released:false},
  {id:'studio',name:'画室奇境',art:'assets/ui-paper/studio.webp',released:false},
  {id:'bookshelf',name:'书架云端',art:'assets/ui-paper/bookshelf.webp',released:false},
];
const difficulties=[
  {name:'普通',tier:0,mode:'standard',note:['第 1、2 关各 30 秒，第 4、5 关各 45 秒。第 3 关击败守护者，第 6 关击败首领。']},
  {name:'困难',tier:1,mode:'standard',note:[enemyDifficultyText(1)],locked:'完整通关普通后解锁'},
  {name:'噩梦',tier:2,mode:'standard',note:[enemyDifficultyText(2)],locked:'通关困难后解锁'},
];
const firstRoomCapLabel=tier=>'首关 '+survivalDuration(1)+' 秒 · 上限 '+survivalEnemyLimit(1,tier)+' 只';
const crystalText=({type,min,max})=>crystalNames[type]+' '+min+'–'+max+' 枚';
function tierLoot(tier){
  const loot=clearRewards[tier],extra=loot.extraCrystals;
  const odds='必得'+crystalText(loot.crystals)+(extra?'，'+extra.chance+'% 额外得'+crystalText(extra):'');
  return {odds,stars:'通关 +'+loot.stars.min+'–'+loot.stars.max+' 星尘'};
}
const crystalDrops=rewards=>[rewards?.crystals,rewards?.extraCrystals].filter(drop=>crystalNames[drop?.type]);
const difficultyName=run=>run.tutorial?'新手试炼':difficulties[run.tier??0]?.name??'普通';
const roomName=run=>run.survival
  ? (run.survival.boss?'赛博主机':fortressRooms[run.stage-1])
  : paperStages[Math.min(3,run.stage-1)];
const roomNumber=run=>run.survival?'第 '+run.stage+'/'+run.survival.stageCount+' 关':run.sanctuary?'圣地':'第 '+run.stage+' 区';
function portalMessage(run){
  const room=run.survival;
  if(!room)return '门已开启 · 留场的怪物会变强';
  if(room.boss)return run.stageCleared?'首领已击败 · 正在结算':'击败最终首领';
  return '沿门前闪烁的黄箭头进入下一关';
}
const number=n=>Math.round(Number(n)||0).toLocaleString('en-US');
function compactCounter(value){
  if(value>=1e16)return value.toExponential(1).replace('e+','e');
  for(const [unit,suffix] of [[1e12,'万亿'],[1e8,'亿'],[1e4,'万']]){
    if(value>=unit){
      const scale=value<unit*100?10:1;
      return Math.floor(value/unit*scale)/scale+suffix;
    }
  }
  return String(value);
}
const percent=n=>Number(((Number(n)||0)*100).toFixed(1))+'%';
function el(tag,cls='',children=[],attrs={}) {
  const node=document.createElement(tag);if(cls)node.className=cls;
  for(const [k,v] of Object.entries(attrs)) {
    if(k.startsWith('on'))node.addEventListener(k.slice(2),v);
    else if(k==='disabled')node.disabled=!!v;
    else if(tag==='canvas'&&(k==='width'||k==='height'))node[k]=Number(v);
    else node.setAttribute(k,String(v));
  }
  for(const child of [children].flat())if(child!==null&&child!==undefined)node.append(typeof child==='object'?child:String(child));
  return node;
}
const text=(s,cls='')=>el('p',cls,s);
const updateText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
const small=s=>el('small','zx-note',s);
const row=(...nodes)=>el('div','zx-row',nodes);
const col=(...nodes)=>el('div','zx-col',nodes);
export function itemCardContent(picture,rarity,heading,details){
  return [el('div','zx-item-hero',[el('span','zx-item-rarity',rarity),picture]),
    el('div','zx-item-copy',[el('h3','',heading),...details])];
}
export function itemDialog(title,body,actions,attrs={}){
  return el('section','zx zx-modal zx-item-dialog',[
    el('h2','',title),el('div','zx-item-body',body),el('footer','zx-item-actions',actions),
  ],attrs);
}
const card=(...nodes)=>el('div','zx-card',nodes);
function glyph(c){
  const word=c.word||c,node=el('div','zx-glyph paper-portrait '+(c.tone||''),[],{'aria-label':word});
  const canvas=el('canvas','zx-glyph-image');canvas.dataset.static='true';node.append(canvas);
  drawMenuGlyph(canvas,word);
  canvas.dataset.glyphReady='true';return node;
}
const statRow=(label,value)=>el('div','zx-stat-row',[el('b','',label),el('span','',value)]);
// Paths keep icons independent of the device's font and emoji support.
function icon(name,size=24,color='#766a88') {
  if(name==='settings')return menuSymbol('settings',size);
  const canvas=el('canvas','zx-icon',[],{width:size*2,height:size*2,'data-icon':name,'aria-hidden':true});
  canvas.dataset.static='true';canvas.style.width=size+'px';canvas.style.height=size+'px';
  const ctx=canvas.getContext('2d');ctx.scale(size/12,size/12);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.7;ctx.lineCap='round';ctx.lineJoin='round';
  if(name==='moves'){
    ctx.beginPath();ctx.moveTo(4,20);ctx.lineTo(9,15);ctx.moveTo(5,12);ctx.lineTo(12,19);ctx.moveTo(8,13);ctx.lineTo(18,3);ctx.lineTo(21,3);ctx.lineTo(20,9);ctx.lineTo(11,17);ctx.stroke();
  }else if(name==='plan'){
    ctx.strokeRect(5,3,14,18);ctx.beginPath();for(const y of [8,12,16]){ctx.moveTo(8,y);ctx.lineTo(16,y);}ctx.stroke();
  }else if(name==='looks'){
    ctx.beginPath();for(const [index,[x,y]] of [[8,3],[10,5],[14,5],[16,3],[22,8],[19,12],[16,11],[16,21],[8,21],[8,11],[5,12],[2,8]].entries())index?ctx.lineTo(x,y):ctx.moveTo(x,y);
    ctx.closePath();ctx.stroke();
  }else if(name==='eye'){
    ctx.beginPath();ctx.moveTo(2,12);ctx.bezierCurveTo(7,3,17,3,22,12);ctx.bezierCurveTo(17,21,7,21,2,12);ctx.stroke();ctx.beginPath();ctx.arc(12,12,3,0,Math.PI*2);ctx.stroke();
  }else if(name==='spark'){
    ctx.beginPath();ctx.moveTo(12,2);ctx.lineTo(15,9);ctx.lineTo(22,12);ctx.lineTo(15,15);ctx.lineTo(12,22);ctx.lineTo(9,15);ctx.lineTo(2,12);ctx.lineTo(9,9);ctx.closePath();ctx.stroke();
  }else if(name==='search'){
    ctx.beginPath();ctx.arc(10,10,6,0,Math.PI*2);ctx.moveTo(15,15);ctx.lineTo(21,21);ctx.stroke();
  }else if(name==='fire'){
    ctx.beginPath();ctx.moveTo(12,2);ctx.bezierCurveTo(13,8,21,9,19,16);ctx.bezierCurveTo(17,25,3,23,5,14);ctx.lineTo(8,8);ctx.lineTo(9,13);ctx.bezierCurveTo(12,11,12,6,12,2);ctx.stroke();
  }else if(name==='lock'){
    ctx.beginPath();ctx.roundRect(5.5,10,13,11,2.5);ctx.stroke();
    ctx.beginPath();ctx.moveTo(8,10);ctx.lineTo(8,7);ctx.arc(12,7,4,Math.PI,Math.PI*2);ctx.lineTo(16,10);ctx.stroke();
  }else if(name==='radio-empty'){
    ctx.beginPath();ctx.arc(12,12,10,0,Math.PI*2);ctx.stroke();
  }else if(name==='saved'){
    ctx.beginPath();ctx.moveTo(5,12);ctx.lineTo(10,17);ctx.lineTo(20,7);ctx.stroke();
  }else if(name==='check'){
    ctx.fillStyle='#F04B60';ctx.beginPath();ctx.arc(12,12,11,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#F3F1FA';ctx.beginPath();ctx.moveTo(6.5,12);ctx.lineTo(10,15.5);ctx.lineTo(17,8.5);ctx.stroke();
  }else if(name==='target'){
    ctx.beginPath();ctx.arc(12,12,6,0,Math.PI*2);ctx.moveTo(12,3);ctx.lineTo(12,8);ctx.moveTo(12,16);ctx.lineTo(12,21);ctx.moveTo(3,12);ctx.lineTo(8,12);ctx.moveTo(16,12);ctx.lineTo(21,12);ctx.stroke();
  }else if(name==='jump'){
    ctx.beginPath();ctx.moveTo(6,12);ctx.lineTo(12,6);ctx.lineTo(18,12);ctx.moveTo(6,18);ctx.lineTo(12,12);ctx.lineTo(18,18);ctx.stroke();
  }else if(name==='dash'){
    ctx.beginPath();ctx.moveTo(4,7);ctx.lineTo(12,7);ctx.moveTo(2,12);ctx.lineTo(15,12);ctx.moveTo(4,17);ctx.lineTo(12,17);ctx.moveTo(15,6);ctx.lineTo(21,12);ctx.lineTo(15,18);ctx.stroke();
  }else if(name==='book'){
    ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(12,5);ctx.quadraticCurveTo(7,2,2.5,4);ctx.lineTo(2.5,19);ctx.quadraticCurveTo(7,17,12,20);ctx.quadraticCurveTo(17,17,21.5,19);ctx.lineTo(21.5,4);ctx.quadraticCurveTo(17,2,12,5);ctx.lineTo(12,20);ctx.stroke();
  }else if(name==='stats'){
    ctx.beginPath();ctx.moveTo(5,20);ctx.lineTo(5,13);ctx.moveTo(12,20);ctx.lineTo(12,7);ctx.moveTo(19,20);ctx.lineTo(19,3);ctx.stroke();
  }else if(name==='refresh'){
    ctx.beginPath();ctx.arc(12,12,7.5,Math.PI*.2,Math.PI*1.85);ctx.stroke();ctx.beginPath();ctx.moveTo(19,3.5);ctx.lineTo(19,8.5);ctx.lineTo(14,8.5);ctx.stroke();
  }else if(name==='interact'){
    ctx.beginPath();ctx.roundRect(3,6,18,15,3);ctx.stroke();
    ctx.beginPath();ctx.moveTo(3,12);ctx.lineTo(21,12);ctx.moveTo(9,6);ctx.lineTo(9,3);ctx.lineTo(15,3);ctx.lineTo(15,6);ctx.stroke();
    ctx.fillRect(10,10,4,5);
  }else if(name==='clock'){
    ctx.beginPath();ctx.arc(12,13,8,0,Math.PI*2);ctx.moveTo(12,8);ctx.lineTo(12,13);ctx.lineTo(16,15);ctx.moveTo(9,2);ctx.lineTo(15,2);ctx.stroke();
  }else if(name==='coin'){
    ctx.fillStyle='#f5cd70';ctx.beginPath();ctx.arc(12,12,9,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.arc(12,12,5.8,0,Math.PI*2);ctx.moveTo(12,8.5);ctx.lineTo(12,15.5);ctx.stroke();
  }else if(name==='pin'){
    ctx.beginPath();ctx.moveTo(12,22);ctx.bezierCurveTo(8,17,4,13,4,9);ctx.arc(12,9,8,Math.PI,Math.PI*2);ctx.bezierCurveTo(20,13,16,17,12,22);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.arc(12,9,2.5,0,Math.PI*2);ctx.stroke();
  }else if(name==='score'){
    ctx.beginPath();ctx.moveTo(7,3);ctx.lineTo(10,8);ctx.moveTo(17,3);ctx.lineTo(14,8);ctx.stroke();
    ctx.beginPath();ctx.arc(12,14,7,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(12,10);ctx.lineTo(15,14);ctx.lineTo(12,18);ctx.lineTo(9,14);ctx.closePath();ctx.fill();
  }else if(name==='pause'){
    ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(8,6);ctx.lineTo(8,18);ctx.moveTo(16,6);ctx.lineTo(16,18);ctx.stroke();
  }
  return canvas;
}
function stagePrint(src,style){return el('img',style,[],{src,alt:'','aria-hidden':true});}
function button(label,action,kind='',attrs={}) {
  const node=el('button','zx-button '+kind,label,{type:'button',...attrs});
  standardButton(node,label);
  if(['journey','collection-next','enter'].includes(attrs['data-action']))node.dataset.printAngle='-3';
  else if(kind.includes('zx-home-entry'))node.dataset.printAngle='-2';
  node.addEventListener('click',async()=>{
    if(node.disabled||node._busy)return;
    node._busy=true;
    try{await action();}catch(error){window.__zixingApp?.notice(error.message||String(error));}
    finally{node._busy=false;}
  });
  return node;
}
const link=(label,action)=>button(label,action,'zx-link');
function requestIndicator(message,compact=false) {
  const art=el('canvas','zx-request-art',[],{width:240,height:152,'aria-hidden':true});
  const status=el('div','zx-request-status'+(compact?' compact':''),[art,el('b','',message)],{role:'status'});
  const ctx=art.getContext('2d');
  function pageEdge(direction,width,lift,fill) {
    ctx.beginPath();ctx.moveTo(60,30);
    ctx.quadraticCurveTo(60+direction*width*.48,20-lift,60+direction*width,27-lift);
    ctx.lineTo(60+direction*width,57-lift);
    ctx.quadraticCurveTo(60+direction*width*.48,51-lift,60,61);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.stroke();
  }
  function draw(){
    const phase=(Date.now()%1600)/1600,turn=Math.cos(phase*Math.PI);
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,120,76);
    ctx.fillStyle='#dde3d5';ctx.beginPath();ctx.ellipse(60,65,45,4,0,0,2*Math.PI);ctx.fill();
    ctx.lineJoin='round';ctx.lineWidth=1.7;ctx.strokeStyle='#495b59';
    for(const side of [-1,1]){
      ctx.save();ctx.translate(0,4);pageEdge(side,42,0,'#94b4ab');ctx.restore();
      pageEdge(side,38,0,'#fff9e6');
      ctx.strokeStyle='#c7c8ad';
      for(const y of [36,42,48]){
        ctx.beginPath();ctx.moveTo(60+side*8,y);ctx.quadraticCurveTo(60+side*21,y-5,60+side*30,y-3);ctx.stroke();
      }
      ctx.strokeStyle='#495b59';
    }
    pageEdge(Math.sign(turn),Math.abs(turn)*37,13*Math.sin(phase*Math.PI),turn>0?'#fff6d8':'#f0e5c5');
    for(const [x,y,offset] of [[20,17,0],[95,12,.32],[105,23,.64]]){
      const r=2.5+1.6*Math.sin(2*Math.PI*(phase+offset));
      ctx.fillStyle='#c09b50';ctx.beginPath();ctx.moveTo(x,y-r*1.4);ctx.lineTo(x+r,y);
      ctx.lineTo(x,y+r*1.4);ctx.lineTo(x-r,y);ctx.closePath();ctx.fill();
    }
  }
  draw();
  function tick(){
    if(!art.isConnected)return;
    if(!document.hidden)draw();
    setTimeout(tick,80);
  }
  setTimeout(tick,80);
  return status;
}
function tabs(labels,index,change,kind='') {
  return el('div','zx-tabs '+kind,labels.map((label,i)=>el('button','zx-tab'+(index===i?' on':''),label,
    {type:'button','aria-pressed':index===i,onclick:()=>change(i)})));
}
function albumRows(cards,columns,kind){
  const rows=[];
  for(let i=0;i<cards.length;i+=columns){
    const children=cards.slice(i,i+columns);
    while(children.length<columns)children.push(el('span','zx-album-spacer',[],{'aria-hidden':true}));
    rows.push(el('div','zx-album-row',children));
  }
  return el('div',kind,rows);
}
const labNames={dmg:'伤害',atkspd:'攻击速度',spd:'移动速度',area:'攻击范围',crit:'暴击率',hp:'最大生命',armor:'护甲',regen:'治疗效果',magnet:'拾取范围',xp:'经验获取',gold:'金币获取',luck:'幸运',ult:'大招充能'};
const labGroups=[['dmg','atkspd','spd','area','crit'],['hp','armor','regen','magnet'],['xp','gold','luck','ult']];
export function createZixingUI(app,api) {
  if(app.zixing)return app.zixing;
  document.documentElement.classList.add('zixing');
  window.__zixingApp=app;
  let selected=defaultStarter,selectedDestination=destinations[0],selectedDifficulty=difficulties[0],labTab=0,authPromise=null,activeEntry=null;
  const scene=journeyScene();
  const ui=app.zixing={home,choose,map,difficulty:map,multiplayer:()=>legacyScenes && openProfilePage(coopTitle,()=>multiplayer()),lab,settings,help,stats,attachRun,loading,start,prepareBoot,prepareProfile:ready,savedCard,settlementSaved};
  const character=characterForSpecies;
  window.addEventListener('memorywarning',()=>{
    scene.releaseDetached();
    releaseGlyphCanvasCache();
    app.run?.sprites?.discardUnusedWarmGlyphs?.();
  });
  const current=()=>character(currentHeroForm(app.meta.profile,selected));
  const profile=()=>app.meta.profile;
  function openGrowth(page='hero',id){
    return openProfilePage(page==='hero'?'角色进阶':'宠物图鉴',()=>page==='hero'?growthUI.rank(id):growthUI.pets());
  }
  ui.growth=()=>openGrowth();ui.pets=()=>openGrowth('pets');
  const scans=window.tutorialScans;
  const trialConfig=()=>({species:smallOniSpecies,biome:'forest',tier:0,boosts:[],mode:'standard'});
  function restartFromScan(){
    if(activeEntry||app.starting)return;
    // A camp dialog can be mounted alongside its page, outside the battle HUD.
    app.ui.querySelectorAll('.zx-modal-wrap').forEach(dialog=>dialog.remove());
    return start(trialConfig());
  }
  async function prepareBoot(account){
    await ready(account);
    if(scans)scans.onScan=restartFromScan;
    if(!scans?.pending && (profile().tutorialStep!=='battle'||(legacyScenes&&window.roomInvites?.code)))return home();
    // Prepare the tutorial under the startup poster. Its combat clock starts after the full bar.
    let sceneReady;
    const prepared=new Promise(resolve=>{sceneReady=resolve;});
    const gate=new Promise(resolve=>{window.onBootReady=resolve;});
    const entering=start(trialConfig(),null,({progress,phase})=>{
      window.bootStage?.(phase||'正在准备新手试炼',60+39*progress);
      if(progress===1)sceneReady();
    },gate);
    await Promise.race([prepared,entering]);
  }
  let battleRecovery=null;
  function recoverBattle(session,reason){
    const current=app.run;
    if(!legacyScenes || battleRecovery || current?.coop?.room!==session)return;
    current.coop.reconnecting=true;
    current.state='paused';
    const seat={code:session.code,seat:session.me,party:current.coop.party};
    let stopped=false,busy=false,unavailable=false,timer,next,attempts=0;
    const stop=()=>{
      stopped=true;clearTimeout(timer);window.removeEventListener('pageshow',attempt);
      if(battleRecovery===stop)battleRecovery=null;
    };
    battleRecovery=stop;
    const later=()=>{
      stop();next?.end('稍后重连',false);app.coopRoom=null;app.toMenu();
    };
    function show(message){
      const actions=[...(!unavailable?[button('重试连接',attempt,'primary')]:[]),button(unavailable?'返回首页':'稍后重连',later)];
      const body=[text(message),small('房间 '+seat.code+(unavailable?' · 原对局已无法恢复。':' · 席位与进度已保留。在线队友可以继续战斗。'))];
      if(app.run?.ui){
        app.setScreen(null);
        overlay('正在重连房间','网络暂时中断',body,actions,app.run.ui,'zx-reconnect');
      }else screen('coop-reconnect','正在重连房间','房间 '+seat.code,body,actions);
    }
    async function attempt(){
      if(stopped || busy || unavailable || document.hidden)return;
      busy=true;clearTimeout(timer);show('正在恢复连接并同步队友进度…');
      try{
        next=await RelayRoom.connect({code:seat.code,resume:seat,species:session.mine.species,
          name:app.meta.account?.name||'伙伴',factory:window.createCoopSocket});
        if(stopped || document.hidden){next.end('等待返回游戏',false);return;}
        if(!next.returning || next.room.party!==seat.party)throw Error('原对局已结束');
        const world=await next.currentWorld();
        if(stopped || document.hidden){next.end('等待返回游戏',false);return;}
        next.onInterrupted=message=>recoverBattle(next,message);
        app.coopRoom=next;rememberSeat(next);
        const ok=await start({species:next.mine.species,biome:'forest',tier:next.room.tier,mode:'standard',boosts:[],
          coop:{room:next,party:next.room.party,seed:next.room.seed,world,progress:savedProgress(next),reconnecting:true}});
        if(!ok || !next.open)throw Error(ui.entryDiagnostics?.error||'暂时无法恢复对局，请重试');
        stop();
      }catch(error){
        next?.end(error.message,false);
        if(stopped)return;
        const expired=/房间不存在|席位已失效|原对局已结束|房间已开局/.test(error.message);
        unavailable=expired;
        if(expired)forgetSeat(seat.seat);
        show(expired?error.message:'连接暂未恢复，将自动重试。'+error.message);
        if(!expired)timer=setTimeout(attempt,[2000,5000,10000,20000,30000][Math.min(attempts++,4)]);
      }finally{busy=false;}
    }
    window.addEventListener('pageshow',attempt);
    show(document.hidden?'返回游戏后将恢复原房间。':reason);
    void attempt();
  }
  function screen(name,title,subtitle,body,actions=[],color='') {
    document.querySelectorAll('.run-hint,.zx-intro').forEach(node=>node.remove());
    const previous=app.screen;
    if(previous?.dataset.page==='shop')clearTimeout(shopResetTimer);
    const shared=previous?.classList.contains('journey-prep')&&previous.dataset.page!=='entry'&&
      (['home','choose','map'].includes(name)||(name==='entry'&&previous.dataset.page==='map'));
    const node=shared?previous:el('section','',[],{'data-fullscreen':'true'});
    if(shared){
      for(const child of Array.from(node.children))if(!child.classList.contains('journey-scene'))child.remove();
      node.style.opacity='';node.style.pointerEvents='';
    }
    node.className='screen zx zx-'+(name==='difficulty'?'difficulty-page':name);
    node.dataset.page=name;
    if(title){
      const ribbon=titleRibbon(),textMetrics=ribbon.getContext('2d');
      textMetrics.font='bold 32px "Ziling Swei", sans-serif';
      const flag=el('div','paper-title-label',[ribbon,el('h1','',title)],{'data-print-angle':'-3'});
      flag.style.width=(Math.ceil(textMetrics.measureText(title).width)+65)+'px';
      node.classList.add('paper-menu-page');
      const family=['choose','map','difficulty','collection-moves','collection-move-detail','collection-looks','collection-plan'].includes(name)?'sail':'wave';
      const journal=['collection-moves','collection-looks','collection-plan','settings','lab','collection-unlock','collection-rewards','growth','pets','coop','request','request-error'].includes(name);
      if(journal){node.classList.add('collection-journal');node.dataset.paperSurface='journal-cover';}
      node.append(el('header','zx-header '+color,[journal?null:headerCutout(family),flag,subtitle?el('small','',subtitle):null],{'data-paper-surface':'flat'}));
    }
    const content=el('div','zx-body',body);
    if(name==='request'||name==='request-error')content.dataset.paperSurface='flat';
    if(content.firstElementChild?.matches('.paper-stage-slip,.zc-detail-hero,.zx-help-intro,.zx-wallet')){
      content.classList.add('paper-mounted-body');node.classList.add('paper-masthead-page');
    }
    node.append(content);
    if(actions.length){
      const footer=standardFooter(el('footer','zx-footer',actions));
      footer.classList.add('paper-screen-footer');
      node.append(footer);
      if(title&&!footer.classList.contains('paper-single-back'))freePaperActions(node);
      const back=footer.querySelector('button.paper-back');
      if(back){
        dockBack(node,back);
        if(footer.querySelector('button'))footer.style.paddingLeft=(66*window.innerWidth/360)+'px';
      }
    }
    if(!shared)app.setScreen(node);return node;
  }
  async function ready(account) {
    if(authPromise)return authPromise;
    if(profile())return;
    authPromise=(async()=>{
      await app.meta.load(account||await app.backend.guest());
      app.applySettings();
      selected=playableStarter(profile().lastSpecies||profile().starter);
    })().finally(()=>{authPromise=null;});
    return authPromise;
  }
  async function loadPage(title,message,load,show,back,name='request') {
    const indicator=requestIndicator(message);
    const node=screen(name,title,'',[indicator],back?[button('返回',back)]:[]);
    node.classList.add('zx-request-page');
    if(name==='choose')scene.mount(node,current(),null);
    // Journey pages reuse their root. The indicator belongs to this request only.
    const active=()=>app.screen===node&&node.contains(indicator);
    try {
      await load();
    }catch(error){
      if(active())screen('request-error',title,'',[card(text(error.message||'读取失败，请重试。'))],[
        button('重试',()=>loadPage(title,message,load,show,back,name),'primary'),button('返回',back)
      ]);
      return;
    }
    if(active())show();
  }
  function openProfilePage(title,show) {
    if(profile())return show();
    return loadPage(title,'正在读取存档',ready,show,home);
  }
  async function openLab(){
    if(profile())return lab();
    const node=screen('lab','','',[]),view=campPage(node,el,app,'lab');
    campLabHeader(view,el);view.refresh();
    try{await ready();if(app.screen===node)lab();}
    catch(error){if(app.screen===node){
      const retry=button('重试',openLab,'exp-tool',{'data-action':'lab-retry'});
      node.append(el('div','camp-lab-offline',[text('研究进度读取失败'),retry]));
    }}
  }
  const coopTitle='双人前行';
  const invites=legacyScenes && window.roomInvites;
  let checkedSeat=false,joinLobbyInvite=null;
  function openInvite(){
    if(!invites?.code)return false;
    if(app.coopRoom?.open && app.coopRoom.code===invites.code){
      invites.code='';
    }else if(app.run || app.starting || activeEntry || (app.screen?.dataset.page==='coop' && app.coopRoom?.room.state==='started')){
      app.notice('收到房间 '+invites.code+' 的邀请，返回首页后将自动加入。');
    }else if(app.screen?.dataset.page==='coop' && joinLobbyInvite){
      joinLobbyInvite();
    }else{
      document.querySelector('.zx-dialog')?.remove();
      openProfilePage(coopTitle,()=>multiplayer());
    }
    return true;
  }
  let campTier=0,shopId=null,petSpecies=pets[0].id,storeTab=0,shopResetTimer;
  function purchasePrice(price,balance){
    return el('div','purchase-line',[el('span','','持有 ✦ '+(price+balance)),el('b',balance<0?'purchase-short':'',balance<0?'还差 '+(-balance):'购买后 ✦ '+balance)]);
  }
  function confirmCampAction({key,title,body,label,disabled=false},yes){
    if(document.querySelector('.zx-dialog'))return;
    const owner=app.screen;
    const cancel=button('取消',()=>dialog.remove(),'',{'data-action':'cancel-'+key});
    const accept=button(label,async()=>{
      if(!dialog.isConnected||app.screen!==owner)return dialog.remove();
      accept.disabled=cancel.disabled=true;
      try{await yes();}catch(error){app.notice(error.message);}finally{dialog.remove();}
    },disabled?'':'primary',{'data-action':'confirm-'+key,disabled});
    const purchase=key==='buy-pet'||key==='purchase';
    const content=campDialogContent(el,title,'',[el('div',purchase?'exp-info shop-purchase-info':'exp-info',body)],
      [cancel,accept],purchase?'shop-purchase-dialog':'');
    if(purchase||key==='sale'){
      paintSaleAction(el,cancel,false);
      if(disabled)accept.classList.add('purchase-disabled');
      else paintSaleAction(el,accept,true);
    }
    const dialog=el('div','zx zx-modal-wrap exp-scrim zx-dialog',content);
    mountMenuDialog(app.ui,dialog,owner);
  }
  const growthUI=campGrowthPages({app,screen,el,profile,settings,nav:()=>campNav,home,mutate:campAction,startingStats:api.startingStats,
    confirm:(title,body,yes)=>confirmCampAction({key:'sale',title,body,label:'确认出售'},yes),
    confirmTalents:(quote,yes)=>confirmCampAction({key:'talents',title:'一键点亮',label:'确认点亮',
      body:[el('span','','点亮 '+quote.nodes.length+' 格天赋，共消耗 '+quote.cost+' 枚'+crystalNames[quote.key]+'。')]},yes)});
  const campNav={home,role:growthUI.rank,pets:growthUI.pets,shop:()=>{shopId=selected;storeTab=0;shop();},lab:openLab};
  // Serialize profile mutations. Reuse an unacknowledged receipt when the player retries.
  let pendingAction=null;
  async function campAction(action){
    const key=JSON.stringify(action);
    if(pendingAction?.busy)throw Error('正在保存，请稍候');
    const id=pendingAction?.key===key?pendingAction.id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    pendingAction={key,id,busy:true};
    try{
      app.meta.flush();await app.meta.queue;
      const saved=await app.backend.growthAction(app.meta.account,{...action,id});
      app.meta.adopt(saved.profile);pendingAction=null;
      return saved.outcome;
    }catch(error){
      if(error.status===409||error.status===400)pendingAction=null;
      else pendingAction.busy=false;
      await app.meta.resync();
      throw error;
    }
  }
  function startChallenge(){
    return scene.enterGate(()=>start({species:selected,biome:'forest',tier:campTier,boosts:[],mode:'standard'}));
  }
  let equipQueue=Promise.resolve();
  function equip(id){
    const request=equipQueue.then(async()=>{
      const p=profile();
      if(!p.league.includes(id))return;
      if(selected===id&&p.lastSpecies===id)return;
      const prior=p.lastSpecies;selected=p.lastSpecies=id;
      try{await app.meta.saveNow(true);if(id===16)p.expeditionSwitched=true;}
      catch(error){selected=p.lastSpecies=prior;throw error;}
    });
    equipQueue=request.catch(()=>{});return request;
  }
  function home(){
    if(scans?.pending)return start(trialConfig());
    if(invites)invites.onInvite=openInvite;
    if(openInvite()){checkedSeat=true;return;}
    if(legacyScenes && !checkedSeat){
      checkedSeat=true;
      const seat=savedSeat();
      if(seat)return openProfilePage(coopTitle,()=>multiplayer(seat));
    }
    const p=profile();selected=p.league.includes(p.lastSpecies)?p.lastSpecies:defaultStarter;
    campTier=Math.min(campTier,maxUnlockedTier(p,'forest'));
    const root=screen('home','','',[]);root.classList.add('zx-home-fixed');
    if(p.tutorialStep==='battle')root.dataset.tutorial='battle';
    scene.mount(root,character(selected),app.meta.skinFor(selected),rankOf(profile(),selected));
    const v=campPage(root,el,app,'home');
    const playReward=campHome(v,{profile:p,tier:campTier,settings:()=>settings(),open:campNav,start:startChallenge,
      tierLabel:i=>{
        const {odds,stars}=tierLoot(i);
        return [difficulties[i].name,survivalStageCount(i)+' 关',firstRoomCapLabel(i),stars,odds].join('，');
      },cycle:async direction=>{
        const ids=p.league;
        if(ids.length<2)return;
        await equip(ids[(ids.indexOf(selected)+direction+ids.length)%ids.length]);if(app.screen===root)home();
      },chooseTier:i=>{
        if(i>(maxUnlockedTier(p,'forest')))return app.notice('通过'+['普通','困难'][i-1]+'难度后解锁');
        campTier=i;home();
      },task:async(index,claimable)=>{
        if(!claimable)return [startChallenge,openLab,startChallenge,campNav.shop][index]();
        const {reward}=await campAction({kind:'camp-task',index});
        await playReward(reward);
        // The home screen can reuse its root across a tier or character change.
        if(v.canvas.isConnected){home();app.notice('获得 '+reward+' 星尘');}
      }});
  }
  function refreshPetShop(){
    if(app.screen?.dataset.page!=='shop'||storeTab!==1)return;
    if(document.querySelector('.zx-dialog'))shopResetTimer=setTimeout(refreshPetShop,1000);
    else shop();
  }
  function shop(skill=0){
    shopId??=selected;
    const root=screen('shop','','',[]);
    const v=campPage(root,el,app,'shop'),id=shopId;
    const switchTab=i=>{storeTab=i;shop();};
    if(storeTab===1){
      app.shopPreview?.stop();
      shopResetTimer=setTimeout(refreshPetShop,nextPetShopReset()-Date.now()+100);
      campPetShop(v,{profile:profile(),species:petSpecies,settings:()=>settings(()=>shop()),open:campNav,switchTab,
        select:id=>{petSpecies=id;shop();},
        buy:()=>{
          const offer=campPet(null,petSpecies),balance=profile().stardust-shopPetPrice;
          const remaining=remainingPetBuys(profile());
          const portrait=el('canvas','purchase-portrait',[],{width:128,height:128,'data-static':'true'});
          const repaint=()=>{const c=portrait.getContext('2d');c.clearRect(0,0,128,128);paintPet(c,offer,0,0,128,repaint);window.invalidateUI?.();};repaint();
          const body=[el('div','purchase-offer',[portrait,el('div','purchase-copy',[el('b','',offer.name),el('small','',petSpecialNames[offer.type]+'加成独立随机 1%～12%')])]),
            el('div','purchase-line',[el('span','','今日可购'),el('b','',remaining+' / '+dailyPetLimit)]),
            purchasePrice(shopPetPrice,balance)];
          confirmCampAction({key:'buy-pet',title:'购买宠物',body,label:'✦ '+shopPetPrice+' 购买',disabled:balance<0||!remaining},async()=>{
            const result=await campAction({kind:'buy-pet',species:offer.id});
            if(app.screen!==root)return;
            shop();
            const acquired=campPet(profile(),result.pet);
            const close=button('收下',()=>dialog.remove(),'primary',{'data-action':'shop-pet-accept'});
            const content=campDialogContent(el,'获得宠物','',petRevealBody(el,acquired),[close],'exp-pet-result');
            const dialog=el('div','zx zx-modal-wrap exp-scrim zx-dialog',content);
            mountMenuDialog(app.ui,dialog,app.screen);
            revealRewardPanel(dialog,'pet',profile().settings.reduceFlashes);
          });
        }});
      return;
    }
    const move=shopMoves[id]?.[skill]?.[0];
    const showPreview=campShop(v,{profile:profile(),id,skill,move,settings:()=>settings(()=>shop(skill)),open:campNav,switchTab,
      select:async next=>{
        if(profile().league.includes(next))await equip(next);
        if(app.screen!==root)return;
        shopId=next;shop();
      },
      pick:shop,
      buy:()=>{
        const price=heroOffers[id].price,balance=profile().stardust-price;
        const body=[
          el('b','exp-card-name',monsterForSpecies(id).name),purchasePrice(price,balance)
        ];
        confirmCampAction({key:'purchase',title:'购买角色',body,label:'✦ '+price+' 购买',disabled:balance<0},async()=>{
          await campAction({kind:'recruit',hero:id});await equip(id);
          if(app.screen!==root)return;
          shop();
          const owner=app.screen;
          let strip;recruitStrip(id,1).then(image=>{strip=image;}).catch(()=>{});
          playMilestone(owner,'recruit',{name:monsterForSpecies(id).name,portrait:(c,x,y,size)=>{
            if(strip)drawRecruit(c,strip,1,performance.now(),x-size/2,y-size/2,size);
          }});
        });
      }});
    if(move!==undefined)app.previewSkill(id,move,root,showPreview);
    else app.shopPreview?.stop();
  }
  function multiplayer(resume=savedSeat()) {
    let room=null, view=null, busy=false, starting=false, status='', pending='', joiningCode='';
    let reconnectAttempts=0,reconnectTimer;
    let pick=selected;
    async function perform(fn) {
      if(busy || starting)return;
      busy=true;
      clearTimeout(reconnectTimer);
      status='';render();
      try { await fn(); }
      catch(error) { status=error.message || error.errMsg || String(error); }
      finally {
        joiningCode='';busy=false;if(!starting)pending='';
        if(!starting && view.node===app.screen){render();joinInvite();}
        if(!room && resume && !starting && view.node===app.screen && reconnectAttempts<4){
          const delay=[2000,5000,10000,20000][reconnectAttempts++];
          reconnectTimer=setTimeout(()=>{
            if(view.node===app.screen && !room && !busy && !starting)perform(()=>connect(true,resume));
          },delay);
        }
      }
    }
    function action(label,fn,kind='') {
      return button(label,()=>perform(fn),kind);
    }
    function joinInvite(){
      const code=invites?.code;
      if(!code)return false;
      if(code===joiningCode || code===room?.code){invites.code='';return true;}
      if(busy || starting)return true;
      invites.code='';
      const seat=savedSeat();
      perform(()=>connect(true,seat?.code===code?seat:null,code));
      return true;
    }
    async function connect(join,restore=null,inviteCode='') {
      const code=inviteCode || restore?.code;
      if(code===null)return;
      if(join && !/^\d{6}$/.test(code))throw Error('请输入完整的六位房间号');
      joiningCode=code;
      pending=restore?'正在重连原房间':join?'正在加入房间':'正在创建房间';render();
      await ready();
      const options={code,species:pick,name:app.meta.account?.name || '伙伴',factory:window.createCoopSocket};
      let next;
      try {
        next=await RelayRoom.connect({...options,resume:restore});
      }catch(error){
        if(restore && /房间不存在|席位已失效|房间已开局/.test(error.message)){forgetSeat(restore.seat);resume=null;}
        if(inviteCode && restore && /席位已失效/.test(error.message))next=await RelayRoom.connect(options);
        else throw error;
      }
      if(!isLiteSpecies(next.mine?.species)){
        if(next.room.state!=='lobby'){
          next.end('原对局使用已隐藏的角色',false);
          forgetSeat(next.me);resume=null;
          throw Error('原对局使用已隐藏的角色，请重新组队');
        }
        try { await next.setPick(pick); }
        catch(error) { await next.leave();throw error; }
      }
      // Keep the old lobby if the invited room is full, closed or already playing.
      if(starting){await next.leave();return;}
      if(room?.open){room.ev={};room.leave();}
      room=next;
      if(next.room.state==='lobby')reconnectAttempts=0;
      rememberSeat(room);
      room.onInterrupted=reason=>recoverBattle(next,reason);
      app.coopRoom=room; status='';
      room.ev={
        change:()=>{rememberSeat(room);if(!starting)render();},
        closed:reason=>{
          if(/移出/.test(reason))forgetSeat(room.me);
          resume=savedSeat();app.coopRoom=null;room=null;status=reason;
          if(!starting){
            render();
            if(resume)reconnectTimer=setTimeout(()=>{
              if(view.node===app.screen && !room)perform(()=>connect(true,resume));
            },2000);
          }
        },
        start:async state=>{
          if(starting)return;
          starting=true;view?.cancelLeave?.();
          const session=room;
          try {
            if(!profile().starter)await app.meta.chooseStarter(session.mine.species);
            rememberSeat(session);
            const world=session.returning?await session.currentWorld():null;
            const ok=await start({species:session.mine.species,biome:'forest',tier:state.tier,mode:'standard',boosts:[],
              coop:{room:session,party:state.party,seed:state.seed,world,progress:world?savedProgress(session):null}});
            if(!ok)throw Error(ui.entryDiagnostics?.error || '开局已取消，请重新组队');
            reconnectAttempts=0;
          } catch(error) {
            if(session.returning){session.end(error.message,false);resume=savedSeat();}
            else {session.cancelStart(error.message);forgetSeat(session.me);await session.leave();}
            room=null;app.coopRoom=null;starting=false;pending='';status=error.message;render();
          }
        },
      };
      if(room.room.state==='started')await room.ev.start(room.room);
    }
    function mountLobby() {
      const roomNumber=el('b','coop-number'),count=el('small','coop-count');
      const note=el('p','coop-note',[],{'role':'status','aria-live':'polite'});
      const roomTag=el('small','coop-room-tag','待组队');
      const ticket=el('div','coop-ticket',[col(el('small','','房间号'),roomNumber),roomTag],{'data-paper-surface':'bound-index'});
      const section=(title,extra=null)=>el('div','coop-section',[el('b','',title),el('i','',[],{'aria-hidden':true}),extra]);
      function wordArt(c){
        const canvas=el('canvas','coop-word',[],{'data-static':true,'aria-hidden':true});
        drawMenuGlyph(canvas,c.word);return canvas;
      }
      const seats=Array.from({length:COOP_ROOM_SIZE},()=>{
        const tag=el('small','coop-role'),art=el('div','coop-seat-art'),name=el('b','coop-name'),state=el('small','coop-state');
        const tile=el('div','coop-seat zx-stat-row',[tag,art,name,state],{'data-paper-surface':'coop-seat'});
        return {tag,art,name,state,tile};
      });
      const roster=el('div','coop-roster zx zx-collection zc-library',[],{'data-paper-surface':'bound-index'});
      let filter='all',shownPick=null,shownFilter=null;
      function selectRoomCharacter(id){
        return perform(async()=>{
          if(!canDeploy(profile(),id)){
            getCollection().unlock(id,()=>{
              if(starting)return;
              shownPick=null;app.setScreen(node);render();
            });
            return;
          }
          if(room && room.mine?.species!==id)await room.setPick(id);
          pick=id;
        });
      }
      function updatePicker(active){
        if(active===shownPick&&filter===shownFilter)return;
        const oldScroll=filter===shownFilter?roster.querySelector('.zc-library-scroll')?.scrollTop||0:0;
        shownPick=active;shownFilter=filter;
        roster.replaceChildren(getCollection().rosterPicker(active,filter,key=>{
          filter=key;updatePicker(room?.mine?.species??pick);
        },selectRoomCharacter));
        if(oldScroll)roster.querySelector('.zc-library-scroll').scrollTop=oldScroll;
      }
      async function join(){
        let code='',error='';
        while(!room && app.screen===node){
          code=await askCoopCode({el,button,parent:app.ui,screen:node,trigger:second,previous:code,error});
          if(code===null)return;
          try{await connect(true,null,code);return;}
          catch(cause){error=cause.message||cause.errMsg||'加入失败，请重试';status='';render();}
        }
      }
      let cancelLeave=null;
      function confirmLeave(){
        return new Promise(resolve=>{
          const finish=value=>{prompt.close();cancelLeave=null;resolve(value);};
          const confirm=button('确认离开',()=>finish(true),'primary',{'data-action':'coop-confirm-leave'});
          const prompt=openPaperPrompt({el,button,parent:app.ui,screen:node,trigger:node.querySelector('.game-nav-back'),
            title:'离开房间？',hint:el('p','paper-prompt-hint','离开后将释放你的席位，返回联机大厅。'),
            confirm,onCancel:()=>finish(false),closeAction:'coop-leave-close',cancelLabel:'留在房间'});
          cancelLeave=()=>finish(false);
        });
      }
      async function back(){
        if(!room){home();return;}
        const session=room;
        if(!await confirmLeave()||room!==session||starting)return;
        session.ev={};forgetSeat(session.me);resume=null;
        status='正在离开房间…';render();
        await session.leave();
        room=null;app.coopRoom=null;status='';
      }
      const reconnect=action('重连原房间',()=>connect(true,resume),'zx-plain coop-aux');
      const first=action('',async()=>room?room.setReady(!room.mine.ready):connect(false),'primary');
      const second=action('',async()=>room?room.start():join());
      first.dataset.action='coop-first';second.dataset.action='coop-second';
      first.dataset.paperSurface='trade-action';second.dataset.paperSurface='trade-action';
      const body=[ticket,section('队伍席位',count),el('div','coop-seats',seats.map(s=>s.tile)),
        section('我的角色'),roster,el('div','coop-status',[note,reconnect])];
      const node=screen('coop',coopTitle,'和队友一起探索桌上世界',body,[action('返回',back),first,second]);
      node.querySelector('.zx-footer').classList.add('coop-actions');
      node.querySelector('.zx-body').dataset.paperSurface='flat';freePaperActions(node);
      function update(){
        const session=room,members=session?.room.members||[],mine=session?.mine;
        if(!session)cancelLeave?.();
        const active=mine?.species??pick;
        const online=members.filter(m=>!m.offline);
        const allReady=online.length>=2&&online.every(m=>m.ready);
        node.dataset.roomState=!session?'lobby':allReady?'ready':online.length<2?'waiting':'preparing';
        node.setAttribute('aria-busy',String(busy||starting));
        node.querySelector('.game-nav-back').setAttribute('aria-label',session?'离开房间，返回大厅':'返回首页');
        updateText(roomNumber,session?session.code.slice(0,3)+' '+session.code.slice(3):'尚未进入房间');
        updateText(roomTag,!session?'待组队':allReady?'已就绪':online.length<2?'待队友':'待准备');
        updateText(count,session?members.length+' / '+COOP_ROOM_SIZE+' 人':'组队前');
        seats.forEach(({tag,art,name,state,tile},index)=>{
          const member=members.find(m=>m.slot===index);
          const preview=!session&&index===0;
          const local=preview||!!member&&member.id===session.me;
          const actor=member?character(member.species):preview?character(pick):null;
          updateText(tag,preview?'自己':member?(member.id===session.room.host?'房主':'队员'):'');
          if(art.dataset.word!==(actor?.word||'')){
            art.replaceChildren(actor?wordArt(actor):el('span','coop-vacancy','＋',{'aria-hidden':true}));art.dataset.word=actor?.word||'';
          }
          updateText(name,local?'你':member?(member.name||'队友'):'等待队友');
          updateText(state,member?(member.offline?'暂离':member.ready?'已准备':'未准备'):preview?'待入房':'');
          tile.classList.toggle('empty',!actor);state.classList.toggle('ready',!!member?.ready&&!member.offline);
          tile.classList.toggle('local',local);tile.classList.toggle('is-ready',!!member?.ready&&!member.offline);
          tile.classList.toggle('offline',!!member?.offline);
          let kick=tile.querySelector('button');
          if(session?.isHost&&member?.offline){
            if(kick?.dataset.seat!==member.id){kick?.remove();kick=action('移出',()=>session.kick(member.id),'zx-plain coop-kick');kick.dataset.seat=member.id;tile.append(kick);}
          }else kick?.remove();
        });
        updatePicker(active);
        reconnect.hidden=!!session||!resume;
        const hint=!session?'创建房间，或输入六位房间号加入队友。':online.length<2?'把六位房间号发给队友，等对方加入。':allReady?(session.isHost?'队伍已就绪，可以出发。':'队伍已就绪，等待房主开始。'):'两人都准备好后，由房主开始冒险。';
        updateText(note,pending||status||hint);
        note.classList.toggle('error',!!status&&!pending);
        updateText(first,session?(mine?.ready?'取消准备':'准备'):'创建房间');
        first.classList.toggle('primary',!session||!mine?.ready);
        updateText(second,!session?'加入房间':session.isHost?'开始冒险':'等待房主');
        second.disabled=!!session&&(!session.isHost||!allReady);
        second.classList.toggle('primary',!!session&&!second.disabled);
        second.dataset.paperSurface='trade-action';
      }
      return {node,update,cancelLeave:()=>cancelLeave?.()};
    }
    function render() {
      if(!view||view.node!==app.screen)view=mountLobby();
      if(view.node===app.screen)view.update();
    }
    render();
    joinLobbyInvite=joinInvite;
    if(!joinInvite()&&resume)perform(()=>connect(true,resume));
  }
  let collection;
  function getCollection() {
    collection??=createCollectionUI(app,api,{el,button,icon,screen,home,scene,openGrowth,confirm:id=>{
      if(!canDeploy(profile(),id))return;
      selected=id;
      if(profile().lastSpecies!==id){
        profile().lastSpecies=id;
        void app.meta.saveNow();
      }
      return scene.travel('map',map);
    }});
    ui.collection=collection;return collection;
  }
  function choose(preserve=false) {
    if(!profile())return loadPage('选择角色','正在读取存档',ready,()=>choose(preserve),home,'choose');
    getCollection().open(!preserve);
  }
  let mapRead=null;
  function map() {
    const tierLimit=()=>maxUnlockedTier(profile(),selectedDestination.id);
    function stateMark(node,state){
      const prev=node.querySelector('.paper-choice-mark');
      if(prev?.dataset.icon!==state){prev?.remove();node.append(choiceMark(state));}
    }
    const itinerary=el('span','zx-route-distance');

    const feature=el('div','zx-destination-feature'),otherStations=el('div','zx-destination-others');
    const starHint=el('small','zx-difficulty-hint'),crystalHint=el('small','zx-difficulty-hint zx-crystal-odds');
    const indexHeading=el('div','journey-station-key',el('b','','后续关卡'));

    const syncNote=small('');
    const stations=destinations.map(stage=>el('button','zx-album-station',[stagePrint(stage.art,'zx-station-print'),
      el('small','journey-station-label'),el('div','zx-destination-caption',el('b','zx-destination-title',stage.name))],{type:'button','data-stage':stage.id,
      'data-paper-surface':'route-station',disabled:!stage.released,
      onclick:()=>{if(stage.released&&stage!==selectedDestination){selectedDestination=stage;refresh();}}}));
    const modes=difficulties.map(option=>el('button','zx-album-mode',[
      el('h3','',option.name),
    ],{type:'button','data-tier':option.tier,'data-mode':option.mode,
      onclick:()=>{if(option.tier<=tierLimit()){selectedDifficulty=option;refresh();}}}));
    let departing=false;
    const enter=button('',async()=>{
      if(departing)return;
      if(!selectedDestination.released||selectedDifficulty.tier>tierLimit()){refresh();return;}
      departing=true;
      const page=app.screen,config={species:selected,biome:selectedDestination.id,tier:selectedDifficulty.tier,boosts:[],mode:selectedDifficulty.mode};
      try{
        await scene.travel('entry',()=>app.screen===page&&page.dataset.page==='map'?start(config,synced):false);
      }finally{departing=false;}
    },'primary',{'data-action':'enter'});
    let stamp,stampMode;
    function refresh(){
      const progress=profile().stageUnlocks??profile().biomes??{};
      syncNote.hidden=!profile().cloudSaveError;
      updateText(syncNote,syncNote.hidden?'':'当前显示本机进度 · '+profile().cloudSaveError);
      const max=tierLimit();
      if(selectedDifficulty.tier>max)selectedDifficulty=difficulties[max];
      stations.forEach((node,i)=>{
        const stage=destinations[i],chosen=stage===selectedDestination;
        node.setAttribute('aria-pressed',String(chosen));
        node.classList.toggle('zx-destination-hero',chosen);
        node.dataset.paperSurface=chosen?'destination-cover':'station-index-row';
        const parent=chosen?feature:otherStations;
        if(node.parentNode!==parent)parent.append(node);
        const stationTag=node.querySelector('.journey-station-label');
        const status=stage.released?stage.station:stage.id in progress?'内容待开放':'暂未开放';
        updateText(stationTag,status);
        node.setAttribute('aria-label',stage.name+' · '+(!stage.released&&stage.id in progress?'进度已解锁 · 内容待开放':status));
        stationTag.dataset.paperSurface=chosen?'destination-ribbon':'flat';
        stationTag.hidden=false;

        if(chosen&&!node.contains(itinerary))node.querySelector('.zx-destination-caption').append(itinerary);
        stateMark(node,chosen?'check':stage.released?'radio-empty':'lock');
      });
      modes.forEach((node,i)=>{
        const option=difficulties[i],locked=option.tier>max,chosen=option===selectedDifficulty;
        node.dataset.paperSurface='difficulty-segment';
        node.disabled=locked;
        node.setAttribute('aria-pressed',String(chosen));
        const description=locked?option.locked:[firstRoomCapLabel(option.tier),...option.note].join('，');
        const {odds,stars}=tierLoot(option.tier);
        node.setAttribute('aria-label',option.name+'，'+description+'，'+stars+'，'+odds);
        if(chosen){updateText(starHint,stars);updateText(crystalHint,odds);}
        stateMark(node,locked?'lock':chosen?'check':'radio-empty');
      });
      const total=survivalStageCount(selectedDifficulty.tier),stampKey=selectedDestination.id+'/'+total;
      if(stampMode!==stampKey){
        stamp?.remove();stamp=itineraryStamp(total);
        const cover=feature.firstElementChild;
        cover.insertBefore(stamp,cover.querySelector('.journey-station-label'));
        stampMode=stampKey;
      }
      updateText(itinerary,total+' 关 · '+firstRoomCapLabel(selectedDifficulty.tier));
      updateText(enter,'进入'+selectedDestination.name);
    }
    refresh();
    const node=screen('map','选择关卡','',[
      el('section','zx-station-list',[feature,el('div','journey-station-index',[indexHeading,otherStations],{'data-paper-surface':'journey-stations'})],{'aria-label':'出发地点'}),
      el('section','zx-route-paper',[el('div','zx-difficulty-heading',[el('h2','zx-album-heading','挑战难度'),starHint]),
        albumRows(modes,3,'zx-mode-list'),crystalHint],{'aria-label':'挑战难度'}),
      syncNote,
    ],[enter,button('返回',()=>scene.travel('choose',()=>choose(true)),'',{'data-action':'route-back'})]);
    node.classList.add('zx-route-page');
    const body=node.querySelector('.zx-body');
    const sheet=el('div','route-binding',[],{'data-paper-surface':'bound-index'});
    sheet.append(node.querySelector('.zx-station-list'),node.querySelector('.zx-route-paper'));
    body.insertBefore(sheet,body.firstChild);
    body.insertBefore(el('div','journey-air',[],{'aria-hidden':'true'}),sheet);
    scene.mount(node,current(),app.meta.skinFor(selected));
    node.querySelector('.zx-body').dataset.paperSurface='flat';
    freePaperActions(node);
    // Reuse an in-flight read if the player goes back and opens the map again.
    mapRead??=app.meta.resync().finally(()=>{mapRead=null;});
    const synced=mapRead;
    synced.then(()=>{if(enter.isConnected)refresh();});
  }
  function loadingScreen(name,coop=false,onBootProgress=null){
    const ticket=onBootProgress?null:el('canvas','zx-entry-ticket',[],{width:780,height:152,'data-static':'true',
      role:'progressbar','aria-label':'场景加载进度','aria-valuemin':0,'aria-valuemax':100});
    const node=screen(name,'','',ticket?[ticket]:[]);
    node.classList.add('zx-loading-screen','journey-entry');
    node.querySelector('.zx-body').dataset.paperSurface='flat';
    scene.mount(node);
    const captions={
      '同步关卡进度':'正在同步关卡进度','保存出发设置':'正在保存出发设置','准备对局':'正在布置战场',
      '绘制桌面与纸张':'正在绘制桌面','准备角色与场景物件':'正在布置战场','摆放场景物件':'正在摆放桌面物件',
      '准备角色':'正在准备小怪物','准备战斗特效':'正在准备战斗特效','准备场景特效':'正在准备场景特效',
      '准备进入场景':'正在绘制首帧','准备完成':'战场已就绪',
    };
    let shown=-1,caption='';
    function update({progress=0,phase,teamReady=false,teamStatus=''}){
      if(coop)progress=teamReady?1:Math.min(.9,progress);
      const next=Math.max(shown,Math.min(100,Math.max(0,Math.floor(progress*100))));
      const label=teamStatus||captions[phase]||'正在布置场景';
      if(next===shown&&label===caption)return shown;
      shown=next;caption=label;
      if(onBootProgress){onBootProgress({progress:shown/100,phase});return shown;}
      const ctx=ticket.getContext('2d');
      ctx.setTransform(2,0,0,2,0,100);ctx.clearRect(0,-50,390,76);
      paintLoadingSlip(ctx,shown,caption);
      ticket.setAttribute('aria-valuenow',shown);ticket.setAttribute('aria-valuetext',caption+' '+shown+'%');
      window.invalidateUI?.();return shown;
    }
    update({});return {node,update};
  }
  async function start(config={species:selected,biome:'forest',tier:selectedDifficulty.tier,boosts:[],mode:selectedDifficulty.mode},mapProgress=null,onBootProgress=null,bootGate=null) {
    if(activeEntry||app.starting||(!legacyScenes&&!isFortressRun(config)))return false;
    const scanId=scans?.pending||0;
    if(scanId)config=trialConfig();
    if(isFortressRun(config)){
      const tutorial=!!scanId||profile().tutorialStep==='battle'||config.replayTutorial===true;
      config=tutorial ? {...config,species:smallOniSpecies,tier:0,boosts:[],tutorial,scanId} : {...config,tutorial};
    }
    let cancelled=false,lastPhase='',lastDetailAt=0;
    const began=performance.now(),phases=[],packs=new Map(),percentages=[0];
    const view=loadingScreen('entry',!!config.coop,onBootProgress),{node}=view;
    activeEntry=node;
    const diagnostics=ui.entryDiagnostics={phases,percentages,status:'loading'};
    const update=({phase:title,detail:message='',progress=0,teamReady,teamStatus})=>{
      if(cancelled)return;
      const now=performance.now();
      const changed=lastPhase!==title;
      if(changed){lastPhase=title;phases.push({phase:title,atMs:Math.round(now-began)});}
      if(app.screen!==node)return;
      if(changed||now-lastDetailAt>120||!message||progress*100>percentages[percentages.length-1]){
        const value=view.update({progress,teamReady,teamStatus,phase:title});lastDetailAt=now;
        if(value!==percentages[percentages.length-1])percentages.push(value);
      }
    };
    const abandoned=()=>{
      if(app.screen===node && (!scans?.pending || scans.pending===scanId))return false;
      cancelled=true;return true;
    };
    try {
      if(scanId && app.run){
        // Use the same interrupted-run settlement as a cold launch. It does
        // not award the first-trial gift or consume the new run's ticket.
        if(app.run.state!=='over')app.run.endHow='rescued';
        await app.run.finish(false,true);
      }
      // Give the loading screen a frame before disk/decoder work starts.
      await waitForLoadingPaint(app.r.renderer);
      if(abandoned())return false;
      // Install wind artwork before native texture loading starts its timeout.
      // Co-op can include a wind teammate regardless of the local starter.
      const needsWind=!!config.coop||character(config.species).tone==='wind';
      const requiredPacks=['world','art',...(needsWind?['wind']:[])];
      await window.prepareForest?.(state=>{
        packs.set(state.name,state);
        const pending=[...packs.values()].find(s=>s.phase!=='ready')||state;
        const name=pending.name==='world'?'场景':pending.name==='wind'?'风系特效':'角色';
        const action={download:'下载',unpack:'解压',write:'保存',ready:'已准备',error:'准备失败'}[pending.phase];
        // Each pack has download, unpack and write work. Reserve the remaining
        // 60% for the scene, actors and first rendered frame, including cache hits.
        const fraction=s=>!s?0:s.phase==='ready'?1:s.phase==='download' ? .55*(s.total?s.completed/s.total:0):s.phase==='unpack' ? .55:s.phase==='write' ? .7+.3*(s.total?s.completed/s.total:0):0;
        const packProgress=.4/requiredPacks.length*requiredPacks.reduce((sum,name)=>sum+fraction(packs.get(name)),0);
        update({phase:action+name+'资源',detail:pending.phase==='download'?'正在下载所需资源':pending.total?pending.completed+' / '+pending.total:'正在处理资源',progress:packProgress});
      },{wind:needsWind});
      if(abandoned())return false;
      if(mapProgress){
        if(mapRead===mapProgress)update({phase:'同步关卡进度',progress:.4});
        await mapProgress;
        if(abandoned())return false;
        if(config.tier>maxUnlockedTier(profile(),config.biome)){
          diagnostics.status='cancelled';
          map();
          app.notice('关卡进度已更新，请重新选择难度。');
          return false;
        }
      }
      update({phase:'保存出发设置',progress:.4});
      if(!profile().starter)await app.meta.chooseStarter(config.species);
      if(abandoned())return false;
      if(!config.tutorial){
        profile().lastBiome=config.biome;profile().lastSpecies=config.species;await app.meta.saveNow();
      }
      if(abandoned())return false;
      const ok=await app.startRun(config,update,bootGate);
      if(!ok)throw app.lastStartError||Error('对局未能开始，请重试');
      diagnostics.status='ready';
      return true;
    }catch(error){
      diagnostics.status='error';diagnostics.error=error.message||String(error);
      if(!cancelled&&!config.coop){
        const destination=destinations.find(stage=>stage.id===config.biome)?.name??selectedDestination.name;
        const errorPage=screen('entry-error','暂时未能进入','',[
          el('div','zx-entry-slip',[menuSymbol('disconnected',48),el('div','zc-copy',[
            el('b','',destination),small(lastPhase||'准备场景')]),text(diagnostics.error,'zx-entry-message')],{'data-paper-surface':'album-page'}),
        ],[...(!scanId?[button('返回营地',home)]:[]),button('重新进入',()=>start(config,mapProgress),'primary',{'data-action':'retry-entry'})]);
        styleCampUtility(errorPage,'暂时未能进入');
      }
      return false;
    }finally{
      scene.releaseDetached();
      diagnostics.totalMs=Math.round(performance.now()-began);
      if(cancelled)diagnostics.status='cancelled';
      if(activeEntry===node)activeEntry=null;
      if(scans?.pending && (cancelled||scans.pending!==scanId))restartFromScan();
    }
  }
  function wallet() {
    return el('div','zx-wallet lab-balance',[menuSymbol('stardust',45),el('div','lab-funds',[
      el('small','','持有星尘'),el('strong','',number(profile().stardust))]),
      el('i','lab-help-rule',[],{'aria-hidden':true}),
      button('如何获得  ›',dustHelp,'zx-plain',{'data-action':'dust-help','data-paper-surface':'flat'})],{'data-paper-surface':'lab-balance'});
  }
  function labValue(item,level) {
    const value=item.id==='ult'?ultimateResearchBonus(level):item.per*level;
    return '+'+(['maxHp','armor','luck','pickupRange','regen'].includes(item.stat)?Number(value.toFixed(2))+(item.stat==='regen'?'/秒':item.stat==='pickupRange'?' 厘米':''):percent(value));
  }
  function researchIcon(item) {
    const key=researchItemIcons[item.id];
    const src=key?api.itemIcon(key):api.blessingIcon(item.stat);
    return el('img','camp-lab-icon',[],{src,alt:labNames[item.id],draggable:false});
  }
  let buyingResearch=false;
  function researchRow(item) {
    const name=labNames[item.id],level=app.meta.lab(item.id),full=level>=item.max;
    const rank='Lv.'+level+'/'+item.max;
    const cost=full?'已满级':'✦ '+item.cost(level);
    const short=!full&&profile().stardust<item.cost(level);
    const action=el('button','camp-lab-price',labPriceArt(cost,full||short),{type:'button',disabled:full||short||buyingResearch,
      'data-research':item.id,'aria-label':name+'，'+rank+'，'+(full?'已满级':short?'星尘不足，需 '+cost:'升级需 '+cost)});
    action.addEventListener('click',()=>research(item));
    return el('div','camp-lab-row',[researchIcon(item),el('b','',name),el('span','camp-lab-value',labValue(item,level)),el('small','',rank),action]);
  }
  function lab(message='') {
    const node=screen('lab','','',[]),view=campPage(node,el,app,'lab');
    const names=['战斗研究','生存研究','成长研究'];
    node.style.background='#faf3e4';
    const top=campLabHeader(view,el);
    view.top(profile(),()=>settings(openLab));
    const scroller=el('section','camp-research');
    const refreshRows=[];
    let clearFeedback;
    for(const [index,group] of labGroups.entries()){
      scroller.append(el('h3','camp-group',names[index]));
      for(const id of group){
        const item=laboratory.find(entry=>entry.id===id);
        let row=researchRow(item);scroller.append(row);
        refreshRows.push(changed=>{
          const next=researchRow(item);scroller.insertBefore(next,row);row.remove();row=next;
          if(changed?.id===id)row.classList.add('research-gained');
        });
      }
    }
    node.refreshResearch=(item,oldLevel)=>{
      clearTimeout(clearFeedback);
      const level=item&&app.meta.lab(item.id),gained=level>oldLevel;
      for(const refresh of refreshRows)refresh(gained?item:null);
      view.labReceipt=gained?{title:level===item.max?'已升至满级':'强化成功',
        detail:labNames[item.id]+'  '+labValue(item,oldLevel)+' → '+labValue(item,level),
        start:performance.now(),calm:profile().settings.reduceFlashes||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches}:null;
      view.refresh();
      if(!gained)return;
      const receipt=view.labReceipt;
      function pulse(){
        if(!node.isConnected||view.labReceipt!==receipt)return;
        view.refresh();
        if(performance.now()-receipt.start<540)window.requestAnimationFrame(pulse);
      }
      if(!receipt.calm)window.requestAnimationFrame(pulse);
      clearFeedback=setTimeout(()=>{
        if(!node.isConnected||view.labReceipt!==receipt)return;
        view.labReceipt=null;scroller.querySelector('.research-gained')?.classList.remove('research-gained');view.refresh();
      },1900);
    };
    scroller.style.top=(top/view.h*100)+'%';scroller.style.bottom=(74/view.h*100)+'%';
    node.append(scroller);view.nav(campNav);view.refresh();
    if(message)app.notice(message);
  }
  function overlay(title,subtitle,body,actions=[],hud=null,kind='') {
    if(hud)document.querySelectorAll('.run-hint,.zx-intro').forEach(node=>node.remove());
    const titleNode=el('h2','',title);
    const framed=!!hud&&!kind.includes('zx-first-batch-upgrade');
    if(!framed&&!kind.includes('zx-first-batch-upgrade'))paperDialogTitle(titleNode);
    const heading=framed?[]:[subtitle?small(subtitle):null,titleNode];
    const content=el('section','zx zx-modal '+kind,[...heading,...body,...actions]);
    frameChoiceCards(content);
    let wrap;
    if(hud){wrap=hud.modal(framed?battleDialogFrame(content,titleNode,subtitle):content);wrap.className='zx zx-modal-wrap';}
    else {document.querySelector('.zx-dialog')?.remove();wrap=el('div','zx zx-modal-wrap zx-dialog',content);mountMenuDialog(app.ui,wrap,app.screen);}
    const dismiss=actions.find(action=>action?.classList.contains('paper-back')||action?.dataset.action==='close-battle-map');
    if(dismiss)dockDialogClose(wrap,dismiss);
    if(kind.split(' ').includes('zx-upgrade')){
      if(window.animateModal)window.animateModal(wrap);
      else{
        wrap.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});
        content.animate([{transform:'translateY(12px) scale(.97)'},{transform:'translateY(0) scale(1)'}],{duration:200,easing:'ease-out'});
      }
    }
    return wrap;
  }
  function savedCard(result={},rescued=false) {
    // A delayed acknowledgement must not dismiss a new run or its current modal.
    if(app.run&&!['over','dead'].includes(app.run.state)){
      app.notice('上局结算已完成，奖励已保存。');return null;
    }
    document.querySelectorAll('.zx-saved-wrap').forEach(node=>node.remove());
    const count=value=>Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;
    const captures=new Set(result.progress?.league||[]).size,shinies=new Set(result.progress?.shinies||[]).size;
    const metrics=[['时长',time(count(result.time))],['击败',number(count(result.kills))],['等级','Lv.'+Math.max(1,count(result.level))]];
    const rewards=[];
    for(const drop of crystalDrops(result.rewards))rewards.push(el('span','zx-saved-reward',crystalNames[drop.type]+' +'+drop.amount));
    if(result.rewards?.stardust!=null)rewards.push(el('span','zx-saved-reward','星尘 +'+result.rewards.stardust));
    if(captures)rewards.push(el('span','zx-saved-reward','新收录 +'+captures));
    if(shinies)rewards.push(el('span','zx-saved-reward shiny','异色 +'+shinies));
    const classics=new Set(result.progress?.classics||[]).size;
    if(classics)rewards.push(el('span','zx-saved-reward','经典异色 +'+classics));
    const homePage=app.screen?.dataset.page==='home';
    let wrap;
    const close=()=>wrap.remove();
    if(result.survival){
      const actions=[button('知道了',close,'primary',{'data-action':'saved-return'})];
      const content=campDialogContent(el,'上局结算','奖励已保存',[el('div','exp-info',[
        ...metrics.map(([k,v])=>statRow(k,v)),settlementItems(result.rewards)])],actions);
      wrap=el('div','zx zx-modal-wrap exp-scrim zx-saved-wrap',content);mountMenuDialog(app.ui,wrap,app.screen);
      return wrap;
    }
    const panel=el('section','zx zx-modal zx-saved-run',[
      battleDialogHeading(el('h2','','上局结算')),
      el('div','zx-saved-body',[
        el('div','zx-receipt',[
          settlementTicket(),el('div','zx-receipt-content',[
            el('b','zx-receipt-status','旅程已归档'),
            el('div','zx-receipt-metrics',metrics.map(([label,value])=>el('div','zx-receipt-stat',[
              el('span','',label),el('b','',value),
            ]))),
            text(rescued?'按离开时的进度结算，奖励已保存。':'奖励与收录进度已保存。','zx-receipt-note'),
          ]),
        ]),
        ...(rewards.length?[el('div','zx-saved-rewards',rewards)]:[]),
      ]),
    ],{role:'dialog','aria-modal':'true','aria-label':'上局结算已完成','data-paper-surface':'flat','data-saved-state':rescued?'recovered':'saved'});
    wrap=el('div','zx zx-modal-wrap zx-saved-wrap',panel);
    dockDialogClose(wrap,button([],close,'',{'data-action':'saved-return'}),homePage?'关闭结算并返回首页':'关闭结算');
    mountMenuDialog(app.ui,wrap,app.screen);return wrap;
  }
  async function research(item) {
    const level=app.meta.lab(item.id);
    if(buyingResearch||level>=item.max||profile().stardust<item.cost(level))return;
    buyingResearch=true;
    const previous=app.screen;
    try{
      app.meta.flush();await app.meta.queue;
      app.meta.adopt(await app.backend.buyLab(app.meta.account,item.id,level+1));
    }catch(error){
      try{await app.meta.resync();}catch{}
      if(app.meta.lab(item.id)===level&&app.screen===previous)app.notice(error.message||'研究未保存，请重试');
    }finally{
      buyingResearch=false;
      if(app.screen===previous)previous.refreshResearch?.(item,level);
      else app.screen?.refreshResearch?.();
    }
  }
  function dustHelp() {
    readingDialog(app.ui,app.screen,app.screen.querySelector('[data-action="dust-help"]'),'星尘从哪里来',[
      ['stardust','旅程结算','探索、击败敌人和镇守可获得星尘。每局结算一次，可在研究所使用。'],
      ['collect','挑战失败也有收益','按已完成的探索和挑战结算星尘。击败当前难度的最终首领并结算即可解锁下一难度。'],
    ],'dust-close');
  }
  function settings(back=home) {
    const s=profile().settings;
    const save=()=>{app.applySettings();app.meta.save();};
    function volume(label,key){
      const value=s[key]??api.defaults[key];
      const readout=small(percent(value));
      const slider=el('input','zx-range camp-volume',[],{type:'range',min:0,max:1,step:.01,value,'aria-label':label});
      slider.addEventListener('input',()=>{
        s[key]=Number(slider.value);
        readout.textContent=percent(s[key]);
        save();
      });
      return el('div','zx-setting',[row(el('b','',label),readout),slider]);
    }

    const presets=[
      ['low','流畅','降低场景分辨率，简化阴影、光效和掉落表现。'],
      ['medium','均衡','固定中等场景清晰度，保留柔和阴影。'],
      ['high','精致','固定高清场景，保留完整光效与更多特效细节。'],
    ];
    const choices=el('div','zx-options');
    const description=small('');
    function showQuality(){
      const selected=s.quality??api.defaults.quality;
      for(const [i,[value,,note]] of presets.entries()){
        const active=value===selected;
        choices.children[i].classList.toggle('on',active);
        choices.children[i].setAttribute('aria-pressed',String(active));
        if(active)description.textContent=note;
      }
    }
    for(const [value,label] of presets){
      choices.append(el('button','zx-option',label,{type:'button',onclick:()=>{
        selectGraphicsQuality(s,value);showQuality();save();
      }}));
    }
    showQuality();

    const lock=el('button','zx-switch'+(s.lock30Fps?' on':''),el('i','',s.lock30Fps?'开':'关'),{
      type:'button',role:'switch','aria-label':'锁定 30 帧','aria-checked':!!s.lock30Fps,
      onclick:()=>{
        setFrameRateLock(s,!s.lock30Fps);
        lock.classList.toggle('on',s.lock30Fps);
        lock.firstElementChild.textContent=s.lock30Fps?'开':'关';
        lock.setAttribute('aria-checked',String(s.lock30Fps));
        save();
      },
    });
    const scroll=el('div','zx-settings-scroll camp-preferences',[
      el('h3','pref-group','声音'),
      volume('总音量','master'),volume('音效','sfx'),
      el('h3','pref-group','画面'),
      el('div','zx-setting pref-quality',[row(el('b','','画质'),choices),description]),
      el('div','zx-setting pref-lock',[row(el('b','','锁定 30 帧'),lock),small('开启后以 30 帧运行，保留当前画质。')]),
    ],{'aria-label':'设置选项'});
    const page=screen('settings','','',[]),v=campPage(page,el,app,'settings');
    page.style.background='#312936';
    const height=Math.min(396,v.h-66),top=Math.max(5,(v.h-height-48)*.46);
    v.paint(()=>{
      const c=v.ctx,hall=campSheet('assets/ui-paper/rank-hall.webp',v.refresh);
      c.fillStyle='#312936';c.fillRect(0,0,360,v.h);
      if(hall){
        const scale=Math.max(360/hall.width,v.h/hall.height);
        c.drawImage(hall,(360-hall.width*scale)/2,(v.h-hall.height*scale)/2,hall.width*scale,hall.height*scale);
        c.fillStyle='rgba(32,24,38,.70)';c.fillRect(0,0,360,v.h);
      }
      box(c,14,top+4,332,height,14,'#30232d');
      box(c,14,top,332,height,14,'#f7efdf','#b89468');
      box(c,16,top+2,328,48,12,'#51424e');
      c.fillStyle='#51424e';c.fillRect(16,top+30,328,20);
      c.fillStyle='#ceaa74';c.fillRect(16,top+50,328,2);
      for(const side of [-1,1]){
        const x=180+side*48;
        c.fillStyle='#ae8c65';c.fillRect(side<0?x-29:x,top+25,29,1);
        label(c,'✦',x,top+26,11,'#edc37c');
      }
      label(c,'设置',180,top+25,21,'#fff1d4');
    });
    const body=el('div','zx-body pref-body',[scroll],{'data-paper-surface':'flat'});
    place(body,7,(top+57)/v.h*100,86,(height-64)/v.h*100);
    page.append(body);
    dockBack(page,button('返回',async()=>{await app.meta.saveNow();app.setScreen(null);back();},'',{'data-action':'settings-back'}),'返回上一页');
    v.refresh();
  }
  function styleCampUtility(page,title){
    page.classList.add('exp-utility');page.dataset.paperSurface='camp-surface';
    page.querySelector('.zx-header')?.replaceChildren(el('h1','',title));
    for(const node of page.querySelectorAll('.zx-body,.zx-entry-slip,.zx-card,.zx-footer,button')){
      if(node.classList.contains('game-nav-back'))continue;
      node.dataset.paperSurface='camp-surface';
    }
    if(page.dataset.page==='entry-error'){
      const footer=page.querySelector('.zx-footer');footer.className='exp-error-actions';
      for(const action of footer.querySelectorAll('button')){
        action.className=action.dataset.action==='retry-entry'?'exp-main':'exp-secondary';
      }
    }
  }
  function help() {
    if(document.querySelector('.zx-guide-overlay'))return;
    const pauseSheet=app.run?.ui?.modalEl;
    const host=pauseSheet?.classList.contains('zx-pause-screen')?pauseSheet:app.ui;
    const trigger=host.querySelector('[data-action="help"]');
    const instructions=[
      ['move','移动','按住空白处拖动，松手停下。移动时也能用另一只手点大招。'],
      ['collect','生存闯关','每个难度共 6 关。第 1、2 关各坚持 30 秒。第 3 关不限时，击败守护者二阶帝江即可过关。第 4、5 关各坚持 45 秒，第 10 秒出现召唤者，第 5 关还会在第 20 秒出现霸主。过关后选一件道具，沿黄箭头进门。第 6 关击败最终首领后结算。'],
      ['collect','攻击与拾取','普攻自动释放，另外的招式可以切换为点按施放。近处的经验会优先飞来，远处的经验也会自动回收。靠近可拾取金币，倒计时结束时会收齐剩余经验和金币。通关道具首次刷新花费 5 金币，之后每次翻倍。'],
      ['star','通关与进阶','通关普通解锁困难，通关困难解锁噩梦。普通和困难必得中级晶石，困难还有 40% 概率额外获得高级晶石。噩梦必得高级晶石。通关普通后，可在「进阶」页消耗晶石进阶。'],
      ['collect','击败霸主','倒计时内击败霸主可获得金币和祝福，击败召唤者可获得额外金币。'],
      ['burst','释放大招','大招就绪后，点大招按钮释放。'],
    ];
    readingDialog(host,host===pauseSheet?pauseSheet:app.screen,trigger,'玩法说明',instructions,'guide-close',true);
  }
  function journalDialog(panel){
    panel.classList.add('zx-journal-dialog');
    panel.dataset.paperSurface='bound-index';
    panel.querySelector('h2').dataset.paperSurface='destination-ribbon';
    return panel;
  }
  function readingDialog(host,screenNode,trigger,title,instructions,action){
    if(host.querySelector('.zx-guide-overlay'))return;
    const panel=el('section','zx-guide-paper',[
      el('h2','',title),
      el('div','zx-guide-scroll',instructions.map(([symbol,title,desc])=>el('div','zx-guide-row',[
        el('span','zx-guide-mark',menuSymbol(symbol,25)),el('div','zx-guide-copy',[el('b','',title),text(desc)])]))),
    ],{role:'dialog','aria-modal':true,'aria-label':title,'data-paper-surface':'bound-index'});
    const wrap=el('div','zx zx-modal-wrap zx-guide-overlay',panel);
    const close=()=>{wrap.remove();trigger?.focus?.({preventScroll:true});};
    const dismiss=button([],close,'',{'data-action':action});
    if(title==='玩法说明'||title==='星尘从哪里来'){
      panel.dataset.paperSurface='camp-surface';panel.classList.add('exp-guide');
      dockBack(wrap,dismiss,'返回上一页');
    }else dockDialogClose(wrap,dismiss,'关闭'+title);
    wrap.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return;}
      if(event.key!=='Tab')return;
      const focusable=[...wrap.querySelectorAll('button,a[href]')].filter(n=>!n.closest('[hidden]'));
      const i=focusable.indexOf(document.activeElement);
      event.preventDefault();focusable[(i+(event.shiftKey?-1:1)+focusable.length)%focusable.length]?.focus();
    });
    mountMenuDialog(host,wrap,screenNode);dismiss.focus();
  }
  function attributeTable(rows,baseTitle='基础',currentTitle='当前'){
    const line=(name,before,now,cls,attrs)=>el('div','zx-attribute-row '+cls,[
      el('span','',name),el('span','',before),el('b','',now),
    ],attrs);
    return el('div','zx-attribute-table',[
      line('属性',baseTitle,currentTitle,'zx-attribute-heading'),
      ...rows.map(({key,label,before,now,change})=>line(label,before,now,change>0?'up':change<0?'down':'',{'data-attribute':key})),
    ]);
  }
  function equipmentSources(run){
    const entries=api.equipmentEffects(run);
    return el('section','zx-pause-sources',[
      el('b','zx-pause-index','维生素与道具效果'),
      ...(entries.length?entries.map(([name,effect])=>el('div','zx-attribute-source',[el('b','',name),small(effect)])):
        [small('本局尚未获得维生素或道具。')]),
    ]);
  }
  const damageHelp='物理和特殊伤害倍率已计入全局伤害。暴击、克制和针对特定敌人的效果在命中时另算。';
  const baseHelp='基础含当前形态和永久加成，当前值含本局已生效的强化。';
  function damageOrigin(run){
    const base=run?api.baseStats(run.player.speciesId,{},run.player.evoStage+run.player.growth).damage:api.startingStats(selected,false).damage;
    return el('section','zx-pause-sources',[
      el('b','zx-pause-index','全局伤害来源'),
      statRow('基础与成长',percent(base)),statRow('研究所 · 伤害','+'+percent(app.meta.labStats().damage||0)),
    ]);
  }
  function stats(run=null,back=choose,tab=0) {
    const c=run?character(run.player.speciesId):current();
    const rows=run?runAttributeRows(run,api.typeName):attributeRows(api.startingStats(selected),api.startingStats(selected,false));
    const body=[el('div','paper-info-hero',[glyph(c),col(el('b','',c.word+' · '+(run?'Lv.'+run.player.level:'开局属性')),
      small(run?'当前生命 '+Math.ceil(run.player.hp)+' / '+run.player.maxHp:'开局数值含永久加成'))]),
      ...(run?[el('nav','zx-team-tabs zx-lab-tabs zc-album-tabs',['全部属性','成长属性'].map((name,i)=>albumTab(el,button,name,i===tab,()=>stats(run,back,i),{'data-stat-tab':i})))]:[])];
    body.push(card(attributeTable(tab===1?rows.filter(row=>row.utility):rows,'基础',run?'当前':'开局')));
    if(run)body.push(small(baseHelp));
    if(tab===0)body.push(button('查看加成来源',()=>damageSources(run,()=>stats(run,back,tab)),'zx-link'),small(damageHelp));
    else body.push(small('经验获取影响拾取经验的数值。金币获取影响局内金币。'));
    screen('stats',run?'当前属性':'文字属性',run?'查看时保持暂停 · 本局属性':'开局预览 · 不包含局内临时强化',body,[button('返回',()=>{app.setScreen(null);back();})],'blue');
  }
  function damageSources(run,back) {
    const total=run?run.player.stats.damage:api.startingStats(selected).damage;
    screen('damage','加成来源','角色基础与本局强化',[
      el('div','zx-hero',[el('h1','',percent(total)),small('当前全局伤害倍率')]),
      damageOrigin(run),...(run?[equipmentSources(run)]:[]),small(damageHelp),
    ],[button('返回',back)],'blue');
  }
  function pauseAttributes(run) {
    const p=run.player;
    return el('section','zx-pause-attrs',[
      small('当前生命 '+Math.ceil(p.hp)+' / '+p.maxHp),
      attributeTable(runAttributeRows(run,api.typeName)),
      small(baseHelp),small(damageHelp),equipmentSources(run),damageOrigin(run),
    ]);
  }
  function pause(run,initialTab=run.survival?'overview':'attrs') {
    if(run.coop)saveProgress(run);
    document.querySelectorAll('.run-hint,.zx-intro').forEach(node=>node.remove());
    const p=run.player,c=character(p.speciesId);
    if(run.survival&&initialTab==='overview'){
      const room=run.survival;
      const goal=run.stageCleared||room.boss?portalMessage(run):room.bossMonster?'击败守护者 · '+room.bossMonster.name:'再坚持 '+zoneClockSeconds(run)+' 秒';
      const resume=button(run.stageCleared&&!room.boss?'继续选路':'继续战斗',()=>run.resume(),'primary',{'data-action':'pause-resume'});
      paintCampAction(el,resume,true);
      const nav=(name,id,fn)=>button(el('b','',name),fn,'zx-plain pause-menu-link',{'data-action':id,'aria-label':name,'data-paper-surface':'flat'});
      const overview=el('div','exp-pause-body pause-menu',[
        el('span','pause-location',roomNumber(run)+'　'+roomName(run)),
        el('b','pause-objective',goal),
        resume,
        el('div','pause-menu-links',[
          nav('战斗详情','pause-details',()=>pause(run,'attrs')),
          nav('设置','pause-settings',()=>settings(()=>pause(run))),
          nav('结束本轮','pause-end',()=>confirmEnd(run,'overview'))
        ])]);
      challengePanel(el,run,'战斗暂停','',[ledgerSheet(el,overview)],[],'exp-pause pause-overview');
      return;
    }
    const region=roomNumber(run);
    const identity=el('header','zx-pause-identity',[
      stagePortrait(c,run.skinLook),
      el('div','zx-pause-name',[el('b','',roomName(run)),small(region+' · '+difficultyName(run)+' · '+c.word+' Lv.'+p.level)]),
      run.coop?small('队友仍在战斗'):null,
    ]);
    const metrics=el('div','zx-pause-metrics',[
      ['clock','用时',time(run.time)],['score','击败',compactCounter(run.stats.kills)],['coin','金币',compactCounter(Math.round(run.gold))],
    ].map(([symbol,label,value])=>el('div','zx-pause-metric',[hudPaperIcon(symbol,15),small(label),el('b','',value)])));
    const entries=buildEntries(run);
    function vitaminGrade(rarity){
      const quality=choiceQuality(rarity);
      const tag=el('b','','最高'+quality.label);
      tag.style.color=quality.ink;
      tag.style.background=quality.fill;
      tag.style.padding='1px 5px';
      tag.style.borderRadius='4px';
      return tag;
    }
    function inventory(label,items,key){
      const rows=items.map(item=>el('div','zx-pause-build-row',[
        item.move&&run.survival?challengeSkillArt(el,item.id,item.src,item.name,24,'zx-loadout-icon'):loadoutIcon(item.src,item.name),
        el('span','',item.name),
        item.vitamin&&run.survival?vitaminGrade(item.rarity):null,
        el('b','',item.move?'Lv.'+item.count:'×'+item.count)]));
      return el('section','zx-pause-inventory',[el('b','zx-pause-index',label),...(rows.length?rows:[small('暂无')])],{'data-pause-section':key});
    }
    const pane=el('div','zx-pause-pane'),body=el('div','zx-pause-body',[pane]);
    let active=initialTab;
    const tabs=el('div','zx-pause-tabs',[['attrs','属性'],['build','本局构筑']].map(([key,label])=>
      profileSwitch(button,label,()=>show(key),'zx-pause-switch',{'data-pause-tab':key})),{role:'group','aria-label':'暂停资料'});
    function show(key){
      active=key;
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.pauseTab===key));
      if(key==='attrs')pane.replaceChildren(pauseAttributes(run));
      else pane.replaceChildren(inventory('招式',entries.filter(item=>item.move),'moves'),inventory('BUFF',entries.filter(item=>item.vitamin),'buffs'),inventory('道具',entries.filter(item=>!item.move&&!item.vitamin),'supplies'));
      body.scrollTop=0;
    }
    show(active);
    if(run.survival){
      body.className='exp-scroll-stats';pane.className='exp-stats-inner';
      const wrap=challengePanel(el,run,'战斗详情',roomNumber(run)+'　'+(monsterForSpecies(p.speciesId)?.name||c.word)+' Lv.'+p.level,
        [el('div','exp-pause-body',[metrics,tabs,body])],[button('返回暂停',()=>pause(run),'primary',{'data-action':'pause-back'})],'exp-pause');
      wrap.classList.add('zx-pause-screen');run.ui.pauseBack=()=>pause(run);return;
    }
    const tools=el('div','zx-row zx-pause-actions',[
      button([menuSymbol('settings',18),el('span','','设置')],()=>settings(()=>pause(run,active)),'zx-plain zx-pause-action',{'data-action':'pause-settings'}),
      button([icon('book',18,'#485E82'),el('span','','玩法说明')],help,'zx-plain zx-pause-action',{'data-action':'help'}),
    ]);
    if(run.coop)tools.append(button('暂离房间',()=>{
      saveProgress(run);run.coop.room.end('已暂离',false);app.coopRoom=null;app.toMenu();
    },'zx-plain zx-pause-action',{'data-action':'pause-leave-room'}));
    const footer=el('footer','zx-pause-footer',[
      button('结束本局',()=>confirmEnd(run,active),'danger zx-pause-end',{'data-action':'pause-end'}),
      button('继续战斗',()=>run.resume(),'primary',{'data-action':'pause-resume'}),
    ]);
    for(const action of footer.children){
      action.dataset.paperSurface='trade-action';action.replaceChildren(el('span','zx-trade-label',action.textContent));
    }
    const paper=el('div','zx-pause-leaf',[el('div','zx-pause-paper',[identity,metrics,tabs,body,tools,footer])]);
    const sheet=el('section','zx-pause-sheet',[battleDialogHeading(el('h2','','片刻休整')),paper],{role:'dialog','aria-modal':true,'aria-label':'片刻休整'});
    const wrap=run.ui.modal(el('div','zx zx-modal zx-pause',sheet,{'data-paper-surface':'flat'}));
    wrap.className='zx zx-modal-wrap zx-pause-screen';
  }
  function outcomeDialog(run,title,subtitle,body,actions=[],kind='exp-outcome'){
    if(run.survival)return challengePanel(el,run,title,subtitle,[body],actions,kind);
    for(const action of actions){
      action.dataset.paperSurface='trade-action';action.replaceChildren(el('span','zx-trade-label',action.textContent));
    }
    const panel=el('section','zx zx-outcome',[
      battleDialogHeading(el('h2','',title),subtitle),body,
      actions.length?el('footer','zx-outcome-actions',actions):null,
    ],{role:'dialog','aria-modal':'true','aria-label':title,'data-paper-surface':'flat'});
    const wrap=run.ui.modal(panel);
    wrap.className='zx zx-modal-wrap zx-outcome-overlay';
    if(run.player.dead)wrap.classList.add('zx-downed');
    run.ui.root.classList.add('zx-showing-outcome');
    return wrap;
  }
  function showRevive(run){
    document.querySelectorAll('.run-hint,.zx-intro').forEach(node=>node.remove());
    const ad=window.reviveAd,c=character(run.player.speciesId);
    const hint=el('b','zx-revive-copy',run.tutorial?'看完广告可满血复活一次，并获得3秒无敌':'原地满血复活并获得3秒无敌',{role:'status'});
    const body=el('div','zx-outcome-body zx-revive-body',[
      stagePortrait(c,run.skinLook),
      hint,
    ]);
    const active=()=>!run.disposed&&run.state==='modal'&&run.player.dead&&run.ui.modalEl===dialog;
    const watch=button('观看广告',async()=>{
      if(!active()||watch.disabled)return;
      watch.disabled=true;
      settle.disabled=!ad?.preview;
      if(ad?.preview)setSettleLabel('提前关闭');
      hint.textContent='正在加载广告…';
      let completed;
      try{
        completed=await ad.show(seconds=>{hint.textContent='模拟广告 · 剩余 '+seconds+' 秒';});
      }catch{
        hint.textContent='广告暂不可用，请稍后重试';
      }
      if(!active())return;
      if(completed===true)return run.reviveFromAd();
      if(completed===false)hint.textContent='广告未看完，可重新观看';
      watch.disabled=settle.disabled=false;
      setSettleLabel('死亡结算');
    },'primary',{'data-action':'revive-watch'});
    const settle=button('死亡结算',()=>{
      if(!active())return;
      if(watch.disabled)return ad.skip?.();
      return run.finish(false);
    },'',{'data-action':'revive-settle'});
    const subtitle=roomNumber(run)+'  ·  '+(run.survival?monsterForSpecies(run.player.speciesId).name:c.word)+' Lv.'+run.player.level+'  ·  '+difficultyName(run);
    function setSettleLabel(label){
      (settle.querySelector('.zx-trade-label')||settle).textContent=label;
      settle.setAttribute('aria-label',label);
    }
    const dialog=outcomeDialog(run,'你已倒下',subtitle,body,[watch,settle],'exp-outcome exp-revive');
  }
  function confirmEnd(run,tab) {
    const cancel=button('继续休整',()=>pause(run,tab),'',{'data-action':'end-cancel'});
    const confirm=button('结束本局',()=>{run.endHow='quit';return run.finish(false);},'danger',{'data-action':'end-confirm'});
    const hint=el('p','paper-prompt-hint',run.replayingTutorial?'结算后可回营地继续挑战或养成。':run.tutorial?'现在结算可领取宠物小伞、角色青坊主、晶石和星尘。':run.time<QUIT_REWARD_MIN_SECONDS
      ? '本局未满 '+QUIT_REWARD_MIN_SECONDS+' 秒，现在结束将获得 0 星尘。'
      : '结束后将按当前进度结算，本局临时强化随旅程结束。');
    const details=el('div','zx-end-state',[
      el('b','',(run.survival?monsterForSpecies(run.player.speciesId).name:character(run.player.speciesId).word)+' · Lv.'+run.player.level),
      el('span','',time(run.time)),
    ]);
    if(run.survival){
      const body=el('div','zx-outcome-body challenge-sheet',[hint,details]);
      outcomeDialog(run,'结束本轮？','',body,[confirm,cancel]);run.ui.pauseBack=()=>pause(run,tab);return;
    }
    const wrap=run.ui.modal(paperDecisionPanel(el,'结束本局？',hint,[details],cancel,confirm));
    wrap.className='zx zx-modal-wrap zx-dialog paper-prompt-overlay';
    run.ui.pauseBack=()=>pause(run,tab);
  }
  function buildEntries(run) {
    const moves=run.player.moves.filter(Boolean).map(move=>{
      const name=api.moveName(move.def);
      return {move:true,id:move.def.id,count:move.level,name,label:name+' Lv.'+move.level,src:api.moveIcon(move.def)};
    });
    const vitamins=[...run.player.vitamins].map(([id,value])=>{
      const name=api.vitaminName(id);
      return {vitamin:true,count:value.level,rarity:value.rarity??0,name,label:name+' ×'+value.level,src:api.vitaminIcon(id)};
    });
    const items=[...run.player.items].map(([id,count])=>{
      const name=api.itemName(id);
      return {count,name,label:name+' ×'+count,src:api.itemIcon(id)};
    });
    return [...moves,...vitamins,...items];
  }
  const loadoutIcon=(src,name)=>el('img','zx-loadout-icon',[],{src,alt:name,draggable:false});
  function emptySkillMark(){
    const mark=el('canvas','challenge-empty-mark',[],{width:36,height:36,'data-static':'true','aria-hidden':'true'});
    const g=mark.getContext('2d');g.scale(2,2);g.lineWidth=1.35;g.lineCap='round';g.lineJoin='round';
    g.strokeStyle='#ceb694';g.beginPath();
    g.moveTo(6,11);g.lineTo(12,4);g.lineTo(15,3);g.lineTo(14,7);g.lineTo(8,13);
    g.moveTo(5,10);g.lineTo(9,14);g.moveTo(6.5,12);g.lineTo(4,15);
    g.stroke();return mark;
  }
  function updateSkillSlots(slots,run){
    const p=run.player,innate=p.innateBasic;
    let moves=p.moves,capacity=p.moveSlots;
    if(innate){
      moves=[innate];
      for(const id of run.oniButtonSkills)moves.push(p.moves.find(move=>move?.def.id===id));
      capacity=moves.length;
    }
    const count=run.survival?4:run.stage===1?capacity:Math.max(4,capacity);
    while(slots.children.length>count)slots.lastElementChild.remove();
    for(let index=0;index<count;index++){
      const move=moves[index],locked=index>=capacity;
      const key=locked?'locked':move?move.def.key:'empty',level=String(move?.level||0);
      let slot=slots.children[index];
      if(!slot){
        slot=el(run.survival&&index!==0?'button':'div','zx-skill-slot',[],{'data-skill-slot':index});slots.append(slot);
        if(run.survival&&index!==0){
          slot.type='button';
          run.ui.touch.button(slot,()=>{
            if(slot.equippedMove)run.tapSkill(p.moves.indexOf(slot.equippedMove));
          });
          slot.addEventListener('click',()=>{if(!slot.equippedMove)run.openSkillSlot(index);});
        }
      }
      slot.equippedMove=move;
      const name=move?api.moveName(move.def):'';
      const tag=run.survival?skillTag(index,name,locked):'';
      if(slot.dataset.move===key&&slot.dataset.level===level&&slot.dataset.name===name&&(!run.survival||slot.dataset.tag===tag))continue;
      if(slot.dataset.move!==key||slot.dataset.name!==name||(run.survival&&slot.dataset.tag!==tag)){
        slot.dataset.name=name;
        slot.dataset.move=key;slot.className=(run.survival?'tc-btn zx-skill-slot ':'zx-skill-slot ')+(locked?'locked':move?'filled':'empty');
        slot.dataset.paperSurface=run.survival?'flat':'hud-cell';
        slot.replaceChildren(...(locked?[icon('lock',17)]:move?[
          run.survival?challengeSkillArt(el,move.def.id,api.moveIcon(move.def),name,32):loadoutIcon(api.moveIcon(move.def),name),
          el('canvas','zx-skill-cooldown',[],{width:84,height:84,'data-static':'true'}),el('b','zx-slot-level',level),
        ]:run.survival?[emptySkillMark(),el('span','challenge-empty-hit',[],{'aria-hidden':'true'})]:[]));
        if(run.survival){
          const face=el('canvas','challenge-skill-socket',[],{width:88,height:88,'data-static':'true','aria-hidden':'true'});
          drawSkillSocket(face,!!move&&!locked);slot.insertBefore(face,slot.firstChild);
          const caption=el('canvas','challenge-skill-tag',[],{width:90,height:39,'data-static':'true','aria-hidden':'true'});
          drawSkillTag(caption,tag,index===0);slot.append(caption);slot.dataset.tag=tag;
        }
      }else if(move&&!locked)updateText(slot.querySelector('.zx-slot-level'),level);
      slot.dataset.level=level;
      if(run.survival && index>0 && !move && !locked){
        slot.setAttribute('aria-label','第'+index+'个主动技能位，选择技能');
        slot.setAttribute('aria-haspopup','dialog');
      }else{
        slot.removeAttribute('aria-haspopup');
        slot.setAttribute('aria-label',(tag&&tag!==name?tag+'，':'')+(locked?'技能槽未解锁':move?name+' 等级 '+level:'空技能槽')+(run.survival&&index===0?'，自动施放':''));
      }
    }
  }
  function supplyIcons(run) {
    return Array.from(run.player.vitamins,([id,value])=>{
      const name=api.vitaminName(id),count=value.level;
      const quality=run.survival?choiceQuality(value.rarity??0):null;
      const badge=count>1?el('b','zx-slot-count',String(count)):null;
      const slot=el('div','zx-mini-slot filled',[loadoutIcon(api.vitaminIcon(id),name),badge],
        {'data-paper-surface':'hud-cell','data-vitamin':id,'data-count':count,
          'aria-label':name+' ×'+count+(quality?'，最高'+quality.label:'')});
      if(quality){
        const [fill,edge,ink]=upgradeStocks[quality.key];
        paintQuality(slot,quality);
        slot.style.background=fill;
        slot.style.border='2px solid '+edge;
        slot.style.borderColor=edge;
        if(badge)badge.style.background=ink;
      }
      return slot;
    });
  }
  function effectRow(value,tone='neutral',scope='') {
    const label=tone==='boon'?'增益':tone==='bane'?'代价':'效果';
    const sign=tone==='boon'?'＋':tone==='bane'?'－':'·';
    return el('div','zx-choice-effect '+tone,[
      el('span','zx-effect-sign',sign,{'aria-hidden':true}),
      el('span','zx-effect-value',value),
      scope?el('span','zx-effect-scope',effectScope(scope)):null,
    ],{'data-effect':tone,'aria-label':label+'：'+value+(scope?'，'+effectScope(scope):'')});
  }
  function paintQuality(node,quality){node.dataset.quality=quality.key;node.dataset.rarity=quality.label;}
  function offerContent(art,title,meta,notes=[]) {
    return [el('div','zx-deal-art',[art,qualityBadge(meta.quality)],{'data-paper-surface':meta.off?'record-paper':'level-art','data-quality':meta.quality.key}),
      el('div','zx-deal-copy',[el('div','zx-deal-title',el('b','zx-choice-title',title),{'data-paper-surface':'short-ink'}),
        meta.kind?el('small','zx-choice-kind',meta.kind):null,...notes])];
  }
  function offerBody(cards,onStats) {
    return [button([el('span','','查看当前属性'),icon('stats',15,'#65577b'),el('span','','›')],onStats,'zx-upgrade-stats',{'data-action':'upgrade-stats'}),...cards];
  }
  function choiceList(className,cards){
    const list=el('div',className,cards);
    frameChoiceCards(list);
    if(cards.length<2)return list;
    list.dataset.equalCards='true';
    // Measure the mounted cards so both renderers share the same choice height.
    let width=0,attempts=0;
    const fit=()=>{
      // Native modal transitions can attach the new choices a few frames later.
      if(!list.isConnected){
        if(window.nativeUI&&attempts++<90)requestAnimationFrame(fit);
        return;
      }
      width=list.clientWidth;
      if(!window.nativeUI)for(const card of cards)card.style.height='';
      const height=Math.max(...cards.map(card=>card.offsetHeight));
      // Native layout is recorded during drawing, after the initial RAF callbacks.
      if(!height&&window.nativeUI&&attempts++<90){requestAnimationFrame(fit);return;}
      if(height){
        for(const card of cards)card.style.height=height+'px';
        // Explicitly invalidate the native modal texture after applying the measured heights.
        if(window.nativeUI)list.dataset.equalHeight=String(height);
      }
    };
    requestAnimationFrame(()=>requestAnimationFrame(fit));
    document.fonts?.ready.then(fit);
    list.addEventListener('load',fit,true);
    if(!window.nativeUI&&typeof ResizeObserver==='function'){
      const observer=new ResizeObserver(()=>{
        if(!list.isConnected){observer.disconnect();return;}
        if(list.clientWidth!==width)fit();
      });
      observer.observe(list);
    }
    return list;
  }
  function levelUp(run,offers,chooseOffer) {
    let choosing=false;
    const choose=(offer,action)=>{
      if(choosing)return;choosing=true;
      const done=()=>chooseOffer(offer,action);
      if(window.closeAnimatedModal)window.closeAnimatedModal(run.ui.modalEl,done,action==='reroll'||run.pendingLevels>1);
      else done();
    };
    if(run.survival)return challengeDraft(el,button,api,run,offers,choose,choiceQuality);
    const cards=offers.map((offer,index)=>{
      const desc=api.offer(run,offer),quality=upgradeQuality(offer);
      const level=desc.sub.match(/★?(\d+)\s*→\s*★?(\d+)/);
      const buff=offer.kind==='upVit'||offer.kind==='newVit';
      const kind=buff?'BUFF':offer.kind==='upMove'?'招式升级':'新招式';
      const meta=level?kind+' · '+(desc.sub.includes('★')?'融合 ':'等级 ')+level[1]+' → '+level[2]:kind;
      const effects=desc.lines.map((line,i)=>{
        const label=line.replace(/₽/g,'金币').replace(/维生素/g,'BUFF');
        const m=label.match(/^([+−-]\s*\d+(?:[.,]\d+)?\s*%?)\s*(.+)$/);
        if(m)return el('div','zx-upgrade-metric',[
          el('span','',m[2].trim()),el('i','zx-metric-leader',[],{'aria-hidden':'true'}),el('strong','',m[1].trim()),
        ]);
        return text(label,i?'zx-choice-description zx-offer-note':'zx-choice-description');
      });
      const src=offer.vit?api.vitaminIcon(offer.vit):desc.type?api.moveIcon({type:desc.type}):null;
      const rail=el('div','zx-upgrade-art',[src?loadoutIcon(src,desc.title):icon('spark'),
        el('span','zx-level-stamp',quality.label),
      ],{'data-paper-surface':'level-art','data-quality':quality.key});
      const head=el('div','zx-level-head'+(buff?' buff':''),[
        el('small','zx-level-kind',meta,{title:desc.sub}),el('b','zx-choice-title',desc.title),
      ],{'data-paper-surface':buff?'short-ink':'level-title'});
      const node=button([rail,el('div','zx-upgrade-copy',[head,el('div','zx-upgrade-effects',[
        plannedUpgrade(runPlan(run),offer)?planBadge():null,...effects,
      ])])],()=>choose(offer),'zx-offer zx-quality-card',{'data-offer':index,'data-paper-surface':'level-offer','data-kind':offer.kind});
      paintQuality(node,quality);node.style.backgroundColor=upgradeStocks[quality.key][0];return node;
    });
    const popup=overlay('等级'+run.player.level+'！','',[],[],run.ui,'zx-upgrade zx-choice-dialog zx-first-batch-upgrade zx-level-up');
    const dialog=popup.querySelector('.zx-modal'),title=dialog.querySelector('h2');
    popup.classList.add('zx-upgrade-scrim');
    const header=battleDialogHeading(title,'选择 1 项强化');
    dialog.append(header,choiceList('zx-choice-list',cards),el('footer','zx-choice-actions',[
      button([icon('refresh',17,'#EEC659'),el('span','','重抽 · 剩余 '+run.rerolls+' 次')],()=>choose(null,'reroll'),'zx-reroll',{'data-paper-surface':'upgrade-reroll',disabled:run.rerolls<=0}),
    ]));
  }
  function restyleChoice(run,method,args,symbol) {
    const hud=run.ui,wrap=hud.modalEl;
    if(!wrap||wrap.querySelector('.zx-review-dialog'))return;
    const cards=[...wrap.querySelectorAll('.cards > .card')];
    if(!cards.length)return;
    const title=wrap.querySelector('h1')?.textContent||'选择强化';
    const help=[...wrap.children].filter(node=>node.classList.contains('help')).map(node=>text(node.textContent,'zx-note zx-choice-help'));
    cards.forEach((node,index)=>{
      const body=node.querySelector('.bd'),heading=body.querySelector('h3'),tag=node.querySelector('.rar,.kind');
      const art=method==='showPact'&&run.endless?glyph(characterForSpecies(run.player.speciesId)):
        node.querySelector('.top img,.top canvas')||el('b','zx-glyph',symbol);
      const meta=choiceModel(method,args,index,tag?.textContent||'');
      if(method==='showTrade'&&args[1]?.kind==='fossil')meta.kind='';
      const notes=[];
      const hasBoon=!!body.querySelector('.pact-line.boon');
      const cost=body.querySelector('.pact-line.bane b')?.textContent.trim()||'';
      const splitEffects=hasBoon&&!!cost&&!/^(无代价|没有代价|无须担心|无需担心)/.test(cost);
      for(const detail of body.children){
        if(detail===heading||/^\[\d+\]$/.test(detail.textContent.trim()))continue;
        if(detail.classList.contains('pact-line')){
          const value=detail.querySelector('b')?.textContent||detail.textContent;
          const noCost=/^(无代价|没有代价|无须担心|无需担心)/.test(value.trim());
          const tone=noCost?'neutral':detail.classList.contains('boon')?'boon':detail.classList.contains('bane')?'bane':'neutral';
          if(splitEffects)notes.push(effectRow(value,tone,tone==='bane'?(detail.querySelector('small')?.textContent||''):''));
          else notes.push(text(value,'zx-choice-description'));
        }else if(detail.textContent.trim())notes.push(text(detail.textContent,'zx-choice-note'));
      }
      // Preserve the original node and handlers, including unavailable-choice guards.
      const opacity=node.style.opacity,locked=node.classList.contains('locked');
      node.removeAttribute('style');node.style.cssText='';node.className='zx-button zx-offer zx-quality-card';
      if(opacity)node.style.opacity=opacity;else if(locked)node.style.opacity='.45';
      node.dataset.offer=String(index);paintQuality(node,meta.quality);
      if(meta.off){node.dataset.unavailable='true';node.setAttribute('aria-disabled','true');}
      if(meta.blessing){
        node.classList.add('zx-blessing-option');
        const label=heading.textContent.trim();
        const leading=label.match(/^([+−-]\d+(?:[.,]\d+)?%?)\s*(.+)$/);
        const trailing=leading?null:label.match(/^(.+?)\s*([+−-]\d+(?:[.,]\d+)?%?)$/);
        const stat=leading?leading[2]:trailing?trailing[1]:label;
        const value=leading?leading[1]:trailing?.[2];
        const mark=args[5]==='boss'?glyph(characterForSpecies(run.player.speciesId)):
          loadoutIcon(api.blessingIcon(args[2]?.[index]?.mods?.[0]?.stat),stat);
        const badge=qualityBadge(meta.quality);
        node.dataset.paperSurface='level-offer';
        node.replaceChildren(el('div','zx-blessing-row',[
          el('div','zx-blessing-seal',mark,{'data-paper-surface':'level-art','data-quality':meta.quality.key}),el('div','zx-blessing-label',[badge,el('b','',stat)]),
          el('div','zx-blessing-amount',el('b','',value||'✦'),{'data-paper-surface':'altar-value'}),
        ]));
      }else{
        node.classList.add('zx-deal-card');node.dataset.paperSurface=meta.off?'record-paper':'level-offer';
        if(meta.off){node.style.opacity='1';node.disabled=true;}
        node.replaceChildren(...offerContent(art,heading.textContent,meta,notes));
      }
    });
    const actions=[...wrap.querySelectorAll('.actions > button')];
    actions.forEach(node=>{node.className='zx-button zx-reroll';node.querySelectorAll('kbd').forEach(key=>key.remove());standardButton(node,node.textContent.trim());});
    const back=()=>{hud.hideModal();stats(run,()=>hud[method](...args));};
    const statsButton=button(method==='showTrade'?'查看属性':[icon('stats',16,'#65577b'),el('span','','查看属性')],back,'zx-choice-stats',{'data-action':'upgrade-stats'});
    document.querySelectorAll('.run-hint').forEach(node=>node.remove());
    wrap.className='zx zx-modal-wrap';
    if(method==='showBlessing'){
      wrap.classList.add('zx-upgrade-scrim');
      statsButton.classList.add('zx-reroll');statsButton.dataset.paperSurface='trade-action';
      const content=el('section','zx zx-modal zx-upgrade zx-choice-dialog zx-first-batch-upgrade zx-blessing-dialog',[
        battleDialogHeading(el('h2','',title),help.map(n=>n.textContent).join(' ')),
        choiceList('zx-choice-list',cards),el('footer','zx-choice-actions',[...actions,statsButton]),
      ],{role:'dialog','aria-label':title,'data-choice':method,'data-paper-surface':'flat'});
      wrap.replaceChildren(content);return;
    }
    wrap.classList.add('zx-loot-scrim');
    for(const action of [statsButton,...actions]){
      action.dataset.paperSurface='trade-action';action.replaceChildren(el('span','zx-trade-label',action.textContent.trim()));
    }
    const content=el('section','zx zx-modal zx-upgrade zx-choice-dialog zx-scene-offers',[
      ...(help.length?[el('div','zx-scene-caption',help)]:[]),choiceList('zx-choice-list',cards),
      el('footer','zx-choice-actions',[statsButton,...actions]),
    ],{'data-choice':method,'data-paper-surface':'flat'});
    if(method==='showTrade'&&args[1]?.kind==='fossil')content.classList.add('zx-fossil-offers');
    wrap.replaceChildren(battleDialogFrame(content,el('h2','',title)));
  }
  function restyleItems(run,keys,choice=false,{chest=false,clearItem=false,refresh}={}) {
    const wrap=run.ui.modalEl;
    const cards=choice?[...wrap.querySelectorAll('.cards > .card')]:[...wrap.children].filter(node=>node.classList.contains('card'));
    if(!cards.length)return;
    const title='发现道具';
    const notes=[...wrap.children].filter(node=>node.classList.contains('help')&&!/^选择一项[。！!]?$/.test(node.textContent.trim())).map(node=>text(node.textContent,'zx-item-note'));
    cards.forEach((node,index)=>{
      const body=node.querySelector('.bd'),heading=body.querySelector('h3');
      const quality=choiceQuality(api.itemRarity(keys[index]));
      const picture=el('img','zx-item-image',[],{src:api.itemIcon(keys[index]),alt:heading.textContent,draggable:false});
      // Reuse the choice nodes and original action buttons to retain their
      // reward callbacks, keyboard bindings and protection against double taps.
      node.removeAttribute('style');node.style.cssText='';node.className='zx-item-card zx-quality-card'+(choice?' zx-item-option':'');paintQuality(node,quality);
      node.dataset.itemChoice=keys[index];
      const planned=planIncludes(runPlan(run),'items',keys[index]);
      if(!choice){
        node.className='zx-loot-display';node.dataset.paperSurface='level-offer';
        const badge=qualityBadge(quality);
        const affects=body.querySelector('.affects'),unused=affects?.classList.contains('none');
        const story=body.querySelector('.muted')?.textContent.trim();
        const effect=body.querySelector('p')?.textContent.trim(),count=run.player.items.get(keys[index])??0;
        const warning=unused?el('span','zx-loot-fit','当前招式用不到',{'aria-label':affects.textContent}):null;
        const held=el('div','zx-loot-limit',[el('span','','当前持有'),el('b','','×'+count)]);
        node.replaceChildren(el('div','zx-loot-stage',[picture,badge,warning],{'data-paper-surface':'level-art','data-quality':quality.key}),
          el('div','zx-loot-leaf',[el('div','zx-loot-name',el('h3','',heading.textContent),{'data-paper-surface':'short-ink'}),
            el('div','zx-loot-copy',[planned?planBadge():null,effect?text(effect,'zx-choice-description zx-loot-effect'):null,
              affects&&!unused?text(affects.textContent,'zx-loot-beneficiaries'):null,story?text(story,'zx-loot-story'):null]),held]));
        return;
      }
      const held=body.querySelector('.cap');
      const effects=[...body.children].filter(n=>n!==heading&&n!==held&&!n.classList.contains('key')&&n.textContent.trim()).map(n=>n.textContent);
      itemOffer(node,{key:keys[index],name:heading.textContent,picture,quality,planned,effects,held:held?.textContent.replace(/^你有\s*/,'持有 ')});
      if(chest)node.querySelector('.zx-pick-copy').append(rewardChest());
    });
    const actions=[...wrap.querySelectorAll('.actions > button')];
    actions.forEach((node,index)=>{
      if(chest||clearItem){
        const label=node.textContent;
        node.className='zx-button zx-chest-refresh';
        node.dataset.paperSurface='trade-action';
        node.setAttribute('aria-label',label);
        standardButton(node,label);
        if(refresh.available)node.replaceChildren(icon('refresh',17,node.disabled?'#554D58':'#EEC659'),
          el('span','',node.disabled?'金币不足':'刷新'),hudPaperIcon('coin',18),el('b','',number(refresh.cost)));
        return;
      }
      node.querySelectorAll('kbd').forEach(key=>key.remove());
      const label=node.textContent.trim().replace(/₽/g,'金币').replace(/^无\s*[（(]/,'放弃拾取（');
      node.replaceChildren(label);node.className='zx-button'+(!choice&&index===0?' primary':' zx-item-sell');
      standardButton(node,label);
      node.dataset.itemAction=!choice&&index===0?'take':'sell';node.dataset.paperSurface='trade-action';
      node.setAttribute('aria-label',label);
      const amount=label.match(/\+(\d+)/);
      if(amount&&node.dataset.itemAction==='sell')node.replaceChildren(el('span','',choice?'放弃拾取':'出售'),hudPaperIcon('coin',16),el('strong','','+'+amount[1]));
    });
    document.querySelectorAll('.run-hint').forEach(node=>node.remove());
    wrap.className='zx zx-modal-wrap';
    const footer=el('footer','zx-item-actions',choice?actions:actions.reverse(),{'data-paper-surface':'flat'});
    if(refresh)footer.prepend(el('div','zx-chest-wallet',[
      el('div','zx-chest-gold',[hudPaperIcon('coin',18),el('b','',number(run.gold))],{'aria-label':'局内金币 '+run.gold}),
      el('small','','已刷新 '+refresh.count+' 次'),
    ]));
    const content=el('section','zx zx-modal zx-item-dialog '+(choice?'zx-item-pick':'zx-loot-dialog'),[
      choiceList('zx-item-body',cards),footer,
    ],{'data-choice':choice?'showItemChoice':'showItem','data-paper-surface':'flat'});
    wrap.classList.add('zx-loot-scrim');
    const heading=clearItem?'第 '+run.stage+' 关 · 选择道具':chest?'第 '+run.stage+' 关宝箱':choice?'选择道具':title;
    if(chest||clearItem)content.classList.add('zx-chest-pick');
    const selection=keys.length===3?'三选一':keys.length===2?'二选一':'领取道具';
    const clearCaption=selection+' · 选好后进入第 '+(run.stage+1)+' 关';
    const caption=clearItem?clearCaption:chest?'选择 1 件道具 · 领取后返回庭院'
      :choice?(notes.map(n=>n.textContent).join(' ')||'选择 1 件拾取'):'';
    wrap.replaceChildren(battleDialogFrame(content,el('h2','',heading),caption));
  }
  function settlementSaved(ticketId,receipt){
    const dialog=app.run?.ui.modalEl;
    if(!app.run && app.screen?.dataset.page==='home' && receipt?.record?.tutorial && receipt.profile){
      app.meta.adopt(receipt.profile);
      home();
      return true;
    }
    if(!ticketId||!dialog?.isConnected||dialog.dataset.pendingTicket!==ticketId)return false;
    if(receipt?.profile)app.meta.adopt(receipt.profile);
    dialog.acceptReceipt(receipt);return true;
  }
  function settlementItems(received,runItems=[],tutorial=false){
    let drops=received,heading='本局获得';
    if(tutorial){
      // A QR replay can have an empty receipt or just the previously missed pet.
      // Show the one-time gift in full and use the receipt for its claim status.
      drops={stardust:tutorialGift.stardust,crystals:{type:'middle',amount:tutorialGift.crystals},
        heroes:[tutorialGift.hero],pets:[tutorialGift.pet]};
      if(!received)heading='新手奖励预览';
      else if(!received.stardust)heading=received.pets?.includes(tutorialGift.pet)
        ?'本次补领 · '+petById(tutorialGift.pet).name:'新手奖励已领取';
    }
    const dust=drops?.stardust??0;
    const tiles=[];
    function tile(key,name,count,art,kind=''){
      const caption=kind&&!tutorial?kind+'·'+name:name;
      const unlock=tutorial&&kind?'新'+kind:'';
      tiles.push(el('div','report-item',[
        el('div','report-item-face',[art,el('b','report-item-count','×'+number(count))]),
        el('span','report-item-name',caption),
        unlock?el('small','report-item-kind',unlock):null
      ],{'data-loot-key':key,'aria-label':(unlock?unlock+' ':'')+caption+' ×'+count}));
    }
    if(dust>0)tile('dust','星尘',dust,tutorial?menuSymbol('stardust',30):el('b','report-dust','✦'));
    for(const {type:key,amount:count} of crystalDrops(drops)){
      const art=el('canvas','report-item-art',[],{width:64,height:64,'data-static':'true'});
      currencyIcon(art.getContext('2d'),key,3,3,58);
      tile(key,tutorial&&key==='middle'?'中阶晶石':currencyNames[key],count,art);
    }
    for(const id of drops?.heroes??[]){
      const hero=monsterForSpecies(id);
      if(!hero)continue;
      const art=el('canvas','report-item-art',[],{'data-static':'true'});
      drawMenuGlyph(art,hero.name);
      tile('hero-'+id,hero.name,1,art,'角色');
    }
    for(const id of drops?.pets??[]){
      const pet=petById(id);
      if(!pet)continue;
      const art=el('canvas','report-item-art',[],{width:64,height:64,'data-static':'true'});
      const draw=()=>paintPet(art.getContext('2d'),pet,2,2,60,draw);
      draw();
      tile('pet-'+id,pet.name,1,art,'宠物');
    }
    for(const [key,count] of runItems){
      if(count>0)tile(key,api.itemName(key),count,el('img','report-item-art',[],{src:api.itemIcon(key),alt:api.itemName(key)}));
    }
    const rows=[];
    for(let i=0;i<tiles.length;i+=4)rows.push(el('div','report-item-row',tiles.slice(i,i+4)));
    return el('section','report-loot',[el('div','report-loot-title',[
      el('i','report-rule'),el('b','report-loot-heading',heading),el('i','report-rule')]),
      rows.length?el('div','report-loot-scroll',rows):el('small','report-loot-empty','本局未获得奖励')
    ]);
  }
  function chapterScreen(run,emblem){
    if(run.chapterScreen?.isConnected)return run.chapterScreen;
    const wrap=run.ui.modal();wrap.className='zx zx-modal-wrap exp-scrim';
    run.ui.root.classList.add('zx-showing-outcome');
    wrap.presentChapter=chapterVictory(wrap,profile().settings.reduceFlashes,emblem);
    run.chapterScreen=wrap;return wrap;
  }
  function leaveSummary(){app.setScreen(null);app.toMenu();}
  function tutorialCompanion(run){
    if(run.ui.modalEl?.companionArrival)return run.ui.modalEl.companionArrival;
    const pet=petById(tutorialGift.pet);
    const status=el('div','exp-sub','正在保存本局结算',{role:'status'});
    let openRewards;
    const view=button('查看奖励',()=>{
      if(!run.disposed && run.ui.modalEl===dialog)openRewards?.();
    },'primary',{'data-action':'view-tutorial-rewards'});
    view.disabled=true;
    const dialog=challengePanel(el,run,pet.name,'',[petRevealStage(el,pet),el('b','exp-title','下次算我一个，一起打败它！'),status],
      [view],'exp-outcome exp-tutorial-summary');
    return dialog.companionArrival={dialog,ready(open,message){
      openRewards=open;
      status.textContent=message;
      status.hidden=!message;
      view.disabled=false;
      window.refreshRewardLayout?.(dialog);
    }};
  }
  function summary(run,result,reward,error,viewTutorialRewards=false){
    if(run.disposed || (scans?.pending && run.scanId!==scans.pending))return;
    let dialog;
    const pending=!!(!reward&&result.id&&app.meta.hasPending(result.id));
    function bindReceipt(){
      dialog.dataset.result='summary';
      if(pending){
        dialog.dataset.pendingTicket=result.id;
        dialog.acceptReceipt=ack=>summary(run,ack?.record??result,ack??{},'',viewTutorialRewards);
      }else{
        delete dialog.dataset.pendingTicket;
        delete dialog.acceptReceipt;
      }
    }
    const tutorial=run.tutorial && result.end?.how!=='rescued';
    if(tutorial && !viewTutorialRewards){
      const arrival=tutorialCompanion(run);
      dialog=arrival.dialog;
      bindReceipt();
      arrival.ready(()=>summary(run,result,reward,error,true),reward?'':pending?'结算待同步':'结算未保存');
      return;
    }
    const pendingMessage=small(error||'');
    const retry=pending && button('重试同步',async()=>{
      retry.disabled=true;retry.textContent='正在同步';
      try{
        const state=await app.meta.retryPending();
        if(run.ui.modalEl!==dialog||!dialog.isConnected||dialog.dataset.pendingTicket!==result.id)return;
        if(!app.meta.hasPending(result.id)){summary(run,result,null,state.error||'这局的结算未能确认。',viewTutorialRewards);return;}
        pendingMessage.textContent=state.error||'暂时无法同步，请稍后重试。';
      }finally{
        if(run.ui.modalEl===dialog&&dialog.isConnected){
          retry.disabled=false;retry.textContent='重试同步';
        }
      }
    },'zx-plain',{'data-action':'retry-settlement'});
    const win=result.victory,single=result.mode===SINGLE_STAGE,guardians=single?1:FOREST_COMBAT_ZONES;
    const c=character(result.species);
    const captured=reward&&!run.survival?collectionRewards(reward.profile??profile(),run.collectionStart):[];
    const entries=run.survival?[]:buildEntries(run);
    const progress=result.survival?[result.splits.length+' / '+run.survival.stageCount,'完成关卡']:[Math.min(guardians,result.bosses||0)+' / '+guardians,'区域镇守'];
    const metrics=[[time(result.time),win?'通关时间':'生存时间'],[compactCounter(result.kills),'击败敌人'],progress];
    const buildGroup=(name,items)=>{
      if(!items.length)return null;
      const rows=[];
      for(let i=0;i<items.length;i+=2){
        rows.push(el('div','zx-build-pair',items.slice(i,i+2).map(item=>
          el('div','zx-build-entry',[
            el('span','zx-build-stamp',loadoutIcon(item.src,item.name)),
            el('span','zx-build-name',item.name),el('b','zx-build-quantity',(item.move?'Lv.':'×')+item.count),
          ],{'aria-label':item.label}))));
      }
      return el('section','zx-build-group',[el('div','zx-build-index',[el('b','',name),el('i')]),...rows]);
    };
    const build=entries.length?el('section','zx-outcome-build',[
      el('b','','本局构筑'),el('div','zx-outcome-stash',[
        buildGroup('招式',entries.filter(i=>i.move)),buildGroup('BUFF',entries.filter(i=>i.vitamin)),buildGroup('道具',entries.filter(i=>!i.move&&!i.vitamin)),
      ]),
    ]):null;
    const drops=reward?.rewards??result.rewards;
    const received=reward?{...drops,stardust:reward.stardust??drops?.stardust}:null;
    const chapterReport=run.survival && (win||tutorial);
    const failed=run.survival&&!chapterReport;
    const hero=(monsterForSpecies(result.species)?.name||c.word)+' Lv.'+result.level;
    const receipt=el('div',failed?'zx-outcome-body exp-loss-receipt':'zx-outcome-body',[
      failed?el('div','exp-loss-progress',[
        el('small','','本轮止步于'),el('b','',difficultyName(result)+' · '+roomNumber(run)),
        el('span','',roomName(run)+'　·　'+hero)
      ]):null,
      failed?el('div','exp-loss-stats',[el('span','','坚持 '+time(result.time)),el('span','','击败 '+compactCounter(result.kills))]):null,
      chapterReport?el('div','report-battle-line',[
        [win?'用时':'坚持',time(result.time)],['击败',compactCounter(result.kills)],['关卡',result.splits.length+' / '+run.survival.stageCount]
      ].map(([key,value])=>el('div','report-fact',[el('small','',key),el('b','',value)]))):null,
      ...(run.survival?[
        (tutorial||received)?settlementItems(received,failed&&!run.tutorial?run.player.items:[],tutorial):null,
        !reward?small(pending?'结算待同步':'结算未保存'):null,
        !reward&&error?pendingMessage:null,pending?retry:null
      ]:[
        el('div','zx-outcome-reward',[
          el('b','',reward?'星尘  +'+number(reward.stardust):pending?'结算待同步':'结算未保存'),
          !reward?pendingMessage:null,pending?retry:null,
        ]),
        el('div','zx-outcome-metrics',metrics.map(([v,k])=>el('div','zx-outcome-stat',[el('b','',v),el('small','',k)]))),
      ]),
      !run.tutorial&&win&&result.tier<2&&app.meta.biomeTier('forest')>result.tier?small('已解锁'+difficulties[result.tier+1].name+'难度'):null,
      captured.length?text('新收录 · '+captured.map(entry=>monsterForSpecies(entry.id)?.name||glyphWordForSpecies(entry.id)).join('、'),'zx-outcome-note'):null,
      build,
    ]);
    const playAgain=legacyScenes&&run.coop?()=>{leaveSummary();multiplayer();}:()=>start(app.lastCfg);
    const actions=[
      button(run.survival?'回到营地':'回到首页',leaveSummary,tutorial?'primary':'',{'data-action':'report-home'}),
      ...(run.tutorial?[]:[button(run.coop?'重新组队':win?'再来一局':'再试一次',playAgain,'primary',{'data-action':'report-again'})]),
    ];
    const subtitle=run.tutorial?'新手试炼 · '+roomNumber(run):difficultyName(result)+' · '+roomNumber(run)+'　'+hero;
    if(chapterReport){
      const emblem=tutorial?tutorialRewardEmblem:chapterClearEmblem;
      dialog=chapterScreen(run,emblem);
      dialog.querySelector('.exp-final-win')?.remove();
      dialog.presentChapter(campDialogContent(el,emblem.title,subtitle,[ledgerSheet(el,receipt)],actions,
        'exp-outcome exp-final-win'+(tutorial?' exp-tutorial-rewards':''),emblem.src));
    }else if(failed)dialog=challengePanel(el,run,'挑战失败','',[ledgerSheet(el,receipt)],actions,'exp-outcome exp-loss');
    else dialog=outcomeDialog(run,'最终结算',subtitle,receipt,actions);
    bindReceipt();
  }
  function attachRun(run) {
    if(run.survival)window.prepareDraftPrints?.();
    run.collectionStart={league:[...profile().league],shinies:[...profile().shinies],classics:[...(profile().classics??[])]};
    const hud=run.ui;selected=character(run.startSpecies).id;
    if(run.scanId)hud.trialSettled=()=>{
      if(scans.pending===run.scanId)scans.pending=0;
    };
    api.glyphs(run);run.input.fixedCamera=true;run.input.mouseDX=run.input.mouseDY=run.input.wheel=0;
    const hint=run.hints.show.bind(run.hints);
    run.hints.show=(key,site)=>{if(run.state==='play'&&!run.stageCleared&&!app.screen&&!hud.hasModal())hint(key,site,run);};
    hud.showPause=pause;hud.showLevelUp=levelUp;
    hud.showSkillPicker=(r,offers,choose)=>challengeSkillPicker(el,button,api,r,offers,choose);
    hud.showRevive=showRevive;hud.showSummary=summary;hud.showSlots=slots;
    const hideBattleModal=hud.hideModal.bind(hud);
    hud.hideModal=(...args)=>{
      hud.root.classList.remove('zx-showing-outcome','zx-showing-atlas');
      return hideBattleModal(...args);
    };
    hud.saving=active=>{
      hud.savingEl?.remove();hud.savingEl=null;
      if(!active)return;
      if(run.tutorialAdReviveUsed && run.player.dead){
        hud.savingEl=challengePanel(el,run,'复活次数已用完','新手试炼结束',[],[],'exp-outcome');
        return new Promise(resolve=>setTimeout(resolve,1800));
      }
      if(run.tutorial){tutorialCompanion(run);return;}
      if(run.survival&&run.victory&&!run.tutorial){chapterScreen(run);return;}
      hud.savingEl=outcomeDialog(run,'旅程结束','',el('div','zx-outcome-confirm',el('b','','正在保存本局结算'),{role:'status'}));
    };
    let expandedMap=null;
    hud.mapFacilityKind=run.survival?'portal':'chest';
    const mapIcons=new Map();
    hud.mapFacilityIcon=kind=>{
      if(!mapIcons.has(kind)){
        const image=new Image();
        image.onload=()=>{
          if(expandedMap?.canvas.isConnected){expandedMap.paint();window.invalidateUI?.();}
        };
        mapIcons.set(kind,image);
        image.src=api.facilityIcon(kind);
      }
      return mapIcons.get(kind);
    };
    hud.showMap=(r,fromPause=false)=>{
      const close=fromPause?()=>pause(r):()=>r.resume();
      const atlas=regionAtlas(r.terrain);
      const aspect=Math.max(.75,Math.min(1,atlas.z/atlas.x+.08));
      const side=Math.max(100,Math.floor(Math.min(472,window.innerWidth-30,(window.innerHeight-195)/aspect)));
      const height=Math.round(side*aspect);
      const canvas=el('canvas','zx-battle-map-art',[],{width:side*2,height:height*2,'data-static':'true',role:'img','aria-label':'全区设施与当前位置，地图上方为北'});
      const frame=el('div','zx-battle-map-frame',canvas);
      frame.style.width=side+'px';frame.style.height=height+'px';
      const panel=el('section','zx zx-battle-map zx-atlas',[
        el('header','zx-atlas-key',[el('div','zx-atlas-titles',[
          el('small','','区域地图'),el('h2','',roomName(r))]),
          el('b','zx-atlas-zone',roomNumber(r),{'data-paper-surface':'atlas-zone'})],{'data-paper-surface':'atlas-heading'}),
        el('small','zx-atlas-north','▲ N',{'aria-hidden':'true'}),frame,
      ],{role:'dialog','aria-label':'区域地图','data-paper-surface':'atlas-sheet'});
      panel.style.width=(side+14)+'px';
      const wrap=hud.modal(panel);wrap.className='zx zx-modal-wrap zx-atlas-overlay';
      hud.root.classList.add('zx-showing-atlas');
      dockDialogClose(wrap,button('返回',close,'',{'data-action':'close-battle-map'}),'关闭区域地图');
      const viewRatio=Math.max(1,Math.max(atlas.x,atlas.z/aspect)*2*mapWorldScale/94);
      const center={x:0,z:0};
      function paint(){
        drawBattleMinimap(canvas,r,{shadow:false,square:true,atlas,viewRatio,center,facilityKind:null});
      }
      paint();
      expandedMap={canvas,paint,at:performance.now()};
      hud.pauseBack=close;
    };
    hud.mapOpen=()=>!!hud.root.querySelector('.zx-battle-map');
    for(const method of ['showItem','showItemChoice']){
      const render=hud[method].bind(hud);
      hud[method]=(r,items,...args)=>{
        if(r.survival&&method==='showItemChoice'){
          const [take,{clearItem,chest,refresh}={}] = args;
          const skills=items.every(item=>typeof item!=='string'&&item.kind?.endsWith('Move'));
          const detail=roomNumber(r)+(clearItem?'　道具/强化 · 回血 30%':skills?'　技能三选一':'　道具与强化');
          return challengeDraft(el,button,api,r,items,take,choiceQuality,{items:true,success:clearItem,detail,refresh,optional:!clearItem&&!chest});
        }
        const result=render(r,items,...args);
        restyleItems(r,method==='showItem'?[items]:items,method==='showItemChoice',args[1]);return result;
      };
    }
    for(const [method,symbol] of Object.entries({showBlessing:'祝',showTrade:'易',showPact:'契'})){
      const render=hud[method].bind(hud);
      hud[method]=(...args)=>{
        if(run.survival&&method==='showBlessing'){
          const [,title,offers,take,help]=args;
          return challengeDraft(el,button,api,run,offers,take,choiceQuality,{blessing:true,detail:title+' · '+(help||'选择一项祝福')});
        }
        const result=render(...args);restyleChoice(run,method,args,symbol);return result;
      };
    }
    const routeHeading=route=>route.role.split(' · ')[1];
    hud.showBranch=(r,ids,choose)=>{
      let chosen=false;
      const options=windRoutes.filter(route=>ids.includes(route.middle)).map(route=>{
        const speed=hasWindSpeedPassive(route.middle),name=routeHeading(route)+'路线';
        const metric=speed?'移速与撞击':'攻击速度';
        const power=speed?'×'+windRushMultiplier(route.middle)+' → ×'+windRushMultiplier(route.final):'×10';
        const bonus=speed?'×'+windRushDragonBonus[route.middle]+' → ×'+windRushDragonBonus[route.final]:'';
        const detail=speed?'撞最终首领额外伤害':'两阶大招效果相同';
        const ultimate=character(route.middle).ult,from=r.player.speciesId;
        return button([
          branchRoutePreview(from,route,speed),
          el('div','zx-branch-copy',[
            el('b','zx-branch-name',name),
            el('small','zx-branch-ult','大招 · '+ultimate+' · '+speedDuration+' 秒'),
            el('div','zx-branch-gain',[el('span','',metric),el('b','',power)]),
            el('div','zx-branch-detail',[el('span','',detail),bonus?el('b','',bonus):null]),
          ]),
        ],()=>{if(chosen)return;chosen=true;choose(route.middle);},'zx-branch-choice',{
          'data-branch-id':route.middle,'data-paper-surface':'record-paper',
          'aria-label':name+'，'+[from,route.middle,route.final].map(id=>character(id).word).join(' → ')+'。大招'+ultimate+'，持续 '+speedDuration+' 秒，'+metric+power+'。'+detail+bonus,
        });
      });
      const pane=overlay('风起两路','点选一条路线，立即进阶',[choiceList('zx-branch-list',options)],[],hud,'zx-route-picker');
      pane.classList.add('zx-loot-scrim','zx-route-scrim');
      pane.querySelector('.zx-route-picker').dataset.paperSurface='flat';
    };
    function intro(title,subtitle) {
      if(profile()?.settings.showBanners===false)return;
      const feed=app.ui.querySelector('.zx-combat-feed');
      if(!feed)return;
      feed.querySelector('.zx-intro')?.remove();
      const banner=el('div','zx zx-intro zx-arrival',[arrivalPennant(),el('div','zx-arrival-copy',[el('small','',subtitle),el('b','',title)])],
        {role:'status','aria-live':'polite','data-ui-layer':'stage-intro'});
      feed.append(banner);
      setTimeout(()=>banner.remove(),1800);
    }
    hud.petObtained=(pet,egg)=>petEncounterPanel(el,button,run,pet,egg);
    hud.roomSignal=options=>roomSignal(el,run,roomNumber(run)+'　·　'+roomName(run),options);
    let introRoom;
    hud.stageIntro=r=>{
      if(r.survival){
        // The guardian and tutorial finale show their own arrival cards at the door.
        introRoom=r.survival.bossMonster && (!r.survival.boss || r.tutorial)?null:r.survival;
        return;
      }
      if(r.terrain.bossSite)intro(paperStages[r.stage-1],'桌上世界 · 圣地');
      else if(!r.sanctuary)intro(paperStages[r.stage-1],'桌上世界 · 第 '+r.stage+' 区');
    };
    function showRoomSignal(){
      const room=run.survival;
      if(!room||run.state!=='play'||app.screen||hud.hasModal()||document.hidden)return;
      if(run.stageCleared||room!==introRoom)return;
      introRoom=null;
      if(run.meta.profile.settings.showBanners===false)return;
      run.state='paused';
      hud.roomSignal().then(done=>{
        if(done&&run.state==='paused'&&run.survival===room){
          run.resume();if(document.hidden)run.pause();
        }
      });
    }
    hud.compact=true;
    const node=el('div','zx zx-hud');node.dataset.hud='true';
    const levelValue=el('b','zx-hud-level'),gold=el('b','zx-hud-gold'),score=el('b','zx-hud-score');
    const clock=el('b','zx-hud-clock'),inventory=el('div','zx-loadout');
    const skillSlots=el('div','zx-skill-slots',[],{'data-ui-layer':'skills','aria-label':'本局技能'});
    const c=character(run.startSpecies),coin=new Image();
    coin.alt='金币';coin.src=assetUrl('ui/icons/coin.png');
    const stageCaption=el('canvas','zx-stage-caption',[],{width:run.survival?304:368,height:run.survival?36:52,role:'img',...(run.survival?{}:{'data-ui-region':'hud-top'}),'data-static':'true'});
    const vitamins=el('div','zx-hud-vitamins vitamin-rail',[],{'aria-label':'本局BUFF','data-ui-layer':'items'});
    inventory.append(el('div','zx-loadout-top',run.survival?[vitamins]:[skillSlots,vitamins]));
    const health=el('canvas','zx-player-health',[],{width:176,height:40,'data-static':'true','data-ui-layer':'health',role:'progressbar','aria-label':'角色生命','aria-valuemin':0});
    node.classList.add('zx-hud-'+c.tone,'zx-hud-paper','zx-square-hud');
    if(run.survival)node.classList.add('challenge-hud');
    const portrait=el('canvas','zx-profile-art',[],{width:run.survival?374:372,height:run.survival?80:104,role:'progressbar','aria-label':c.name+' · 升级经验','aria-valuemin':0,'aria-valuemax':100});
    if(run.survival)portrait.dataset.uiRegion='challenge-profile';
    portrait.dataset.static='true';
    portrait.dataset.uiLayer='portrait';
    const xpRing=new ExperienceRing(run.player,performance.now());
    const experience=()=>xpRing.progress;
    hud.experienceReady=()=>xpRing.ready && xpRing.level===run.player.level;
    let portraitFrame=0,statusKey='',stageKey='';
    const refreshPortrait=()=>{
      const progress=experience(),word=glyphWordForSpecies(run.player.speciesId??run.startSpecies);
      const level=compactCounter(xpRing.level),coins=compactCounter(Math.round(run.gold)),kills=compactCounter(run.stats.kills);
      const coinReady=coin.complete&&coin.naturalWidth>0;
      const hero=character(run.player.speciesId);
      const key=[progress,level,coins,kills,word,run.skinLook,coinReady].join('|');
      if(key===statusKey)return;
      statusKey=key;
      const status={word,tone:hero.tone,look:run.skinLook,level,progress,gold:coins,kills};
      if(run.survival){
        const name=monsterForSpecies(run.player.speciesId)?.name||hero.name;
        drawChallengeStatus(portrait,status,name,coinReady?coin:null);
        portrait.setAttribute('aria-valuetext',name+'，等级 '+level+'，经验 '+Math.floor(progress*100+.00001)+'%，本轮金币 '+coins);
      }else drawBattleStatus(portrait,status,coinReady?coin:null);
      portrait.dataset.progress=String(progress);portrait.dataset.frame=String(++portraitFrame);
      portrait.setAttribute('aria-valuenow',Math.floor(progress*100+1e-7));
      updateText(levelValue,'Lv.'+xpRing.level);
      updateText(gold,coins);updateText(score,kills);
      gold.dataset.total=String(Math.round(run.gold));score.dataset.total=String(run.stats.kills);
    };
    refreshPortrait();
    const minimap=hud.minimap;minimap.classList.add('zx-minimap');minimap.width=minimap.height=240;minimap.dataset.static='true';
    minimap.dataset.uiLayer='minimap';
    minimap.setAttribute('aria-label','附近地图，点击查看更大范围');
    if(run.survival){
      minimap.remove();
      hud.peekMap=null;
    }
    const timePrint=el('canvas','zx-timer-print',[],{width:184,height:58,'data-static':'true','aria-hidden':'true'});
    const clockDock=el('div','zx-map-clock',[clock,timePrint],{'data-ui-layer':'counters','aria-label':'关卡时间'});
    const pauseIcon=challengeControlIcon(el,'pause');
    if(!run.survival)pauseIcon.classList.add('zx-pause-print');
    const pauseButton=button(pauseIcon,()=>run.pause(),'zx-hud-pause zx-plain',{'data-paper-surface':'flat','aria-label':'暂停'});
    pauseButton.dataset.uiRegion='challenge-pause';
    const bag=run.survival?button(challengeControlIcon(el,'bag'),()=>challengeBag(el,button,run,()=>buildEntries(run)),'exp-bag-button zx-plain',{'aria-label':'本局背包','data-action':'battle-bag','data-paper-surface':'flat'}):null;
    if(run.survival){
      inventory.dataset.uiRegion='challenge-loadout';
      bag.dataset.uiRegion='challenge-bag';
      stageCaption.dataset.uiRegion='challenge-stage';
      clockDock.dataset.uiRegion='challenge-clock';
      clockDock.setAttribute('role','timer');
    }
    else node.append(stageCaption);
    node.append(el('div','zx-hud-top',[
      run.survival?stageCaption:null,bag,
      el('div','zx-hud-profile',[portrait,
        el('div','zx-status-values',[levelValue,gold,score],{'data-ui-hidden':'true'})]),
      inventory,run.survival?null:minimap,el('div','zx-status-row',run.survival?[]:[clockDock]),run.survival?clockDock:null,pauseButton,
    ],{'data-ui-region':run.survival?'challenge-stack':'hud-stack'}),health);
    // Touch controls live beside #hud. Place the new bar above their gesture
    // surface so the pause button receives an actual native pointer event.
    const portalGuide=el('div','zx-portal-guide',[el('b')],{'aria-live':'polite'});
    portalGuide.hidden=true;
    hud.root.append(node);
    const combo=hud.els.streak;
    combo.dataset.uiLayer='streak';
    combo.classList.add('zx-combo');combo.firstElementChild.textContent='连击';
    combo.firstElementChild.dataset.paperText=combo.children[1].dataset.paperText='outlined';
    hud.hudEl.append(combo);
    const updatePeers=run.coop?createPeerHud(run,node,el):null;
    const combatFeed=installReviewBattle(hud,run,node.querySelector('.zx-hud-top'),{wordFor:glyphWordForSpecies,typeName:api.typeName,typeOf:api.speciesType});
    // Shared by evolution results, the ultimate indicator and the final countdown.
    const stillMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let resultSlip=null, preparedResult=null;
    function clearEvolution(){
      resultSlip?.node.remove();resultSlip?.stamp.remove();resultSlip=null;
    }
    function evolutionCard(from,to){
      if(preparedResult?.from!==from || preparedResult?.to!==to){
        preparedResult={...evolutionResult(character(from),character(to),run.skinLook),from,to};
      }
      return preparedResult;
    }
    hud.showEvolution=(from,to)=>{
      combatFeed.clearAnnouncement();
      clearEvolution();
      if(from==null)preparedResult=null;
      else evolutionCard(from,to);
    };
    hud.prepareEvolutionResult=(from,to,before,after)=>{
      const card=evolutionCard(from,to);
      card.setHealth(before,after);
      const animate=!run.hideOwnFx&&profile()?.settings.showBanners!==false&&!run.vfx.calm&&!stillMotion?.matches;
      card.paint(animate?0:1);
      card.settled=!animate;
    };
    hud.evolutionReveal=(from,to,before,after)=>{
      clearEvolution();
      if(evolutionCard(from,to).settled==null)hud.prepareEvolutionResult(from,to,before,after);
      resultSlip=preparedResult;preparedResult=null;
      resultSlip.start=run.realTime;
      combatFeed.lane.insertBefore(resultSlip.node,toastLayer);
    };
    function placeEvolutionStamp(feet){
      const {node:card,stamp}=resultSlip;
      const size=Math.min(132,Math.round(window.innerWidth*.33));
      const x=Math.min(window.innerWidth-size-8,Math.max(feet.x+50,window.innerWidth*.80-size/2));
      const bounds=card.getBoundingClientRect();
      // The native HUD measures a newly mounted card on its first draw.
      if(!bounds.height)return;
      const minY=bounds.bottom+8,maxY=window.innerHeight-size-8;
      let y=Math.max(minY,Math.min(maxY,feet.y-36-size/2));
      // Short screens can put the ultimate button level with the hero.
      // Prefer the marked spot above the button whenever the card leaves room.
      const button=hud.touch.ult.getBoundingClientRect();
      if(button.width&&x+size>button.left-6&&x<button.right+6&&y+size>button.top-6&&y<button.bottom+6){
        y=button.top-size-6>=minY?button.top-size-6:Math.min(maxY,button.bottom+6);
      }
      if(stamp.style.width!==size+'px')stamp.style.width=stamp.style.height=size+'px';
      const position='translate('+Math.round(x)+'px, '+Math.round(y)+'px)';
      if(stamp.style.transform!==position)stamp.style.transform=position;
      if(!stamp.parentElement)node.append(stamp);
    }
    function updateEvolution(feet){
      const elapsed=run.realTime-resultSlip.start;
      if(elapsed>=2.4){clearEvolution();return;}
      placeEvolutionStamp(feet);
      if(resultSlip.settled||elapsed===0)return;
      const progress=Math.min(1,elapsed/.2);
      resultSlip.paint(progress);
      resultSlip.settled=progress===1;
    }
    hud.touch.ult.dataset.uiLayer='ultimate';
    // Feedback follows the persistent status, health bars and team instead of sharing their screen coordinates.
    const toastLayer=el('div','zx-toast-layer',[],{'data-ui-layer':'toasts'});
    if(run.survival){
      toastLayer.hidden=true;
      hud.survivalGuideTarget=()=>run.stageCleared && !app.screen && !document.hidden && !window.modalAnimating?.() && !window.castHidesUI?.(run) ? visibleSurvivalGuide(run) : null;
      hud.survivalSpotlight=createSurvivalSpotlight(run,hud.root);
    }else combatFeed.lane.append(portalGuide);
    combatFeed.lane.append(toastLayer,el('div','zx-hint-slot'));toastLayer.append(hud.toastsEl);
    hud.placeToasts=()=>{};
    // Preserve absolute HUD coordinates, but refresh only the visible overlay.
    for(const id of ['markers','notices']){
      const layer=el('div','zx-combat-overlay',[],{'data-ui-layer':id});
      layer.style.cssText='position:absolute;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none';
      hud.hudEl.append(layer);
      if(id==='markers')layer.append(hud.arrow,hud.markTag,...hud.pins);
      else hud.popupRoot=layer;
    }
    const look=hud.look.bind(hud);
    hud.touch.swipeMove=false;hud.touch.centeredStick=false;hud.touch.floatingStick=true;hud.touch.el.classList.add('zx-touch','zx-paper-touch');
    hud.touch.el.setAttribute('aria-label','拖动摇杆或滑动空白处移动，松手停止');
    hud.touch.stick.setAttribute('aria-label','移动摇杆');
    hud.touch.stick.dataset.uiLayer='stick';
    hud.look=s=>{
      look(s);hud.touch.fixed=false;
      minimap.hidden=!!run.survival||s.showMinimap===false;
      node.style.opacity=String(s.hudOpacity??1);node.style.fontSize=(13*(s.hudScale??1))+'px';
    };
    hud.look(profile().settings);
    const controls=el('div','zx-field-controls');
    const prompts=el('div','zx-field-prompts'),release=hud.releaseEl,releaseHome=release.parentElement;
    hud.touch.ult.parentElement.append(controls);controls.append(hud.touch.ult,prompts);prompts.append(hud.touch.act);
    if(run.survival){
      const auto=el('button','tc-btn challenge-auto',[],{type:'button','data-action':'auto-skills','data-paper-surface':'flat'});
      hud.autoSkillButton=auto;
      const face=el('canvas','challenge-auto-face',[],{width:124,height:70,'data-static':'true','aria-hidden':'true'});auto.append(face);
      hud.setAutoSkills=enabled=>{
        run.autoSkills=enabled;
        run.queuedSkill=null;
        controls.classList.toggle('manual-skills',!enabled);
        skillSlots.classList.toggle('compact-auto',enabled);
        auto.setAttribute('aria-pressed',String(enabled));
        auto.setAttribute('aria-label',enabled?'主动技能自动施放已开启':'主动技能自动施放已关闭，普攻自动施放');
        drawAutoSkills(face,enabled);face.dataset.frame=String(enabled);
        auto.classList.toggle('enabled',enabled);
        window.invalidateUI?.();
      };
      hud.touch.button(auto,()=>{
        if(run.state!=='play'||run.player.dead)return;
        hud.setAutoSkills(!run.autoSkills);
      });
      const dock=el('div','challenge-cast-dock',[skillSlots,auto],{'data-ui-layer':'skills'});
      delete skillSlots.dataset.uiLayer;
      controls.append(dock);
      updateSkillSlots(skillSlots,run);
      hud.setAutoSkills(run.autoSkills);
    }
    const actionButton=hud.touch.act;
    actionButton.dataset.paperSurface='scene-action';
    actionButton.setAttribute('role','button');
    const actionPrint=()=>el('img','zx-interact-print',[],{src:'assets/ui-paper/scene-ticket.png',alt:'','aria-hidden':'true','data-paper-tilt':'-3'});
    const actionMark=actionPrint();
    const actionTitle=text=>el('b','zx-act-title',text,{'data-paper-text':'ticket'});
    const touchUpdate=hud.touch.update.bind(hud.touch);let lastInteraction='';
    hud.touch.update=(r,prompt)=>{
      touchUpdate(r,prompt);
      if(hud.touch.shown&&release.parentElement!==prompts){
        release.dataset.paperSurface='scene-action';release.setAttribute('aria-label','放生伙伴');
        release.replaceChildren(actionPrint(),el('span','zx-ticket-label',actionTitle('放生伙伴'),{'data-print-angle':'-3'}));
        prompts.append(release);
      }else if(!hud.touch.shown&&r.state==='play'&&release.parentElement===prompts){
        delete release.dataset.paperSurface;release.replaceChildren(el('kbd','', 'G',{'data-nokbd':'1'}),'放生伙伴');
        releaseHome.append(release);
      }
      if(!hud.touch.shown||!prompt){lastInteraction='';return;}
      const raw=hud.touch.actText,action=sceneAction(r,r.interactables.nearest,raw);
      if(!action)return;
      const {title,detail,unavailable}=action,key=[raw,title,detail,unavailable].join('|');
      if(key===lastInteraction)return;
      lastInteraction=key;
      actionButton.firstChild.replaceChildren(actionMark);
      actionButton.lastChild.classList.add('zx-ticket-label');
      actionButton.lastChild.dataset.printAngle='-3';
      actionButton.lastChild.replaceChildren(actionTitle(title),...(detail?[el('small','zx-act-detail',detail,{'data-paper-text':'ticket'})]:[]));
      actionButton.classList.toggle('zx-act-poor',unavailable);
      actionButton.setAttribute('aria-label',raw.replace(/₽/g,'金币'));
    };
    for(const element of hud.hudEl.querySelectorAll('.hud-tl,.under,.hud-party,.hud-top,.hud-tr,.hud-bl,.hud-br,.lock-hint'))element.dataset.uiHidden='true';
    hud.fitTop=()=>{};
    let mapAt=-Infinity,mapFrame=0;
    hud.drawMinimap=(r,force=false)=>{
      const now=performance.now();if(minimap.hidden||(!force&&now-mapAt<(run.performance?.mapInterval??120)))return;
      const target=r.stageCleared?'portal':hud.mapFacilityKind;
      mapAt=now;drawBattleMinimap(minimap,r,{hanging:true,atlas:regionAtlas(r.terrain),facilityKind:target});minimap.dataset.frame=String(++mapFrame);
    };
    const ultimateRing=el('canvas','zx-ult-progress',[],{width:252,height:252,'data-static':'true'});
    hud.touch.ult.append(ultimateRing);
    hud.touch.ult.setAttribute('role','button');
    let lastSeal='',lastActionLabel='',readyCueAt=null;
    // Reuse the painted face for the full run, without decoding a type badge.
    const heroFace=[4,smallOniSpecies].includes(run.startSpecies)?skillIcon(el,run.startSpecies===smallOniSpecies?'slam':'fire',c.ult,'',84):null;
    const ultimateIcons=new Map();
    const ultimateType=r=>r.ult.def.type;
    const ultimateIcon=r=>{
      const type=ultimateType(r);
      if(!ultimateIcons.has(type)){
        const image=new Image();
        image.alt=api.typeName(type)+'属性';
        image.src=api.moveIcon({type});
        ultimateIcons.set(type,image);
      }
      return ultimateIcons.get(type);
    };
    hud.ultHud=r=>{
      const active=r.ult.active>0,ready=r.ult.ready&&!active&&!r.player.dead;
      for(const [name,on] of [['ready',ready],['active',active],['deny',r.ult.denyT>0]])hud.touch.ult.classList.toggle(name,on);
      const rounded=Math.round(Math.max(0,Math.min(1,r.ult.charge))*1000)/1000;
      const progress=r.ult.ready?rounded:Math.min(.999,rounded);
      const word=glyphWordForSpecies(r.player.speciesId??r.startSpecies);
      const state=active?'active':ready?'ready':'charging',type=ultimateType(r);
      const icon=heroFace?null:ultimateIcon(r);
      const image=heroFace?.dataset.artReady==='true'?heroFace:icon?.complete&&icon.naturalWidth?icon:null;
      const palette=r.ult.readyPalette;
      ultimateRing.readyStill=!!(stillMotion?.matches||r.meta.profile.settings.reduceFlashes);
      const showReadyCue=ready && !(r.survival && r.stageCleared);
      if(!showReadyCue)readyCueAt=null;else readyCueAt??=r.time;
      // Full charge may carry into the next room after its old flash timestamp
      // was cleared. Restart the button reminder without changing the charge.
      const elapsed=r.time-(r.ult.readyFlashAt??readyCueAt??r.time);
      const diamond=showReadyCue&&!ultimateRing.readyStill?readyDiamondFrame(elapsed):0;
      const key=[type,!!image,state,progress,showReadyCue,ultimateRing.readyStill,diamond,palette?.base].join('/');
      if(lastSeal!==key){
        lastSeal=key;
        drawUltimateSeal(ultimateRing,image,progress,state,palette,diamond,showReadyCue);
        ultimateRing.dataset.frame=key;ultimateRing.dataset.progress=String(progress);ultimateRing.dataset.type=type;
      }
      const label=word+'的大招，'+(ready?'可释放':active?'释放中':Math.floor(progress*100)+'%');
      if(lastActionLabel!==label){
        lastActionLabel=label;hud.touch.ult.setAttribute('aria-label',label);
        hud.touch.ult.setAttribute('aria-disabled',String(!ready));
      }
    };
    hud.prepareEntryIcons=async()=>{
      const icons=[...node.querySelectorAll('.zx-loadout-icon'),coin];
      if(!heroFace)icons.push(ultimateIcon(run));
      await Promise.all([...icons.map(prepareHudImage),heroFace?.artReady]);
      refreshPortrait();hud.ultHud(run);
    };
    const updateEgg=petEggMarker(el,node,run);
    const original=hud.hud.bind(hud);
    let last=-Infinity,lastState='',lastSupplies='',lastHealth='',healthFrame=0;
    let previousArrangement='';
    const updateHealth=(point)=>{
      const p=run.player;
      health.hidden=!point.vis||p.dead||!!p.revivalRise;
      if(health.hidden)return;
      // Project after the camera update on every frame, independent of the
      // slower top HUD. Native rendering moves this small cached texture only.
      const position='translate('+Math.round(point.x-(run.survival?34:44))+'px, '+Math.round(point.y+10)+'px)';
      if(health.style.transform!==position)health.style.transform=position;
      const current=Math.max(0,Math.ceil(p.hp)),maximum=Math.max(1,Math.round(p.maxHp));
      const fraction=Math.round(Math.max(0,Math.min(1,p.hp/Math.max(1,p.maxHp)))*1000)/1000;
      const bonus=Math.max(0,Math.round(p.shield+p.overheal)),key=[current,maximum,fraction,bonus].join('/');
      if(key===lastHealth)return;
      (run.survival?drawChallengeHealth:drawBattleHealth)(health,fraction,current,maximum,bonus);
      lastHealth=key;
      health.dataset.progress=String(fraction);health.dataset.frame=String(++healthFrame);
      health.setAttribute('aria-valuenow',current);health.setAttribute('aria-valuemax',maximum);
      health.setAttribute('aria-label','生命 '+current+' / '+maximum+(bonus?'，护盾与额外生命 '+bonus:''));
    };
    // Keep the combo in the upper-right area, clear of the player and release button.
    // On short screens use the button's left side if the pause button limits headroom.
    function placeCombo(){
      let top='',right='';
      if(run.streak>=20 && run.streakT>0){
        const area=hud.hudEl.getBoundingClientRect(),ult=hud.touch.ult.getBoundingClientRect();
        if(area.height && ult.height){
          const gap=16,comboHeight=108;
          const pauseBottom=pauseButton.getBoundingClientRect().bottom;
          const above=Math.min(Math.max(area.height*.24-46,pauseBottom-area.top+gap),ult.top-area.top-gap-comboHeight);
          if(area.top+above>=pauseBottom+gap){
            top=Math.round(above)+'px';
          }else{
            top=Math.round(Math.max(0,Math.min(area.height-comboHeight,ult.top-area.top)))+'px';
            right=Math.ceil(area.right-ult.left+gap)+'px';
          }
        }
      }
      if((combo.style.top||'')===top && (combo.style.right||'')===right)return;
      combo.style.top=top;combo.style.right=right;
      combo.dataset.placement=top+'/'+right;
    }
    let manualSkillHint, hintLastTick=null, hintSeconds=0;
    function updateManualSkillHint(){
      if(!run.tutorial || run.stage!==2 || run.stageCleared || !run.autoSkills ||
          (!run.scanId && run.meta.profile.settings.tips===false) || (!manualSkillHint && run.hints.seen.has('M'))){
        manualSkillHint?.remove();manualSkillHint=null;hintLastTick=null;
        return;
      }
      // Count only time with readable controls in the room reached through the first gate.
      if(run.changingZone || run.state!=='play' || run.player.dead || !hud.touch.shown ||
          app.screen || hud.hasModal() || window.modalAnimating?.() || document.hidden || window.castHidesUI?.(run)){
        if(manualSkillHint?.isConnected)manualSkillHint.remove();
        hintLastTick=null;
        return;
      }
      if(hintLastTick!==null)hintSeconds+=run.realTime-hintLastTick;
      hintLastTick=run.realTime;
      if(hintSeconds<2)return;
      if(hintSeconds>=6){
        manualSkillHint?.remove();manualSkillHint=null;
        return;
      }
      if(!manualSkillHint){
        run.hints.learn('M');
        manualSkillHint=el('span','challenge-auto-hint','关闭「自动」可手动释放技能',{role:'status'});
      }
      if(!manualSkillHint.isConnected)hud.autoSkillButton.parentElement.append(manualSkillHint);
    }
    hud.hud=function(...args){
      showRoomSignal();
      placeCombo();
      hud.streakHud(run.streak,run.streakT,run.realTime);
      hud.updateEffectivePopups(run);
      const pos=run.player.pos,feet=hud.project(run,pos.x,pos.y-.15,pos.z);
      if(resultSlip)updateEvolution(feet);
      updateHealth(feet);
      updateEgg();
      const guiding=run.stageCleared&&!run.survival?.boss&&!run.survival?.victoryPending&&!run.endless&&!run.tower&&run.state==='play'&&!app.screen&&!hud.hasModal();
      if(hud.survivalSpotlight)hud.survivalSpotlight.sync(hud.survivalGuideTarget());
      else{
        const message=guiding?portalMessage(run):'';
        if(portalGuide.hidden===!!message)portalGuide.hidden=!message;
        updateText(portalGuide.firstChild,message);
      }
      if(run.survival)combatFeed.lane.classList.toggle('choosing-route',guiding&&!hud.survivalSpotlight?.target);
      if(guiding)run.hints.el?.remove();
      const now=performance.now();
      updatePeers?.();
      if(expandedMap){
        if(!expandedMap.canvas.isConnected)expandedMap=null;
        else if(run.coop&&now-expandedMap.at>=(run.performance?.mapInterval??120)){
          expandedMap.paint();
          expandedMap.at=now;window.invalidateUI?.();
        }
      }
      xpRing.update(run.player,now,run.state==='play');
      refreshPortrait();
      const door=guiding && run.tutorial && run.stage===1 && run.survival?.rewarded && !run.survival.selected &&
        !hud.survivalSpotlight.target && !run.changingZone && !run.player.dead ? openNextGate(run) : null;
      let timeLabel=run.survival?(run.survival.boss?(run.stageCleared?'':'击败首领'):run.survival.victoryPending?'':run.stageCleared?'下一关':run.survival.bossMonster?'击败守护者':zoneClockLabel(run)):
        run.endless||run.tower?time(run.time):zoneClockLabel(run);
      let bearing=null;
      if(door){
        // If the player was already on the trigger during the lesson, guide them back onto the ramp first.
        const z=door.waitForExit?door.z+door.r+2:door.z;
        const point=hud.project(run,door.x,pos.y-.15,z);
        bearing=Math.round(Math.atan2(point.y-feet.y,point.x-feet.x)*16/Math.PI);
        timeLabel=door.waitForExit?'先退回门前':'走进传送门';
      }
      const hideClock=!timeLabel;
      if(clockDock.hidden!==hideClock)clockDock.hidden=hideClock;
      updateText(clock,timeLabel);
      const remaining=zoneClockSeconds(run);
      const urgent=!run.bossSpawned&&!run.tower&&!run.endless&&remaining>0&&remaining<=10;
      const phase=urgent&&run.state==='play'&&!stillMotion?.matches&&!run.meta.profile.settings.reduceFlashes?Math.floor((run.stageTime%1)*12):0;
      const timeKey=timeLabel+'/'+urgent+'/'+phase+(bearing===null?'':'/'+bearing);
      if(!clockDock.hidden&&timePrint.dataset.frame!==timeKey){
        drawHudClock(timePrint,timeLabel,urgent,phase,!!run.survival,bearing===null?null:bearing*Math.PI/16);
        clockDock.setAttribute('aria-label',timeLabel);timePrint.dataset.frame=timeKey;
      }
      const skipRefresh=lastState===run.state&&(now-last<(run.performance?.hudInterval??80)||run.state==='paused'||run.state==='modal'||run.state==='over');
      if(!skipRefresh){
        last=now;lastState=run.state;
        original(...args);
      }
      updateManualSkillHint();
      if(skipRefresh){
        hud.updateWorldLabelPositions(run);
        if(run.state==='play'&&(run.ult.ready||hud.touch.ult.classList.contains('ready')))hud.ultHud(run);
        return;
      }
      combatFeed.syncEvent();
      combatFeed.placeTeam(hud.coopHud);
      combatFeed.placeMarkers();
      const p=run.player;
      const stage=run.survival?roomNumber(run):roomName(run),region=run.sanctuary?'圣地':run.stage+(run.mode===SINGLE_STAGE?'/1区':'/'+FOREST_COMBAT_ZONES+'区');
      const room=run.survival;
      let detail=region+' · '+difficultyName(run)+'难度';
      if(room){
        if(room.bossMonster)detail=(room.boss?'首领':'守护者')+' · '+room.bossMonster.name;
        else{
          const arrivals=room.encounters.filter(event=>event.guard && !run.stageCleared);
          detail=arrivals.length?arrivals.map(event=>(event.defeated?'已击败':'限时击败')+event.name).join(' · '):
            (room.monsters.length===1?room.monsters[0].name:room.monsters.length+' 种怪物')+' · 上限 '+room.limit;
        }
      }
      if(stageKey!==stage+detail){
        stageKey=stage+detail;drawStageCaption(stageCaption,stage,room?roomName(run):detail,!!room);stageCaption.setAttribute('aria-label',stage+' · '+detail);
      }
      updateSkillSlots(skillSlots,run);
      const supplyKey=JSON.stringify([...p.vitamins].map(([id,v])=>[id,v.level,v.rarity]));
      if(lastSupplies!==supplyKey){
        lastSupplies=supplyKey;vitamins.replaceChildren(...supplyIcons(run));
        vitamins.hidden=!vitamins.children.length;
      }
      const compact=window.innerWidth<=350;
      const arrangement=[vitamins.children.length,skillSlots.children.length,compact].join('/');
      if(arrangement!==previousArrangement){
        const width=n=>Math.max(0,n*((run.survival?21:compact?22:24)+2)-2)+'px';
        vitamins.style.width=width(vitamins.children.length);
        if(!run.survival)skillSlots.style.width=width(skillSlots.children.length);
        inventory.dataset.arrangement=arrangement;previousArrangement=arrangement;
      }
      const tutorialWait=tutorialOniSkillWait(run);
      for(const slot of skillSlots.children){
        const move=slot.equippedMove,canvas=slot.querySelector('.zx-skill-cooldown');
        if(!move||!canvas)continue;
        const m=move.def.arch==='random'&&move.sub?move.sub:move;
        const active=m.active>0||m.charging||(m.def.arch==='barrage'&&m.burst.length>0);
        const ownWait=m.waitingForTarget?0:Math.max(0,m.timer);
        const sharedWait=oniSkills.includes(m.def.id)?tutorialWait:0;
        const remaining=Math.max(ownWait,sharedWait),ready=remaining===0;
        const total=sharedWait>ownWait?tutorialOniRecoverySeconds:m.cooldownTotal;
        const progress=ready?1:Math.round(Math.max(0,1-remaining/Math.max(.001,total||remaining))*1000)/1000;
        const basic=run.survival&&slot.dataset.skillSlot==='0';
        const phase=basic&&!stillMotion?.matches?Math.floor((run.time%1.8)/1.8*36):0;
        const queued=run.queuedSkill===move;
        const key=[progress,ready,active,phase,queued].join('/');
        if(canvas.dataset.frame!==key){
          drawBattleCooldown(canvas,progress,{ready,active,queued});
          if(basic)drawBasicOrbit(canvas,phase/36);
          canvas.dataset.frame=key;canvas.dataset.progress=String(progress);
        }
      }
    };
  }
  async function loading(total,loaded,onProgress) {
    // Entry owns its loading screen until the first scene frame is ready.
    // A portal keeps the previous battle frame visible while the glyphs load.
    const view=onProgress||app.run?.changingZone?null:loadingScreen('stage-loading');
    const began=performance.now();
    try {
      for(;;){
        const n=loaded(),ratio=total?Math.min(1,n/total):1;
        const state={phase:'准备角色',detail:'文字就绪 '+n+' / '+total,progress:onProgress ? .8+.14*ratio:ratio};
        if(onProgress)onProgress(state);else view?.update(state);
        if(n>=total)return;
        if(performance.now()-began>30000)throw Error('角色准备超时（'+n+'/'+total+'），请重试进入');
        await new Promise(resolve=>setTimeout(resolve,80));
      }
    }finally{
      if(view&&app.screen===view.node)app.setScreen(null);
      if(view)scene.releaseDetached();
    }
  }
  function slots(run,machine,resume,result=null,mustResume=false) {
    const symbols={seven:'极',pikachu:'攻',berry:'生',meowth:'财',voltorb:'震',gengar:'厄',magikarp:'空'};
    const prizes={seven:'获得三个道具，包含高品质奖励。',pikachu:'获得稀有或更高品质的道具。',berry:'恢复 25% 生命，并获得道具。',meowth:'获得本次投入 2.5 倍的金币。',voltorb:'触发伏击，准备迎战。',gengar:'本局敌人数量与难度提升。',none:'这次未中奖，可以继续挑战。'};
    const spin=()=>{const next=machine.spin();if(!next)return;const exit=machine.pay(next);slots(run,machine,resume,next,exit);};
    const reelWords=result?.reels||['pikachu','meowth','berry'];
    const machineFace=el('section','zx zx-arcade',[
      el('header','zx-arcade-header',[el('h2','','老虎机'),el('span','',[hudPaperIcon('coin',19),el('b','',compactCounter(run.gold))])]),
      el('div','zx-arcade-window',reelWords.map(key=>el('div','zx-arcade-reel',[
        el('i','zx-arcade-notch'),el('b','',symbols[key]),el('i','zx-arcade-notch'),
      ]))),
      el('div','zx-arcade-tray',[
        el('b','',result?(result.prize==='none'?'字运未至':'好运入字'):'字运当头'),
        text(result?prizes[result.prize]:'本次投入 '+machine.cost()+' 金币','zx-arcade-caption'),
      ]),
      el('footer','zx-arcade-controls',[
        button('返回',resume,'',{'data-action':'slot-back'}),
        mustResume?button('继续旅程',resume,'primary'):button((result?'继续 · ':'')+'投入 '+machine.cost()+' 金币',spin,'primary',{disabled:run.gold<machine.cost(),'data-action':'slot-spin'}),
      ]),
    ],{role:'dialog','aria-label':'老虎机','data-paper-surface':'arcade'});
    const wrap=run.ui.modal(machineFace);wrap.className='zx zx-modal-wrap zx-arcade-overlay';

  }
  return ui;
}
