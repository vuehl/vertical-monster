export const chapterClearEmblem={title:'章节通关',src:'assets/ui-paper/chapter-victory.webp'};
export const tutorialRewardEmblem={title:'新手奖励',src:'assets/ui-paper/tutorial-rewards.webp'};

export function resultHeading(el,title,won,src=won?chapterClearEmblem.src:'assets/ui-paper/challenge-defeat.webp'){
  return el('img','exp-result-stamp'+(won?'':' exp-loss-stamp'),[],{src,alt:title,role:'heading','aria-label':title});
}
