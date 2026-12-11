import {battleSheetStyle} from './battle-sheet-style.js';
import {firstBatchStyle} from './first-batch-style.js';
import {paperPaletteStyle} from './paper-shapes.js';
import {paperSystemStyle} from './paper-system-style.js';
import {choicePresentationStyle,choiceFrameStyle} from './choice-presentation-style.js';
import {collectionStyle} from './collection-style.js';
import {battleReviewStyle} from './battle-review-style.js';
// Shared by the browser and the native Canvas stylesheet compiler.
export const zixingStyle = `
.zx{--ink:#29263c;--muted:#65716d;--paper:#f8f5ea;--purple:#8050d6;--line:#d9ded2;color:var(--ink);font-size:14px;font-weight:500;line-height:1.5;text-shadow:none;letter-spacing:0}
.screen.zx{position:absolute;inset:0;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;background:var(--paper);padding:0;overflow:hidden;backdrop-filter:none;pointer-events:auto}
html.touch .screen.zx{padding:0;overflow-y:hidden}
.screen.zx-home,html.touch .screen.zx-home{overflow:hidden;overflow-y:hidden}
.zx-home-scroll{display:flex;flex-direction:column;flex:1;min-height:0;overflow-y:auto}
.zx canvas{position:static;inset:auto;pointer-events:none}
html.zixing canvas.zx-glyph-icon{position:static;inset:auto;pointer-events:none;object-fit:contain;image-rendering:auto}
html.zixing .bn-pt canvas,html.zixing .cap-pt canvas,html.zixing .evo-portrait canvas,html.zixing .ally-pt canvas,html.zixing .bb-pt canvas{width:100%;height:100%}
html.zixing .mapbadge canvas{width:82%;height:82%}
html.zixing .tt-head canvas.zx-glyph-icon{width:32px;height:32px;flex:none}
.zx *{box-sizing:border-box;text-shadow:none;letter-spacing:0}
.zx button,.zx input{font-family:inherit;cursor:pointer;touch-action:manipulation}
.zx button{color:inherit;text-transform:none}
.zx button:disabled{cursor:default;opacity:.55}
.zx h1,.zx h2,.zx h3,.zx p{margin:0;transform:none}
.zx h1{font-size:24px;line-height:1.4}.zx h2{font-size:22px;line-height:1.4}.zx h3{font-size:17px;line-height:1.5}
.zx small{font-size:12px;line-height:1.5}.zx b,.zx strong{font-weight:700}
.zx-header{flex:none;padding:15px 24px 13px;background:repeating-linear-gradient(135deg,#829f94 0px,#829f94 9px,#91ac9e 9px,#91ac9e 18px);color:#fff;border-bottom:4px solid #b5ccbb}
.zx-header.blue{background:repeating-linear-gradient(135deg,#5e9cb6 0px,#5e9cb6 9px,#76afc3 9px,#76afc3 18px)}
.zx-header.purple{background:repeating-linear-gradient(135deg,#8797b1 0px,#8797b1 9px,#9dacc0 9px,#9dacc0 18px)}
.zx-header small{display:block;margin-top:2px;color:#fff}
.zx-body{display:flex;flex-direction:column;flex:1;min-height:0;overflow-y:auto;padding:14px 24px;gap:12px}
.zx-body>*{flex-shrink:0}
.zx-coop-art{display:flex;align-items:center;justify-content:center;flex:1;min-height:0}
.zx-coop-art>.zx-coop-map{width:100%;height:100%;max-width:440px;max-height:440px;object-fit:contain}
.zx-request-page>.zx-body{align-items:center;justify-content:center}
.zx-request-status{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;color:#526d64}
.zx-request-status>b{font-size:15px}
.zx-request-art{display:block;flex:none;width:120px;height:76px}
.zx-request-status.compact{flex-direction:row;gap:8px}
.zx-request-status.compact>.zx-request-art{width:48px;height:31px}
.screen.zx-loading-screen{z-index:140}
.zx-loading-screen>.zx-body{justify-content:center;align-items:center;overflow:hidden;padding:24px}
.zx-loading-content{display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;max-width:360px;text-align:center}
.zx-loading-content>.zx-loading-title{font-size:24px;line-height:1.4;font-weight:700;color:var(--ink)}
.zx-loading-progress{position:relative;flex:none;width:200px;height:200px;margin-top:12px}
.zx-loading-progress>.zx-loading-ring{display:block;width:200px;height:200px}
.zx-loading-progress>.zx-loading-percent{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:48px;line-height:1;color:var(--ink)}
.zx-footer{display:flex;flex-direction:column;flex:none;padding:10px 24px 20px;gap:10px;background:var(--paper)}
.zx-button{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;min-height:48px;padding:10px 16px;background:#fff;border:1px solid #cdc6da;border-radius:25px;font-size:16px;font-weight:700;box-shadow:0 3px 0 #d6d0e2}
.zx-button.primary{background:repeating-linear-gradient(135deg,#ffda54 0px,#ffda54 9px,#ffe26d 9px,#ffe26d 18px);border:1px solid #e9bc43;box-shadow:0 3px 0 #c99e33;color:#332b20}
.zx-button.purple{background:repeating-linear-gradient(135deg,#8c5be2 0px,#8c5be2 9px,#996bea 9px,#996bea 18px);border:1px solid #7640ca;color:#fff;box-shadow:0 3px 0 #6036a8}
.zx-button.danger{background:linear-gradient(180deg,#f2757d 0%,#df5263 100%);border:1px solid #cf4a5c;color:#fff;box-shadow:0 3px 0 #b43c50}
.zx-card{display:flex;flex-direction:column;justify-content:center;gap:8px;padding:14px;background:#fff;border:1px solid #c6cfc3;border-radius:17px;box-shadow:0 3px 0 #c6cfc3;text-align:center}
.zx-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}.zx-row>*{min-width:0}
.zx-col{display:flex;flex-direction:column;justify-content:center;gap:4px;flex:1;min-width:0}
.zx-center{text-align:center;align-items:center}.zx-note{color:var(--muted);font-size:12px;line-height:1.6}.zx-line{height:1px;background:var(--line);flex:none;margin:4px 0}
.zx-link{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:42px;padding:10px 12px;border:1px solid #d7e1ee;border-radius:12px;background:#fff;color:#32638c!important;font-size:13px;text-align:left}
.zx-plain{display:flex;align-items:center;justify-content:center;min-height:36px;padding:4px 8px;border:0;background:transparent;font-size:13px}
.zx-button.zx-plain{width:auto;border:0;box-shadow:none;border-radius:0;background:transparent;font-weight:500}
.zx-button>.zx-row{width:100%}
.zx-row>.zx-button{flex:1;min-width:0;width:auto}
.zx-row>.zx-plain,.zx-row>.zx-gear{flex:none}
.zx-row>.zx-gear{width:42px}
.zx-tabs{display:flex;flex:none;gap:4px;padding:4px;border-radius:24px;background:#e7e2f0}
.zx-tab{flex:1;min-width:0;min-height:38px;padding:6px 4px;border:0;border-radius:21px;background:transparent;font-size:14px;white-space:nowrap}
.zx-tab.on{background:#fff;color:#643799;box-shadow:0 2px 0 #d5cde3;font-weight:700}
.zx-tabs.main .zx-tab.on{background:repeating-linear-gradient(135deg,#4c96e7 0px,#4c96e7 7px,#64a5ee 7px,#64a5ee 14px);color:white}
.zx-tabs.research .zx-tab.on{background:repeating-linear-gradient(135deg,#8693aa 0px,#8693aa 7px,#9aa8bd 7px,#9aa8bd 14px);color:white}
.zx-subtabs{display:flex;flex:none;gap:6px}.zx-subtab{flex:1;min-height:40px;padding:6px 3px;border:1px solid #d2d7c9;border-radius:10px;background:#fff;font-size:12px;white-space:nowrap}.zx-subtab.on{background:#f0e8fc;border:2px solid #9775bd;color:#603298}
.zx-glyph{display:flex;align-items:center;justify-content:center;flex:none;width:44px;height:48px;font-size:36px;font-weight:700;line-height:1.1;color:#7951a6;background:#f4f0fa;border-radius:12px}
.zx-glyph.fire{color:#bb303d;background:#fff0f1}.zx-glyph.water{color:#2769b6;background:#edf6ff}.zx-glyph.wood{color:#228144;background:#eaf8ed}
.zx-glyph.large{width:128px;height:128px;font-size:92px;border-radius:70px;background:#ffffff66;border:1px solid #d2d7c9}
.zx-hero{display:flex;flex-direction:column;align-items:center;gap:10px;padding:0 0 6px;text-align:center}
.zx-choices{display:flex;gap:10px}.zx-choice{display:flex;flex-direction:column;align-items:center;justify-content:center;flex:1;min-width:0;gap:2px;min-height:96px;padding:7px;border:1px solid #dcd6e5;border-radius:18px;background:#fff;box-shadow:0 3px 0 #c9d1c2;font-size:14px}
.zx-choice.on{background:#fff1f2;border:2px solid #b94b5a}.zx-choice.water.on{background:#edf6ff;border-color:#4d84b9}.zx-choice.wood.on{background:#e6f6ea;border-color:#4b9e65}
.zx-glyph.wind{color:#387f87;background:#e7f6f0}.zx-glyph.ink{color:#77629e;background:#f1ecf8}
.zx-choice.wind.on{background:#e7f6f0;border-color:#4a9997}.zx-choice.ink.on{background:#f1ecf8;border-color:#8d79ae}
.zx-branch-choice{flex-direction:column;align-items:stretch;gap:8px;text-align:left}.zx-branch-choice>.zx-row{justify-content:flex-start}.zx-branch-choice .zx-col{align-items:flex-start}
.zx-hud-element[data-element="flying"]{background:#5a9e9a}.zx-hud-element[data-element="normal"]{background:#8d79ae}
.zx-choice .zx-glyph{height:38px;width:44px;font-size:34px}
.zx-home-top{position:relative;z-index:2;min-height:68px;padding:12px 24px;flex:none;background:var(--paper)}.zx-home-top>.zx-row{min-height:44px;justify-content:flex-end}
.zx-gear{height:44px;width:44px;border:1px solid #e5dfed;border-radius:24px;background:#fff;font-size:22px}
.zx-button.zx-gear{min-height:44px;padding:0;box-shadow:0 3px 0 #d9d2e8}.zx-home-top .zx-gear{width:44px}
.zx-home-art{position:relative;flex:none;height:calc(100vw * .76923);width:100%;margin-top:0}.zx-forest{width:100%;height:150px;flex:none;border-radius:14px}
.zx-home-art canvas{width:100%;height:100%}.zx-home-body{flex:none;overflow:visible;overflow-y:visible;padding-top:12px;padding-bottom:24px;gap:12px}
.zx-home-copy{display:flex;flex-direction:column;gap:5px;text-align:center;align-items:center;margin-top:0}.zx-home-copy h2{font-size:24px}.zx-home-copy p{font-size:15px;font-weight:700;color:#615477}
.zx-home-types{display:flex;justify-content:center;gap:12px;margin-top:4px}.zx-home-types .zx-row{flex:1;min-width:0;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;font-size:14px;font-weight:700;color:#615477}.zx-home-types .zx-row>span{white-space:nowrap}.zx-home-types .zx-glyph{width:28px;height:30px;font-size:26px;border-radius:8px}
.zx-home-start{min-height:52px}.zx-home-start>span:last-child{font-size:20px}
.zx-home .zx-home-lab{justify-content:space-between;min-height:66px;padding:10px 14px;border:0;border-radius:19px;background:linear-gradient(90deg,#b5c8c4 0%,#7f9b9c 100%);box-shadow:0 4px 0 #5f777b}
.zx-home-lab .zx-col{text-align:left;gap:2px}.zx-home-lab b{font-size:18px}.zx-home-lab small{font-size:14px}.zx-home-lab .zx-glyph{width:24px;height:34px;font-size:26px;background:transparent;color:#fff;border-radius:0}
.zx-home-foot{display:flex;align-items:center;justify-content:space-between;margin-top:8px;padding:2px 0}.zx-home-foot .zx-button.zx-plain{padding:0;gap:8px;font-size:14px;font-weight:700;color:#615477}.zx-home-foot>small{font-size:14px;font-weight:700;color:#615477}
.zx-lock{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #e4dfec;color:#676373}.zx-lock .zx-thumb{width:76px;height:48px;border-radius:10px;background:#e4e0d4;color:#a7a189;font-size:24px}
.zx-icon{display:block;flex:none;pointer-events:none}
.zx-map .zx-body{gap:8px;padding-top:12px;padding-bottom:12px}
.zx-map-card{padding:0;gap:0;overflow:hidden}.zx-map-card .zx-forest{height:130px;border-radius:16px 16px 0 0;object-fit:cover}
.zx-map-caption{position:relative;min-height:54px;padding:6px 44px}.zx-map-caption .zx-col{gap:0}.zx-map-caption h2{font-size:20px}
.zx .zx-map-caption>.zx-icon{position:absolute;right:12px;top:50%;transform:translateY(-50%)}
.zx-map-summary{text-align:center;line-height:1.5}.zx-lock-list{display:flex;flex-direction:column;gap:0}
.zx-lock-list .zx-lock{min-height:66px;padding:5px 0;gap:10px}.zx-lock .zx-col{text-align:center;gap:0}.zx-lock .zx-col>small{font-size:11px;line-height:1.45}
.zx-map-thumb{width:76px;height:50px;flex:none;border-radius:10px;object-fit:cover}
.zx-difficulty .zx-col{text-align:center}
.zx-lab-row .zx-col{text-align:center}.zx-lab-row .zx-row{justify-content:center;gap:8px}.zx-lab-row .zx-pips{justify-content:center}
.zx-difficulty{display:flex;gap:12px;align-items:center;text-align:left;min-height:100px;padding:14px;border:1px solid #e4deeb;border-radius:17px;background:#fff;box-shadow:0 3px 0 #c6cfc3}.zx-difficulty.on{border:2px solid #6b99c1;background:#eef7ff}.zx-difficulty:disabled{opacity:.8}.zx-difficulty .zx-glyph{background:transparent}
.zx-wallet{display:flex;flex-direction:column;gap:2px;padding:13px 16px;background:repeating-linear-gradient(135deg,#7b8f9f 0px,#7b8f9f 9px,#8da1af 9px,#8da1af 18px);border:1px solid #7850bc;border-radius:17px;color:#fff;box-shadow:0 3px 0 #68409c}.zx-wallet strong{font-size:30px;line-height:1.2}.zx-wallet button{color:white}
.zx-lab-row{display:flex;align-items:center;gap:9px;min-height:66px;padding:8px 0;border-bottom:1px solid #eeeaf3}.zx-lab-row:last-child{border-bottom:0}.zx-lab-row .zx-glyph{width:38px;height:42px;font-size:29px}
.zx-buy{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:54px;height:54px;min-height:54px;flex:none;padding:4px;border-radius:28px;border:1px solid #4fae73;background:#62c486;color:#29263c!important;font-size:16px;font-weight:700;line-height:1.2;text-align:center;box-shadow:none}.zx-buy.poor{background:#b9b1c9;border-color:#aaa0bd}.zx-buy>b,.zx-buy>small{flex:none;width:100%;text-align:center;line-height:1.2}.zx-buy small{font-size:11px;font-weight:500}
.zx-pips{display:flex;gap:3px;margin-top:3px}.zx-pips i{width:8px;height:3px;background:#e6e1ec;border-radius:2px}.zx-pips i.on{background:#a780d5}
.zx-modal-wrap{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px 20px;background:#28233980;z-index:100;pointer-events:auto}
.zx-modal-wrap.zx-confirm-end{padding-bottom:100px}
@media(max-height:600px){.zx-modal-wrap.zx-confirm-end{padding-bottom:64px}}
.zx-modal{display:flex;flex-direction:column;gap:14px;width:100%;max-width:420px;max-height:100%;overflow-y:auto;padding:26px 22px;border:1px solid #eeeaf4;border-radius:22px;background:#fff;box-shadow:0 6px 0 #342a4522}
.zx-modal>*{flex-shrink:0}.zx-modal .zx-button{flex:none}.zx-modal h2{text-align:center}.zx-modal .zx-footer{padding:0;background:#fff}
.zx-modal>h2,.zx-modal>small:first-child{align-self:center;text-align:center}.zx-modal>.zx-center{display:flex;flex-direction:column;align-items:center}
.zx-modal>small,.zx-modal>p,.zx-modal>b{text-align:center}
.zx-modal.zx-item-dialog{max-width:360px;padding:20px;gap:16px;overflow:hidden}
.zx-item-dialog>h2{flex:none;font-size:21px;line-height:1.4}
.zx-item-dialog>.zx-item-body{display:flex;flex-direction:column;flex-shrink:1;min-height:0;gap:12px;overflow-y:auto}
.zx-item-body>*{flex-shrink:0}
.zx-item-card{display:flex;flex-direction:column;gap:16px;min-width:0}
.zx-item-hero{position:relative;display:flex;align-items:center;justify-content:center;flex:none;min-height:132px;background:#ecf1e2;border:1px solid #cedbc2;border-radius:13px}
.zx-item-rarity{position:absolute;left:10px;top:10px;display:flex;align-items:center;justify-content:center;padding:3px 10px;border-radius:7px;background:#365548;color:#fff;font-size:15px;font-weight:700;line-height:20px;white-space:nowrap}
.zx-item-image{width:64px;height:64px;object-fit:contain;image-rendering:auto}
.zx-item-copy{display:flex;flex-direction:column;gap:7px;min-width:0;text-align:left}
.zx-item-copy h3{font-size:20px;line-height:1.4;color:#303e35}
.zx-item-effect{font-size:14px;line-height:1.5;color:#53684f;font-weight:700}
.zx-item-description,.zx-item-note{font-size:12px;line-height:1.6;color:#6d7567}
.zx-item-note{padding:9px 11px;background:#f0f1e8;border-radius:9px;text-align:left}
.zx-item-actions{display:flex;flex:none;align-items:stretch;gap:10px;padding-top:12px}
.zx-item-actions>.zx-button{flex:1;min-width:0;width:auto;min-height:46px;padding:10px 6px;font-size:15px}
.zx-item-actions>.zx-item-sell{background:#edf1e6;border-color:#b9c7b0;color:#52634d;box-shadow:none}
.zx-item-option{flex-direction:row;align-items:center;gap:12px;width:100%;min-height:116px;padding:12px;border:1px solid #c2ceb7;border-radius:12px;background:#fffdf5;text-align:left}
.zx-item-option .zx-item-hero{width:66px;min-height:88px;border:0;background:#edf2e4}
.zx-item-option .zx-item-rarity{left:5px;top:5px;padding:2px 6px;font-size:13px;line-height:18px}
.zx-item-option .zx-item-image{width:42px;height:42px;margin-top:18px}
.zx-item-option .zx-item-copy{flex:1;gap:5px}.zx-item-option h3{font-size:16px}.zx-item-option .zx-item-effect{font-size:12px}
@media(max-width:350px){.zx-modal.zx-item-dialog{padding:16px;gap:12px}.zx-item-dialog>h2{font-size:19px}.zx-item-hero{min-height:108px}.zx-item-image{width:52px;height:52px}.zx-item-actions{gap:8px}.zx-item-actions>.zx-button{font-size:13px}}
.zx-upgrade{gap:12px;padding-top:26px;padding-bottom:24px}
.zx-button.zx-upgrade-stats{align-self:flex-end;justify-content:flex-end;width:auto;min-height:32px;padding:0;gap:6px;margin-top:-4px;background:transparent;border:0;border-radius:0;box-shadow:none;color:#65577b;font-size:14px}
.zx-upgrade .zx-offer{min-height:104px;padding:14px;border:1px solid #c6cfc3;border-radius:14px;background:#fff;box-shadow:none;text-align:left;color:var(--ink)}
.zx-offer .zx-row{gap:12px}.zx-offer .zx-col{text-align:left;gap:4px;align-items:stretch}.zx-offer b{font-size:16px;line-height:1.4}.zx-offer small{font-size:13px;line-height:1.5;font-weight:500}.zx-offer .zx-glyph{width:44px;height:50px;font-size:39px;border-radius:10px}
.zx-offer .zx-loadout-icon{width:44px;height:50px;flex:none;object-fit:contain}
.zx-button.zx-reroll{min-height:40px;padding:7px 10px;gap:8px;border:1px solid #e0d8ef;border-radius:9px;background:#fff;box-shadow:none;color:#65577b;font-size:14px}
.zx-pause{gap:16px;padding:24px 20px}.zx-pause>small:first-child{font-size:14px;font-weight:700}.zx-pause>h2{font-size:24px;margin-bottom:8px}
.zx-pause-profile{gap:10px;min-height:44px}.zx-pause-profile .zx-glyph{width:30px;height:34px;font-size:28px;border-radius:8px}.zx-pause-profile .zx-col{gap:3px;text-align:left}.zx-pause-profile small{font-size:14px;font-weight:700}
.zx-build-tags{display:flex;flex-wrap:wrap;align-items:flex-start;gap:0;margin-bottom:-8px;min-width:0}
.zx-build-tag{max-width:100%;margin:0 8px 8px 0;padding:5px 8px;background:#f3eff9;color:#62567e;border-radius:5px;font-size:13px;font-weight:700;line-height:1.5}
.zx-pause-stats{display:flex;align-items:stretch;gap:0;padding:20px 0 16px;border-top:1px solid #ece6f3}.zx-pause-stats .zx-col{align-items:center;text-align:center;gap:4px}.zx-pause-stats b{font-size:22px;font-weight:500;line-height:1.2}.zx-pause-stats small{font-size:14px;font-weight:700}
.zx-pause .zx-pause-attributes{min-height:46px;padding:10px 12px;border:2px solid #d9e6ff;border-radius:14px;box-shadow:none;gap:8px}
.zx-pause-attribute-title{display:flex;align-items:center;gap:5px;font-size:14px;font-weight:700;color:#2e6ddb;flex:none}.zx-pause-attribute-note{font-size:13px;color:#65577b;text-align:right}
.zx-pause-actions{gap:10px}.zx-pause .zx-pause-actions>.zx-button{flex:1;min-width:0;min-height:46px;padding:10px 6px;gap:8px;border:1px solid #e2dcef;border-radius:10px;background:#fff;box-shadow:none;color:#61577b;font-size:14px}
.zx-summary-grid{display:flex;align-items:stretch;gap:6px}.zx-summary-grid .zx-col{align-items:center;text-align:center;padding:12px 2px;border-right:1px solid #c6cfc3}.zx-summary-grid b{font-size:22px;font-weight:500}
.zx-stat-grid{display:flex;flex-direction:column;gap:8px}.zx-stat-grid .zx-row{align-items:stretch;gap:8px}.zx-stat-grid .zx-card{flex:1;min-width:0;gap:0;padding:10px}.zx-stat-grid strong{font-size:25px;color:#227647;line-height:1.25}.zx-stat-grid small{font-size:11px}
.zx-stat-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 0;min-height:44px;border-bottom:1px solid #ece7f1}.zx-stat-row:last-child{border:0}
.zx-setting{display:flex;flex-direction:column;gap:9px;padding:10px 0;border-bottom:1px solid #ebe6f0}.zx-setting:last-child{border:0}.zx-setting>small{color:#696074}.zx-range{width:100%;height:24px;accent-color:#8d5ed4}.zx-switch{display:flex;align-items:center;justify-content:flex-start;flex:none;width:44px;height:26px;padding:3px;background:#cec7dc;border:0;border-radius:16px}.zx-switch i{width:20px;height:20px;border-radius:12px;background:#fff}.zx-switch.on{justify-content:flex-end;background:#53bd7a}
.zx-setting{text-align:left}.zx-stat-row{text-align:left}
.zx-options{display:flex;gap:0;background:#e9e3f0;border-radius:18px;padding:3px}.zx-option{padding:5px 8px;min-width:30px;min-height:31px;border:0;border-radius:16px;background:transparent;font-size:12px}.zx-option.on{background:#fff;color:#66349d;font-weight:700}
.zx-banner{padding:12px;border:1px solid #e9dba9;border-radius:14px;background:#fff2b5;color:#5e4b22}.zx-success{padding:10px;border:1px solid #bbdbca;border-radius:12px;background:#e2f5e8;color:#245e3c;font-size:13px}
.zx-help-map{width:100%;height:235px;flex:none}.zx-help-row{padding:12px 0;border-bottom:1px solid #e6e0ed}.zx-help-row h3{font-size:16px;margin-bottom:5px}.zx-help-row p{font-size:13px;line-height:1.65}
.zx-hud{position:absolute;inset:0;pointer-events:none;z-index:5;color:#30383c;font-size:13px}.zx-hud-pause{pointer-events:auto}
.zx-slot{display:flex;justify-content:center;gap:6px;background:#f4f0fa;border:6px solid #5c536f;border-radius:12px;padding:8px}.zx-slot b{display:flex;justify-content:center;align-items:center;flex:1;height:80px;font-size:48px;background:#fff;color:#5c536f;border-radius:6px}
.zx-intro{position:absolute;left:24px;right:24px;top:130px;padding:14px;background:#ffffffee;border:1px solid #e5dfee;border-radius:14px;display:flex;flex-direction:column;gap:4px;align-items:center;pointer-events:none;z-index:10}
html.zixing #hud .hud-tl,html.zixing #hud .under,html.zixing #hud .hud-party,html.zixing #hud .hud-top,html.zixing #hud .hud-tr,html.zixing #hud .hud-bl,html.zixing #hud .hud-br,html.zixing #hud .lock-hint{display:none!important}
html.zixing .zx-hud{z-index:50}
html.zixing .wlabel{padding:3px 10px}
html.zixing .zx-hud-pause{flex:none;width:40px;min-height:40px;height:40px;padding:0;border:0;box-shadow:none}
html.zixing .tc-aim{top:auto;right:18px;bottom:210px}
html.zixing .tc-ultb.ult{right:18px;bottom:104px;width:76px;height:76px}
html.zixing .tc-act{bottom:264px}
html.zixing .tc-pause{display:none!important}
html.zixing .modal:not(.zx-modal-wrap){background:#fff;color:#29263c;border:1px solid #e0d8ec;border-radius:22px;box-shadow:none;backdrop-filter:none}
html.zixing .modal:not(.zx-modal-wrap){z-index:100}
html.zixing .banner{top:196px;padding:0 16px;transform:none}
html.zixing .banner .bn-row{width:100%;max-width:350px;gap:10px;padding:10px 12px;border:1px solid #c4dce2;border-radius:16px;background:#fffdf6f5;box-shadow:0 3px 0 #728aa544}
html.zixing .banner .bn-pt{width:44px;height:44px;border:2px solid #79b7c8;background:#edf8f6;box-shadow:none;animation:none}
html.zixing .banner .bn-txt{align-items:flex-start;flex:1;gap:3px}
html.zixing .banner h1{margin:0;padding:0;font-size:17px;line-height:1.3;background:transparent;color:#334d66;border-radius:0;box-shadow:none;text-shadow:none;transform:none;text-align:left}
html.zixing .banner p{margin:0;padding:0;max-width:none;font-size:11px;line-height:1.4;font-weight:500;background:transparent;color:#62727d;box-shadow:none;text-align:left}
html.zixing .modal>h1{background:transparent;color:#29263c;transform:none;text-shadow:none;font-size:24px;border:0}
html.zixing .uc-pt canvas{position:static;inset:auto;width:100%;height:100%;object-fit:contain;image-rendering:auto;pointer-events:none}
html.zixing .zx-ultimate-layer .ultcut{top:0}
.zx-ult-label{display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-size:16px;font-weight:700;line-height:1.3}
html.zixing .tc.zx-touch .tc-ultb .ult-ring,html.zixing .tc.zx-touch .tc-ultb .ult-nm,html.zixing .tc.zx-touch .tc-ultb kbd{display:none}
html.zixing .tc.zx-touch .tc-ultb .ult-core{inset:0;display:flex;align-items:center;justify-content:center;background:transparent!important;border:0;box-shadow:none;filter:none;animation:none;transform:none}
html.zixing .tc.zx-touch{--zx-stick-size:min(calc(96px * var(--tcs,1)),calc(40vw - 24px));--zx-ult-size:min(calc(84px * var(--tcs,1)),calc(38vw - 38px))}
html.zixing .tc.zx-touch .tc-stick{display:block!important;pointer-events:none;left:0;top:0;right:auto;bottom:auto;width:var(--zx-stick-size);height:var(--zx-stick-size);margin:0;opacity:0;border:2px solid #dce5f25c;border-radius:999px;background:#39455c26;box-shadow:none;transform:translate(-50%,-50%)}
html.zixing .tc.zx-touch .tc-stick.on{opacity:1;transform:translate(-50%,-50%)}
html.zixing .tc.zx-touch .tc-stick>i{left:29%;top:29%;width:42%;height:42%;margin:0;border:0;border-radius:999px;background:#dce5f299;box-shadow:none;pointer-events:none}
html.zixing .tc.zx-touch .tc-ultb.ult{right:18px;bottom:max(246px,31%);width:var(--zx-ult-size);height:var(--zx-ult-size);zoom:1;transform:translateY(50%)}
html.zixing .tc.zx-touch .tc-ultb.ult.on{transform:translateY(50%)}
html.zixing .tc.zx-touch .zx-ult-label{width:100%;height:100%;text-align:center;font-size:calc(18px * var(--tcs,1))}
html.zixing .tc.zx-touch .tc-act{left:70px;right:18px;bottom:max(322px,42%);width:auto;max-width:none;min-height:44px;height:auto;margin:0;padding:10px 12px;display:flex;align-items:center;justify-content:center;gap:8px;zoom:1;transform:none;background:#fffbedf5;border:2px solid #c4b591;border-radius:14px;box-shadow:none;white-space:normal;color:#5d644b}
html.zixing .tc.zx-touch .tc-act.on{transform:none;background:#e5ecd8;border-color:#9bab85}
html.zixing .tc.zx-touch .tc-act>i{display:flex;align-items:center;justify-content:center;flex:none;width:18px;height:18px;background:transparent;border:0;box-shadow:none}
html.zixing .tc.zx-touch .tc-act>span{flex:1;width:auto;text-align:left;white-space:normal;font-size:12px;line-height:1.4}
html.zixing .tc.zx-touch .tc-act>i{display:flex;align-items:center;justify-content:center;flex:none;width:17px;height:17px}
html.zixing .tc.zx-touch .tc-act>span{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0}
.zx-act-title{color:#2E405D;font-size:14px;line-height:18px;font-weight:800}
.zx-act-detail{color:#526888;font-size:12px;line-height:15px}
.zx-act-poor .zx-act-title{color:#994F60}
@media(max-width:350px){.zx-body{padding:12px 16px;gap:10px}.zx-footer{padding:8px 16px 14px;gap:8px}.zx-header{padding:12px 16px}.zx-home-top{padding:10px 16px 0}.zx-home-copy h2{font-size:21px}.zx-home-copy p{font-size:14px}.zx-home-lab small{font-size:12px}.zx-glyph.large{width:100px;height:100px;font-size:74px}.zx-choice{min-height:83px}.zx-modal{padding:20px 16px;gap:12px}.zx-home-types{gap:10px}}
@media(max-width:350px){.zx-upgrade .zx-offer{padding:12px;min-height:100px}.zx-offer .zx-row{gap:10px}.zx-offer .zx-glyph,.zx-offer .zx-loadout-icon{width:36px;height:44px;font-size:34px}.zx-pause .zx-pause-attributes{padding:10px 8px;gap:6px}.zx-pause-attribute-note{font-size:11px}.zx-pause .zx-pause-actions>.zx-button{gap:5px;font-size:13px}}
@media(min-width:600px){.zx-body,.zx-footer{padding-left:calc(50vw - 210px);padding-right:calc(50vw - 210px)}.zx-home-art{height:300px}.zx-home-top{padding-left:calc(50vw - 210px);padding-right:calc(50vw - 210px)}}

/* Paper workshop: shared typography and surfaces for all screens. */
.zx{--paper:#f8f5ea;--muted:#65716d;--line:#d7ddcf;font-weight:500}
.zx h1,.zx h2,.zx h3{font-weight:800;color:#29263c}
.zx-header{background:#eef2e6;color:#475f5e;border-top:5px solid #94bda3;border-bottom:1px solid #b7c5b7;padding-top:12px}
.zx-header.blue,.zx-header.purple{background:#e9f0e7;color:#475f5e}.zx-header small{color:#63776e}
.zx-button{border:1px solid #a7b5a7;border-radius:14px;box-shadow:0 3px 0 #bdc8b9;font-weight:700}
.zx-button.primary{background:linear-gradient(180deg,#ffe7a1 0%,#efd082 100%);border:2px solid #a68a53;color:#423b2c;box-shadow:0 3px 0 #aa915d}
.zx-button.zx-ready[disabled]{background:#dedede;border:2px solid #999;color:#555;box-shadow:0 3px 0 #aaa;opacity:1}
.zx-button.purple{background:linear-gradient(180deg,#a4bac1 0%,#7f9b9c 100%);border:1px solid #697e86;box-shadow:0 3px 0 #5f777b}
.zx-card{border:1px solid #c0cbbb;border-radius:12px;background:#fffdf6;box-shadow:0 3px 0 #d3dacb}
.zx-choice,.zx-difficulty{border-color:#c1ccbc;border-radius:14px;background:#fffdf6;box-shadow:0 3px 0 #c9d1c2}
.zx-modal{background:#fffdf6;border:2px solid #b1beae;border-radius:18px}.zx-modal .zx-footer{background:transparent}
.zx-tabs{background:#dfe6d9;border-radius:12px}.zx-tab{border-radius:9px}.zx-tab.on{color:#405f60;box-shadow:0 2px 0 #b3c2b3}
.zx-tabs.main .zx-tab.on,.zx-tabs.research .zx-tab.on{background:#829f9d;color:#fff}
.zx-subtab.on{background:#e4f0e7;border-color:#8da899;color:#3e6563}.zx-subtabs{gap:5px}
.zx-glyph{background:transparent!important;border:0!important;border-radius:0!important;overflow:visible}
.zx-glyph-image{width:100%;height:100%;object-fit:contain}
.zx-glyph.large{width:128px;height:128px}
.zx-home-art{height:calc(100vw * .76923)}.zx-home-copy h2{font-size:25px}.zx-home-copy p{color:#61756d;font-size:14px}
.zx-home-top small,.zx-home-types .zx-row,.zx-home-foot>small{color:#536f6a}.zx-home-top .zx-gear{background:#fffdf4;border-color:#b9c7b7;border-radius:12px}
.zx-home .zx-home-lab{background:linear-gradient(90deg,#a4bdba 0%,#789494 100%);border:1px solid #617f7f;border-radius:14px;color:white;box-shadow:0 3px 0 #5d777b}
.zx-home-lab .zx-glyph{width:36px;height:40px}.zx-home-types .zx-glyph{width:32px;height:36px}
.zx-build-tag{background:#e8eee1;color:#506c61}.zx-upgrade .zx-offer{background:#fffdf6;border-color:#bdc9b8}
.zx-slot{background:#d9e2d6;border-color:#748c83}.zx-slot b{color:#455e5f;background:#fffdf4}
.zx-intro{background:#fffdf6ee;border:1px solid #97b19f;border-radius:10px;top:178px;color:#334d4b}
html.zixing .zx-hud{color:#25243c}
.zx-hud-top{position:absolute;top:49px;left:12px;right:12px;height:156px;background:transparent}
.zx-hud-location{position:absolute;left:12px;top:8px;height:26px;max-width:calc(100% - 24px);padding:0 8px;display:flex;align-items:center;gap:6px;background:#fffdf6ed;border:1px solid #d5e2eb;border-radius:14px}
.zx-hud-area{font-size:11px;line-height:1.2;font-weight:700;color:#3f5574;white-space:nowrap}
.zx-hud-counters{position:absolute;left:4px;top:107px;height:28px;display:flex;align-items:center;gap:8px}
.zx-hud-counter{height:28px;min-width:86px;display:flex;align-items:center;gap:6px;padding:0 9px;background:#fffdf6f5;border:1px solid #d5e2eb;border-radius:15px}
.zx-hud-counter>.zx-icon,.zx-hud-location>.zx-icon,.zx-hud-meta>.zx-icon{flex:none}
.zx-hud-clock,.zx-hud-gold{font-size:16px;line-height:1.2;font-weight:700;color:#3c4d6b;white-space:nowrap}.zx-hud-gold{color:#92703a}
.zx-hud-profile{position:absolute;left:0;right:108px;top:5px;height:94px}
.zx-hud-card-back{position:absolute;left:35px;right:0;top:5px;height:68px;border-radius:18px;background:#527ab2}
.zx-hud-card{position:absolute;left:30px;right:4px;top:0;height:68px;border:1px solid #cedeea;border-radius:18px;background:linear-gradient(110deg,#ffffff 0%,#f0f7ff 100%)}
.zx .zx-profile-art{position:absolute;left:0;top:-5px;width:80px;height:84px}
.zx-hud-identity{position:absolute;left:85px;right:15px;top:7px;display:flex;flex-direction:column;gap:7px;min-width:0}
.zx-hud-name-row{display:flex;align-items:center;justify-content:flex-start;gap:7px;height:20px}
.zx-hud-name{font-size:16px;line-height:1.2;white-space:nowrap;color:#303b58}
.zx-hud-element{display:flex;align-items:center;justify-content:center;width:23px;height:17px;border-radius:9px;font-size:11px;line-height:1;color:#fff;background:#e69a5e}
.zx-hud-water .zx-hud-element{background:#5aa8df}.zx-hud-wood .zx-hud-element{background:#76ab81}
.zx-hud-level{position:absolute;left:15px;top:72px;width:50px;height:20px;display:flex;align-items:center;justify-content:center;gap:0;border:2px solid #fffdf7;border-radius:11px;background:#3c4767;color:#fffdf7;font-size:12px;line-height:1;font-weight:700;white-space:nowrap}
.zx .zx-gold-egg{position:absolute;left:0;top:0;width:176px;height:114px;pointer-events:none}
.zx .zx-player-health{position:absolute;left:0;top:0;width:88px;height:20px;pointer-events:none}
.zx .zx-peer-health,.zx .zx-peer-tag{position:absolute;left:0;top:0;width:88px;height:20px;pointer-events:none}
.zx .zx-peer-tag{width:100px;height:26px}
.zx .zx-minimap{position:absolute;right:0;top:5px;width:96px;height:96px;border:0;border-radius:0;background:transparent;box-shadow:none;pointer-events:auto;zoom:1}
.zx-hud-meta{position:absolute;bottom:3px;left:14px;right:14px;display:flex;align-items:center;gap:7px;height:19px;padding:0 8px;border-radius:9px;background:#fffdf5c9}
.zx-hud-score{font-size:11px;line-height:1.2;color:#405270;white-space:nowrap}.zx small.zx-hud-stage{flex:none;padding:1px 6px;border-radius:8px;background:#e3edf8;font-size:10px;line-height:1.3;color:#4f76a4;white-space:nowrap}
.zx-hud-clock,.zx-hud-gold{width:50px;min-width:50px;max-width:50px;white-space:nowrap;flex:none}
.zx small.zx-hud-stage[data-tier="1"]{background:#d54e50;color:#fff}.zx small.zx-hud-stage[data-tier="2"]{background:#8263ae;color:#fff}
html.zixing .zx-hud-pause{position:absolute;right:2px;top:109px;width:40px;min-height:40px;height:40px;border:2px solid #fffdf7;border-radius:50%;background:#eef4ff;box-shadow:0 3px 0 #8da6ca;color:#6176a3}
.zx-loadout{position:absolute;inset:0;pointer-events:none}
.zx-hud-supplies{height:29px;display:flex;align-items:flex-start}
.zx-inventory-items{display:flex;flex-wrap:nowrap;gap:4px;pointer-events:none}
.zx-hud-supplies .zx-loadout-more{min-height:26px;padding:0;font-size:9px;pointer-events:auto;box-shadow:none;color:#405270;background:#e1eaf4}
.zx-mini-slot{position:relative;display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;background:#d9dfe4;border:1px solid #fff;border-radius:50%}
.zx-mini-slot.filled{background:#e6edf3}.zx-mini-slot>.zx-loadout-icon{width:20px;height:20px;object-fit:contain}
.zx-slot-count{position:absolute;right:-1px;bottom:-3px;min-width:10px;padding:0 2px;border-radius:5px;background:#fffdf3e6;font-size:9px;line-height:1.1;color:#28233c;text-align:center}
.zx-skill-slots{position:absolute;left:18px;bottom:26px;display:flex;flex-direction:column;gap:14px}
#hud.cinematic>.zx-toast-layer{opacity:1!important}
.zx-toast-layer .toasts{width:calc(100% - 32px);gap:5px;pointer-events:none}
.zx-toast-layer .toast{max-width:100%;min-height:26px;gap:8px;padding:4px 11px 4px 8px;border:1px solid #ad9b7d;border-radius:6px;background:#fff8e8;color:#433f3b;font-size:13px;line-height:1.35;font-weight:700;box-shadow:none}
.zx-toast-layer .zx-note-tab{flex:none;width:5px;height:13px;background:#c98f4b;border-radius:2px}
.zx-toast-layer .zx-note-text{min-width:0;flex-shrink:1}
.zx-toast-layer .toast img,.zx-toast-layer .toast canvas{width:21px;height:21px;flex:none}
.zx-battle-lane>.zx-hint-slot,.zx-battle-lane>.zx-portal-guide{position:relative;width:230px;max-width:70vw;pointer-events:none}
.zx-portal-guide,html.zixing .run-hint.zx-hint{position:relative;left:0;top:0;display:flex;align-items:center;gap:7px;width:100%;margin:4px 0 0;padding:7px 10px;border:0;border-left:3px solid #AAC5DF;border-radius:2px;background:rgba(36,46,66,.92);color:#EEF1F7;text-shadow:none;box-shadow:none;transform:none}
.zx-portal-guide{flex-direction:column;align-items:flex-start}
.zx-portal-guide[hidden]{display:none}
.zx.challenge-hud .zx-battle-lane.choosing-route>.zx-toast-layer{top:50vh}
.zx-survival-spotlight{position:fixed;inset:0;pointer-events:auto;touch-action:none;z-index:200}
.zx-survival-spotlight>canvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
.zx-survival-spotlight>canvas:nth-child(2){width:30px;height:24px}.zx-survival-spotlight>canvas[hidden]{display:none}
.zx-survival-spotlight>button{position:absolute;cursor:pointer;opacity:0;border:0;padding:0}
.zx-portal-guide>b,.run-hint.zx-hint .zx-hint-title{font-size:14px;line-height:19px;color:#EEF1F7}
.run-hint.zx-hint .zx-hint-text{font-size:12px;line-height:17px;color:#D9E5F1}
.zx-hint .zx-hint-art{flex:none;display:flex;align-items:center;justify-content:center;width:25px;height:25px}
.zx-hint .zx-hint-art img,.zx-hint .zx-hint-art canvas{position:static;width:22px;height:22px;object-fit:contain}
.zx-hint .zx-hint-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.zx-compass .zx-compass-dial{position:absolute;left:-32px;top:-32px;width:64px;height:64px;pointer-events:none}
.zx-compass .cp-ic{left:-16px;top:-16px;width:32px;height:32px;transform:none;animation:none;filter:none}
.zx-compass .mapbadge{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border:0;background:transparent;box-shadow:none}
.zx-compass .mapbadge img,.zx-compass .mapbadge canvas{width:28px;height:28px;margin:0}
.zx-combat-overlay .compass .cp-d{border:1px solid #e1cfad;border-radius:5px;background:#4d4a45;color:#fff7e5;font-size:11px;line-height:1.25;font-weight:700;padding:2px 6px;box-shadow:none}
.zx-compass .cp-d{top:31px}
.zx-skill-slot{position:relative;display:flex;align-items:center;justify-content:center;flex:none;width:42px;height:42px;background:#e8ede530;border:1px solid #fffdf580;border-radius:50%;overflow:visible}
.zx-skill-slot.filled{background:#f8f4e9f2;border-color:#fffdf5}
.zx-skill-slot.locked{background:#e8ede51f}.zx-skill-slot>.zx-loadout-icon{width:32px;height:32px;object-fit:contain}
.zx .zx-skill-cooldown{position:absolute;left:50%;top:50%;width:42px;height:42px;transform:translate(-50%,-50%);pointer-events:none}
.zx-skill-slot .zx-slot-level{right:-2px;bottom:-2px;min-width:16px;height:16px;padding:0 3px;border:1px solid #e5dfce;border-radius:6px;background:#fffaf0;font-size:11px;line-height:14px;color:#514b42;z-index:2}
.zx-slot-level{position:absolute;right:-2px;bottom:-3px;min-width:15px;height:18px;padding:0 2px;background:#fffdf0e6;border-radius:8px;font-size:14px;line-height:1.2;text-align:center;color:#343b32}
html.zixing .zx-choice.fire.on{border-color:#d84840;border-width:2px;background:#fff1ed;box-shadow:0 3px 0 #d9988f}
.zx-modal.zx-battle-map{align-items:center;padding:10px 12px;gap:4px;animation:none;transition:none;transform:none}
.zx-battle-map-frame{position:relative;flex:none;align-self:center}
html.zixing .zx-battle-map-art{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:auto;touch-action:none}
.zx-battle-map>.zx-button{width:100%;height:40px;min-height:40px;padding:8px 12px;font-size:14px;line-height:20px}
.zx-map-filters{display:flex;flex-direction:column;gap:4px;width:100%}
.zx-map-filter-row{display:flex;justify-content:center;gap:4px;width:100%}
.zx-map-filters .zx-map-filter{width:23.5%;min-height:32px;padding:6px 0;border:1px solid #d7dfdf;border-radius:9px;background:#f4f6f2;color:#496071;font-size:11px;line-height:18px;box-shadow:none}
.zx-map-filters .zx-map-filter.on{border-color:#719abd;background:#dfedf8;color:#294d70;font-weight:700}
.zx-map-status{width:100%;text-align:center;font-size:11px;line-height:16px}
.zx .zx-atlas-legend>.zx-atlas-filter-toggle.zx-plain{display:flex;flex-direction:row;align-items:center;gap:4px;width:auto;height:28px;min-height:28px;padding:0 4px;font-size:12px;color:#EDF1F7}
@media(max-width:350px){.zx-battle-map>h2{font-size:20px}.zx-battle-map>.zx-button{padding:8px 12px}}
.zx-modal-wrap.zx-pause-screen{padding:0;align-items:stretch;background:var(--paper)}
.zx-modal.zx-pause{width:100%;max-width:none;height:100%;max-height:100%;border:0;border-radius:0;box-shadow:none;padding:0;gap:0;overflow:hidden;background:var(--paper)}
.zx-pause-body{display:flex;flex-direction:column;flex:1;min-height:0;overflow-y:auto;gap:16px;padding:26px 24px 18px}.zx-pause-body>*{flex-shrink:0}
.zx-pause-body>small:first-child{align-self:center;text-align:center;font-size:14px;font-weight:700}.zx-pause-body>h2{align-self:center;font-size:24px;margin-bottom:8px}
.zx-pause-footer{display:flex;flex-direction:column;flex:none;gap:16px;padding:16px 24px 20px;background:var(--paper)}
html.zixing .tc.zx-touch .tc-ultb.ult{background:transparent!important;padding:0;border:0;border-radius:999px;box-shadow:none;overflow:visible}
html.zixing .tc.zx-touch .tc-ultb.ready{background:transparent!important}
html.zixing .tc.zx-touch .tc-ultb.ult:not(.ready){background:transparent!important}
html.zixing .tc.zx-touch .zx-ult-progress{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
@media(max-width:350px){.zx-hud-top{left:10px;right:10px}.zx-hud-location{left:10px;padding:0 6px;gap:4px}.zx-hud-area{font-size:9px}.zx-hud-location>.zx-icon{width:10px;height:10px}.zx-hud-location .zx-hud-stage{font-size:8px;padding:1px 5px}.zx-hud-counter{min-width:78px;padding:0 6px;gap:4px}.zx-hud-counters{gap:6px}.zx-hud-clock,.zx-hud-gold{font-size:14px}.zx-hud-profile{right:94px}.zx .zx-minimap{width:84px;height:84px}.zx .zx-profile-art{width:68px;height:72px;top:0}.zx-hud-identity{left:73px;right:13px;top:8px}.zx-hud-name{font-size:14px}.zx-hud-level{left:12px;top:72px;width:44px;height:20px;font-size:11px}.zx-hud-meta{left:12px}html.zixing .zx-hud-pause{top:97px}.zx-hud-supplies .zx-loadout-more{min-height:24px}.zx-mini-slot{width:24px;height:24px}.zx-mini-slot>.zx-loadout-icon{width:18px;height:18px}.zx-home-top{padding:12px 20px}.zx-pause-body{padding:20px 18px 12px;gap:12px}.zx-pause-footer{padding:12px 18px 16px;gap:12px}}

/* Home safe-area layout: no scroll page; preserve touch targets and scale only the art. */
.screen.zx.zx-home-fixed,html.touch .screen.zx.zx-home-fixed{overflow:hidden;overflow-y:hidden;height:100%;min-height:0;touch-action:none}
.zx-home-fixed>.zx-home-top{height:56px;min-height:56px;flex:none;padding:6px 20px;background:var(--paper)}
.zx-home-fixed .zx-home-top>.zx-row{height:44px;min-height:44px}
.zx-home-fixed>.zx-home-visual{position:relative;display:flex;align-items:center;justify-content:center;flex:1 1 0%;min-height:0;overflow:hidden;pointer-events:none}
.zx-home-fixed .zx-home-visual>canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none}
.zx-home-fixed>.zx-home-dock{display:flex;flex-direction:column;flex:none;min-height:0;padding:4px 22px 12px;gap:8px;background:var(--paper)}
.zx-home-fixed .zx-home-dock>*{flex-shrink:0}
.zx-home-fixed .zx-home-copy{gap:2px;margin:0}
.zx-home-fixed .zx-home-copy h2{font-size:24px;line-height:30px;margin:0}
.zx-home-fixed .zx-home-copy p{font-size:14px;line-height:21px;margin:0}
.zx-home-fixed .zx-home-types{gap:8px;margin:2px 0;min-height:44px}
.zx-home-fixed .zx-home-types .zx-row{gap:2px;font-size:14px;line-height:20px}
.zx-home-fixed .zx-home-types .zx-glyph{width:24px;height:26px}
.zx-home-fixed .zx-home-start{height:52px;min-height:52px}
.zx-home-fixed .zx-home-secondary{display:flex;flex-direction:column;gap:8px}
.zx-home-fixed .zx-home-secondary>.zx-button{flex:none;min-width:0;width:100%;margin:0}
.zx-home-fixed .zx-home-coop{height:48px;min-height:48px}
.zx-home-fixed .zx-home-lab{min-height:62px;padding:8px 12px}
.zx-home-fixed .zx-home-lab small{font-size:14px;line-height:20px}
.zx-home-fixed .zx-home-lab b{font-size:17px;line-height:22px}
.zx-home-fixed .zx-home-foot{justify-content:center;margin:0;padding:0;height:44px;min-height:44px}
.zx-home-fixed .zx-home-foot>.zx-button{min-height:44px;height:44px;padding:0 16px;font-size:14px;line-height:20px}
@media(max-height:660px){
.zx-home-fixed>.zx-home-top{height:52px;min-height:52px;padding-top:4px;padding-bottom:4px}
.zx-home-fixed>.zx-home-dock{padding:4px 18px 8px;gap:6px}
.zx-home-fixed .zx-home-types{display:none}
.zx-home-fixed .zx-home-copy h2{font-size:22px;line-height:28px}
.zx-home-fixed .zx-home-motto{display:none}
.zx-home-fixed .zx-home-secondary{flex-direction:row;gap:8px}
.zx-home-fixed .zx-home-secondary>.zx-button{flex:1;min-width:0;width:auto;min-height:52px;height:52px;padding:6px 10px;font-size:16px}
.zx-home-fixed .zx-home-lab .zx-col>small{display:none}
.zx-home-fixed .zx-home-lab>.zx-row{gap:6px}
.zx-home-fixed .zx-home-lab .zx-glyph{width:26px;height:28px}
.zx-home-fixed .zx-home-start{height:48px;min-height:48px}
}
@media(min-width:500px){
.zx-home-fixed>.zx-home-dock{padding-left:calc(50vw - 210px);padding-right:calc(50vw - 210px)}
.zx-home-fixed>.zx-home-top{padding-left:calc(50vw - 210px);padding-right:calc(50vw - 210px)}
}

/* Settlement acknowledgement: shared paper dialog, never a resume/save action. */
.zx-modal-wrap.zx-saved-wrap{z-index:180}
.zx-modal.zx-saved-run{max-width:360px;padding:22px;gap:18px;overflow:hidden;overflow-x:hidden;overflow-y:hidden}
.zx-saved-heading{display:flex;flex-direction:column;align-items:center;gap:12px;flex:none}
.zx-saved-seal{display:flex;flex-direction:row;align-items:center;justify-content:center;width:48px;height:48px;background:#e1eddb;border:2px solid #a6bba0;border-radius:14px;flex:none}
.zx-saved-heading>h2{font-size:22px;line-height:29px;text-align:center}
.zx-saved-run>.zx-saved-body{display:flex;flex-direction:column;gap:14px;min-height:0;flex:0 1 auto;overflow-y:auto}
.zx-saved-metrics{display:flex;flex-direction:row;gap:8px;padding:14px 8px;background:#eef1e6;border:1px solid #c8d2c0;border-radius:12px;flex:none}
.zx-saved-metric{display:flex;flex-direction:column;align-items:center;gap:5px;flex:1;min-width:0;text-align:center}
.zx-saved-metric>b{font-size:20px;line-height:26px;color:#344d45}
.zx-saved-metric>span{font-size:14px;line-height:20px;color:#66776b}
.zx-saved-message{font-size:16px;line-height:24px;color:#354f46;text-align:center;margin:0}
.zx-saved-note{font-size:14px;line-height:21px;color:#69796d;text-align:center;margin:0}
.zx-saved-rewards{display:flex;flex-direction:row;justify-content:center;flex-wrap:wrap;gap:8px;flex:none}
.zx-saved-reward{padding:5px 8px;border:1px solid #bccfb0;border-radius:8px;background:#eaf3e2;color:#46663b;font-size:14px;line-height:20px}
.zx-saved-reward.shiny{background:#f2e9f8;border-color:#c6afd9;color:#70528b}
.zx-saved-actions{display:flex;flex-direction:column;flex:none;width:100%;padding:2px 0 3px}
.zx-saved-actions>.zx-button{width:100%;min-height:48px;font-size:16px;line-height:24px}
@media(max-width:350px){.zx-modal.zx-saved-run{padding:18px;gap:14px}.zx-saved-heading>h2{font-size:20px;line-height:27px}.zx-saved-metrics{padding:12px 4px;gap:5px}}
@media(max-height:600px){.zx-modal.zx-saved-run{padding-top:16px;padding-bottom:16px;gap:12px}.zx-saved-heading{gap:8px}.zx-saved-seal{width:40px;height:40px}.zx-saved-run>.zx-saved-body{gap:10px}}
` + battleReviewStyle + collectionStyle + choicePresentationStyle + firstBatchStyle + paperSystemStyle + paperPaletteStyle + battleSheetStyle + choiceFrameStyle + `
.zx.zx-square-hud.challenge-hud .zx-hud-profile,.zx.zx-square-hud.challenge-hud .zx-profile-art{width:140px;height:30px}
.zx.zx-square-hud.challenge-hud .zx-stage-caption{top:30px;left:0;width:82px;height:36px}
.zx.zx-square-hud.challenge-hud .zx-hud-profile{top:0;left:0;right:0}
.zx.zx-square-hud.challenge-hud .zx-loadout{top:0;width:100%}
html.zixing .zx.zx-square-hud.challenge-hud .zx-loadout .empty[data-paper-surface="hud-cell"]{display:flex;background:rgba(60,47,44,.76);border:1px solid #99836b;border-radius:7px}
.challenge-empty-mark{width:16px;height:16px;pointer-events:none}
.zx.zx-square-hud.challenge-hud .zx-loadout-top{height:21px;gap:6px}
html.zixing .zx.zx-square-hud.challenge-hud .zx-loadout [data-paper-surface="hud-cell"]{width:21px;height:21px;min-width:21px;min-height:21px}
.zx.zx-square-hud.challenge-hud .zx-skill-slots,.zx.zx-square-hud.challenge-hud .zx-hud-vitamins{height:21px}
.zx.zx-square-hud.challenge-hud .zx-player-health{width:68px;height:16px}
.zx.zx-square-hud.challenge-hud .zx-status-row{left:auto;right:0;top:50px}
.zx.zx-square-hud.challenge-hud .zx-map-clock,.zx.zx-square-hud.challenge-hud .zx-timer-print{width:112px;height:36px;background:transparent}
.zx.zx-square-hud.challenge-hud .zx-map-clock .zx-hud-clock{display:none}
html.zixing .zx.zx-square-hud.challenge-hud .zx-hud-pause{top:30px;right:0}
.zx.zx-square-hud.challenge-hud .zx-battle-lane,.zx.zx-square-hud.challenge-hud .zx-battle-lane.with-event{top:72px;right:0}
html.zixing .challenge-hud .zx-loadout [data-paper-surface="hud-cell"]{background:#FAE4B5;border:1px solid #AC8051;border-radius:7px;overflow:hidden}
html.zixing .challenge-hud .zx-hud-vitamins [data-paper-surface="hud-cell"]{background:#E0EDD0;border-color:#799C67}
html.zixing .challenge-hud .zx-skill-slot>.zx-slot-level,html.zixing .challenge-hud .zx-mini-slot>.zx-slot-count{border-radius:4px;background:#654A35;color:#FFFBEF;font-weight:bold}
html.zixing .challenge-hud .zx-combat-feed .zx-review-boss{background:rgba(76,55,40,.86);border-radius:10px}
html.zixing .challenge-hud .zx-combat-feed .zx-review-boss .bb-pt{background:#FFE1A3;border-radius:9px}
html.zixing .challenge-hud .zx-combat-feed .zx-review-boss .bb-bar,html.zixing .challenge-hud .zx-combat-feed .zx-review-boss .bb-bar>i,html.zixing .challenge-hud .zx-combat-feed .zx-review-boss .bb-bar>u{border-radius:3px}
.zx .challenge-sheet>.zx-note,.zx .challenge-sheet>p{color:#342F32;font-size:15px;line-height:22px}
.zx.challenge-draft-wrap{padding-left:8px;padding-right:8px}
.zx-modal.challenge-draft{display:flex;flex-direction:column;width:100%;max-width:480px;padding:0;gap:10px;background:transparent;border:0;box-shadow:none}
.challenge-hand{display:flex;flex-direction:row;gap:6px;width:100%}
.challenge-hand>.zx-offer{display:flex;flex:1;flex-direction:column;align-items:stretch;justify-content:flex-start;min-width:0;height:218px;padding:8px 6px;gap:4px}
.challenge-hand .zx-upgrade-art{display:flex;align-items:center;justify-content:center;flex-direction:column;width:100%;height:55px;flex:none}
.challenge-hand .zx-upgrade-art img{width:30px;height:30px}
.challenge-hand .zx-level-stamp{position:relative;left:0;bottom:0;font-size:11px;line-height:15px}
.challenge-card-title{flex:none;width:100%;color:#252231;font-size:16px;line-height:20px;text-align:left}
.challenge-card-kind{flex:none;width:100%;color:#585167;font-size:11px;line-height:14px;text-align:left}
.challenge-card-desc{width:100%;color:#302d37;font-size:12px;line-height:16px;margin:0;text-align:left}
.challenge-draft-foot{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:10px}
.challenge-funds{flex:1;color:#fff9e7;font-size:14px}
.challenge-draft-foot .zx-button{width:48%;min-height:44px;font-size:15px;line-height:20px;padding:6px}

.screen.zx .camp-hit{appearance:none;background:transparent;color:transparent;box-shadow:none;min-width:0;min-height:0;outline:0}
.screen.zx-shop,html.touch .screen.zx-shop{background:transparent}
.camp-roster{display:flex;flex-direction:row;flex-wrap:wrap;align-content:flex-start;justify-content:flex-start;overflow-y:auto}
.camp-role-skills{display:flex;flex-direction:column;overflow-y:auto}
.camp-skill-line{display:flex;flex-direction:row;align-items:center;width:100%;min-height:55px;flex:none;border-bottom:1px solid #dccfbf;padding:6px 16px}
.zx canvas.camp-skill-icon{width:32px;height:32px;flex:none}
.camp-skill-copy{display:flex;flex-direction:column;flex:1;min-width:0;margin-left:12px}
.camp-skill-heading{display:flex;flex-direction:row;align-items:center}
.camp-skill-line b{font-size:14px;color:#42343b;margin-right:7px}
.camp-skill-description{font-size:12px;line-height:17px;color:#6d5c55;margin-top:2px;white-space:normal}
.camp-skill-line small{font-size:11px;color:#ffe7b0;background:#8b4d2c;padding:2px 6px;border-radius:4px}
.camp-pet-card{display:flex;align-items:center;justify-content:center;width:22%;height:80px;margin:2px 0 2px 2%;padding:0;border:0;background:transparent}
.camp-roster-tile{width:18.8%;display:flex;align-items:center;justify-content:center;margin:4px 0 0 1%;padding:0;border:0;background:transparent}
.camp-research{position:absolute;left:0;right:0;display:flex;flex-direction:column;overflow-y:auto;padding:0 10px 8px;background:#faf3e4}
.screen.zx-lab .camp-group{color:#fff2d5;background:#5f5256;border-radius:6px;margin:6px 0 0;padding:3px 10px;font-size:14px}
.camp-lab-row{display:flex;flex-direction:row;align-items:center;justify-content:space-between;width:100%;height:44px;min-height:44px;flex:none;background:#f7efdf;border-bottom:1px solid #ded2bf;padding:3px 7px}
.zx img.camp-lab-icon{width:36px;height:36px;flex:none;object-fit:contain;image-rendering:auto}
.camp-lab-row b{flex:1;color:#503e34;font-size:14px;margin-left:8px}
.camp-lab-value{color:#486744;font-weight:800;font-size:13px;margin-right:8px}
.camp-lab-row small{color:#655447;background:#e8decc;font-size:11px;padding:2px 4px;border-radius:7px;margin-right:7px}
.shop-purchase-dialog>.exp-heading{background:#493d44;border-radius:8px}
.exp-info.shop-purchase-info{width:284px;max-width:94%;gap:8px;padding:14px 18px}
.purchase-offer,.purchase-line{width:100%;display:flex;flex-direction:row;align-items:center}
.purchase-offer{justify-content:center;gap:12px;padding-bottom:6px;border-bottom:1px solid #d4c2a4}
.purchase-portrait{width:56px;height:56px}
.purchase-copy{display:flex;flex-direction:column;align-items:flex-start;gap:3px}
.purchase-copy b{font-size:19px;color:#493746}
.purchase-copy small{font-size:12px;color:#79604a}
.purchase-line{justify-content:space-between;font-size:13px;color:#685447}
.purchase-short{color:#aa4439}
.exp-panel .exp-footer>button.purchase-disabled:disabled{width:140px;max-width:46%;height:39px;opacity:1;background:#cbc6bd;border-color:#938b81;color:#534d48}
.camp-lab-row.research-gained{background:#e4efd2;border-bottom-color:#b4c999}
.camp-lab-row.research-gained small{background:#496741;color:#fff8df}
.camp-lab-row.research-gained .camp-lab-value{color:#30632c}
.camp-lab-price{width:74px;height:27px;padding:0;border:0;background:transparent}

/* Challenge screens share the camp palette and the raised card outlines. */
.zx.zx-square-hud.challenge-hud .zx-hud-profile,.zx.zx-square-hud.challenge-hud .zx-profile-art{width:187px;height:40px}
.zx.zx-square-hud.challenge-hud .zx-stage-caption{width:152px;height:18px}
.zx.zx-square-hud.challenge-hud .zx-loadout{left:44px;height:21px}
.zx .exp-bag-button{position:absolute;left:0;top:21px;width:44px;height:44px;min-height:44px;padding:4px;background:transparent;border:0;box-shadow:none;pointer-events:auto}
.exp-bag-icon{width:36px;height:36px}
.battle-pause-icon{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:4px;flex:none;width:34px;height:34px;background:#503e35;border:2px solid #d5ad70;border-radius:10px;pointer-events:none}
.battle-pause-icon>i{display:block;flex:none;width:5px;height:15px;background:#fff0c2;border-radius:1px;pointer-events:none}
html.zixing .zx.zx-square-hud .zx-hud-pause{pointer-events:auto;z-index:2}
html.zixing .zx.zx-square-hud .zx-hud-pause,html.zixing .zx.zx-square-hud.challenge-hud .exp-bag-button{display:flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;border:0;background:transparent}
.zx.zx-square-hud.challenge-hud .zx-battle-lane,.zx.zx-square-hud.challenge-hud .zx-battle-lane.with-event{top:83px}
.challenge-hud .zx-skill-slot>.exp-skill-art{width:20px;height:20px}
.zx.zx-square-hud.challenge-hud .zx-skill-slot>.zx-skill-cooldown{width:100%;height:100%}
.zx.zx-modal-wrap.exp-scrim{display:flex;align-items:center;justify-content:center;padding:10px;background:rgba(35,28,29,.70)}
.zx.zx-modal-wrap.zx-downed{background:rgba(27,21,28,.36)}
.exp-panel{display:flex;flex-direction:column;align-items:center;width:100%;max-width:380px;max-height:94%;gap:9px;padding:0;background:transparent;color:#fff0d1}
.zx .exp-title{width:100%;text-align:center;color:#ffda85;font-size:26px;line-height:32px;font-weight:bold;margin:0}
.exp-sub{width:100%;text-align:center;color:#fff0ce;font-size:14px;font-weight:bold;line-height:19px}
.exp-hand{display:flex;flex-direction:row;align-items:stretch;justify-content:center;width:100%;gap:6px;margin-top:6px}
.zx .exp-card{display:flex;flex:1 1 0%;min-width:0;flex-direction:column;align-items:center;justify-content:flex-start;height:191px;padding:10px 5px 7px;gap:4px;background:linear-gradient(#fff9e9,#f4e5c3);border:2px solid #a78450;border-radius:9px;box-shadow:0 3px 0 #49382d;color:#4c382d}
.zx .exp-card .exp-skill-art{width:52px;height:52px;flex:none;object-fit:contain}
.exp-divider{width:62%;height:1px;background:#d6bc87;margin:0 0 3px}
.exp-card-name{font-size:15px;line-height:20px;font-weight:bold;color:#4b372d;text-align:center}
.exp-tag,.exp-rarity{font-size:11px;line-height:14px;font-weight:bold;color:#694a30;border-radius:4px;background:#eed9ae;padding:2px 4px}
.exp-rarity{font-size:10px;background:#eadbbd}
.exp-effect{width:100%;font-size:12px;line-height:16px;color:#584437;text-align:center;white-space:normal}
.exp-footer{width:100%;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:12px;margin-top:5px}
.exp-panel .exp-footer>button,.exp-guide>.exp-action{width:auto;min-width:104px;max-width:48%;min-height:39px;height:39px;padding:4px 12px;background:#f4e5c5;border:2px solid #96784f;border-radius:10px;color:#593f2d;font-size:15px;font-weight:bold;line-height:20px;box-shadow:0 2px 0 #523f32}
.exp-panel .exp-footer>button.primary,.exp-guide>.exp-action{background:linear-gradient(#ffde83,#f9bd48);border-color:#976736}
.exp-panel .exp-footer>button:disabled{background:#c3b8a6;color:#574c45;border-color:#8a7c6c}
.exp-wallet{color:#ffe1a0;font-size:14px;font-weight:bold}
.exp-bag-list,.exp-pause-body,.exp-outcome .zx-outcome-body,.exp-outcome .zx-outcome-confirm{display:flex;flex-direction:column;width:96%;max-height:54vh;padding:12px;background:#f7efdf;border:2px solid #967c59;border-radius:12px;color:#473838;overflow-y:auto}
.exp-bag-list{max-height:46vh}
.exp-skill-list{gap:6px;padding:8px;max-height:56vh}
.zx .exp-skill-choice{flex:none;flex-direction:row;justify-content:flex-start;gap:10px;padding:8px 10px;border:1px solid #c6ab7e;border-radius:8px;background:#fffaed;color:#48352e;box-shadow:none;text-align:left}
.exp-skill-choice .exp-skill-art{width:36px;height:36px;flex:none}
.exp-skill-copy{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px}
.exp-skill-copy b{font-size:16px;line-height:21px}
.exp-skill-copy small{font-size:12px;line-height:17px;font-weight:normal;color:#705948;white-space:normal}
.exp-bag-row{flex:none;display:flex;flex-direction:row;align-items:center;gap:12px;height:46px;border-bottom:1px solid #dfcfb5;color:#473838}
.exp-bag-row>b{flex:1}.exp-item-icon{width:32px;height:32px}
.exp-empty{align-items:center;justify-content:center;gap:7px;min-height:135px}
.exp-empty small{color:#705b4d}
.exp-pause-body{gap:9px;padding:12px}.exp-pause .zx-pause-body{height:32vh;min-height:100px;overflow-y:auto}
.exp-pause .zx-pause-tabs,.exp-pause .zx-pause-metrics{display:flex;flex-direction:row;gap:6px}
.exp-pause .zx-pause-tabs>button,.exp-pause .zx-pause-actions>button{border:1px solid #ae9373;border-radius:7px;background:#e8d9bd;color:#594738}
.exp-pause .zx-pause-tabs>button[aria-pressed="true"]{background:#6a5355;color:#fff2d5}
.exp-outcome .zx-note{color:#705840}
.exp-outcome .zx-outcome-reward{border-radius:8px;background:#eee0c3;color:#65462b}
.exp-outcome .zx-outcome-stat{background:#e9ddc7;color:#513d31;border-radius:7px}
.exp-outcome .zx-outcome-stat b,.exp-outcome .zx-build-entry,.exp-outcome .zx-build-name{color:#493c35}
.exp-outcome .zx-outcome-stash{max-height:27vh;overflow-y:auto}
.exp-utility.screen.zx{background:#473b47}
.exp-utility .zx-header{background:#554651;padding:14px}
.exp-utility .zx-header h1,.exp-utility .zx-header small{color:#fff1d4}
.exp-utility .zx-body,.exp-utility .zx-entry-slip,.exp-guide{background:#f7efdf;border-radius:12px;color:#45383b}
.exp-utility .zx-settings-scroll .zx-card{background:#f7efdf;border-color:#d5c4aa}
.exp-utility .zx-footer button,.exp-utility .zx-footer .paper-back{background:#ffcd65;color:#533f30;border:1px solid #926e48;border-radius:10px}
.exp-guide{padding:16px}.exp-guide h2{color:#503d40}.exp-guide>.exp-action{align-self:center}


.exp-heading{width:280px;height:34px;flex:none}
.exp-panel .exp-footer>button.exp-main{background:linear-gradient(#ffde83,#f9bd48);border-color:#976736;color:#553a23}
.exp-pause .exp-pause-body{max-height:none;overflow:visible}
.exp-scroll-stats{width:100%;height:188px;flex:none;overflow-y:auto}
.exp-stats-inner{width:100%;display:flex;flex-direction:column}
.exp-pause .exp-footer{margin-top:0}
.exp-pause .zx-pause-stat-pair{min-width:0;flex:1}.exp-pause .zx-pause-stat-row{width:100%;gap:5px}
.exp-pause .zx-pause-stat-pair b{font-size:13px;white-space:nowrap}
.exp-rarity{position:absolute;top:4px;right:4px;padding:1px 3px;font-size:9px}
.exp-card{position:relative}

.exp-info{display:flex;flex-direction:column;gap:8px;width:94%;padding:16px;background:#f7efdf;border:2px solid #ae9064;border-radius:12px;color:#513d32}
.exp-pet-portrait{align-self:center;width:62px;height:62px}
.zx .exp-outcome .zx-outcome-reward>b,.zx .exp-outcome .zx-outcome-confirm>b{color:#805319}
.zx .exp-outcome .zx-outcome-reward>small,.zx .exp-outcome .zx-outcome-stat>small,.zx .exp-outcome .zx-outcome-note{color:#665043}
.exp-outcome .zx-outcome-reward>.zx-plain{color:#784b28}
.exp-utility .exp-settings-foot{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px}
.exp-utility .exp-settings-foot>.zx-note{color:#f4e8cd}
.exp-utility .exp-settings-back{width:132px;height:42px;border-radius:10px;border:2px solid #987044;background:#ffce64;color:#523923;font-size:15px;font-weight:bold}
.exp-utility .zx-setting,.exp-utility .zx-card{border-radius:9px}


.exp-error-actions{display:flex;flex-direction:row;justify-content:center;gap:10px;padding:12px}
.exp-error-actions>button{flex:1;max-width:148px;height:44px;font-size:16px;font-weight:bold;border-radius:10px;border:2px solid #97754f;color:#543c28}
.exp-error-actions>.exp-secondary{background:#eee1c8}.exp-error-actions>.exp-main{background:#ffcc63}

.exp-purse{position:absolute;left:12px;top:9px;height:28px;min-width:50px;padding:3px 10px 3px 6px;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:5px;background:#423638;border:1px solid #927652;border-radius:14px;color:#fff2cf;font-size:14px;font-weight:bold}
.exp-purse .exp-coin{width:19px;height:19px;object-fit:contain}
.exp-choice-shade{position:absolute;inset:0;width:100%;height:100%;border-radius:11px;background:rgba(35,25,29,.20);pointer-events:none}
.zx .exp-draft .exp-card.exp-picked{overflow:visible}
.exp-draft .exp-hand{min-height:272px;gap:5px;margin-top:3px}
.zx .exp-draft .exp-card{height:auto;min-height:272px;padding:0;gap:0;border:0;border-radius:11px;background:transparent;overflow:hidden;box-shadow:none}
.exp-card-frame{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
.exp-draft .exp-card-name{position:relative;width:100%;flex:none;min-height:34px;padding:7px 2px 5px;text-align:center;font-size:15px;line-height:20px;color:#fff2d1}
.exp-draft .exp-grade{position:relative;align-self:center;min-width:34px;height:16px;margin:2px 0 0;padding:0 6px;border-radius:8px;text-align:center;font-size:11px;line-height:16px;font-weight:bold}
.exp-draft .exp-art-well{position:relative;width:92%;height:86px;flex:none;display:flex;align-items:center;justify-content:center}
.zx .exp-draft .exp-skill-art{width:76px;height:76px;object-fit:contain}
.exp-draft .exp-tag{position:relative;margin:3px 2px 4px;padding:0;background:transparent;font-size:11px;line-height:15px}
.exp-draft .exp-effect{position:relative;flex:none;margin-bottom:24px;padding:0 8px;font-size:12px;line-height:17px;text-align:center;color:#382e2c}
.exp-pet-record{width:284px;max-width:96%;display:flex;flex-direction:column;background:#f6ead4;border:2px solid #ae9671;border-radius:12px}
.exp-pet-record .pet-stats{background:transparent}
.exp-pet-record .exp-pet-portrait{width:100%;height:103px;flex:none}
.pet-stats{display:flex;flex-direction:column;gap:7px;background:#f6ead4;border-radius:10px;padding:11px;color:#48353c}
.pet-stat-line{display:flex;flex-direction:row;align-items:center;justify-content:space-between;min-height:19px;font-size:12px;color:#765f50}
.pet-stat-line b{font-size:15px;color:#49373c}
.pet-copy-scroll{max-height:88px;overflow-y:auto;flex-shrink:1}
.pet-description{display:block;width:100%;font-size:13px;line-height:18px;white-space:normal;text-align:left;color:#584538}
.pet-roll,.pet-info{display:flex;flex-direction:row;align-items:center}
.pet-roll{gap:3px}
.pet-info{width:26px;height:26px;justify-content:center;padding:0;border:0;background:transparent}
.pet-info b{width:15px;height:15px;line-height:13px;text-align:center;font-size:11px;border:1px solid #8c795e;border-radius:8px;color:#766548}
.zx canvas.pet-tip{position:absolute;width:226px;height:67px;z-index:20;pointer-events:none}
.pet-detail-scroll{overflow-y:auto}
.camp-pet-stats{background:transparent;padding:0;gap:0}
.camp-pet-stats .pet-stat-line{min-height:35px;font-size:14px;font-weight:bold}
.camp-pet-stats .pet-stat-line b{font-size:16px}
.camp-pet-stats .pet-next-value{margin-left:5px;padding:2px 5px;background:#dce7ce;color:#47643b;border-radius:4px;font-size:11px;font-weight:bold}
.camp-pet-stats .pet-description{color:#6c5a4b}

.exp-pet-result .exp-heading,.exp-draft .exp-heading{width:218px;height:67px;object-fit:contain}
.exp-draft.exp-success .exp-heading{width:220px;height:96px}
.exp-draft .exp-hand.exp-has-new{margin-top:21px}
.zx .exp-draft .exp-card.exp-new-move{overflow:visible}
.exp-new-label,.exp-new-tip{position:absolute;pointer-events:none;text-align:center;font-weight:bold}
.exp-new-label{top:-21px;left:34%;width:32%;height:16px;line-height:16px;background:#70ad50;border:1px solid #b3d579;border-radius:8px;color:white;font-size:12px}
.exp-new-tip{top:-9px;left:44%;width:12%;height:9px;line-height:9px;color:#f7d76b;font-size:9px}
.exp-card-spark{position:absolute;right:3px;top:0;color:#fff5ad;font-size:18px;line-height:19px;pointer-events:none}
.zx .exp-gate-pet{position:absolute;top:118px;left:10px;pointer-events:auto;background:#493a43;border:1px solid #d8b479;border-radius:9px;padding:6px 9px;color:#fff1cc;font-size:13px}
.wlabel.room-gate-label{display:flex;align-items:center;padding:3px 7px;font-size:14px;font-weight:bold;line-height:18px;color:#fff1d2;background:#3b323d;border:1px solid #bc9b72;border-radius:7px}

.zx.exp-signal-wrap{background:rgba(34,24,30,.36);align-items:center;justify-content:center}
.zx canvas.exp-room-signal{width:320px;max-width:96%;height:126px;flex:none}
.exp-rest-card{gap:8px}.rest-row{display:flex;flex-direction:row;justify-content:space-between;align-items:center;color:#624c42;font-size:13px}
.rest-row:first-child b{font-size:19px;color:#493641}.pause-hp-track{width:100%;height:7px;background:#cfc2a7;border-radius:4px}
.pause-hp-fill{display:block;height:7px;background:#7d9c62;border-radius:4px}
.rest-goal{color:#6a5545;font-size:13px;margin-top:4px}
.exp-outcome .zx-outcome-reward{align-items:center;gap:4px;padding:12px}
.exp-outcome .zx-outcome-reward>b{font-size:23px;line-height:28px}
html.zixing .challenge-hud .zx-combat-feed .camp-boss{align-items:center;min-height:41px;padding:4px 7px 4px 4px;gap:8px;border:1px solid #b69362;border-radius:12px;background:#48363c}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-pt{align-self:center;width:31px;height:31px;padding:0;background:transparent;border:0;border-radius:0}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-pt>img,html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-pt>canvas{position:relative;top:0;left:0;width:27px;height:27px}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-body{min-height:31px;height:31px;padding:0}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-head{height:18px;padding-right:50px;align-items:center;gap:5px}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-name{font-size:13px;color:#fff0cd}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-tag{display:flex;background:transparent;color:#ffc67c;font-size:11px}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-bar{height:8px;min-height:8px;left:0;right:0;top:21px;border-radius:4px;background:#2b2228}
html.zixing .challenge-hud .zx-combat-feed .camp-boss:not(.shield):not(.immune) .bb-bar>i{background:linear-gradient(90deg,#b34e49,#f29965);border-radius:4px}
html.zixing .challenge-hud .zx-combat-feed .camp-boss .bb-bar>b{top:-22px;right:1px;color:#ffe3ae;font-size:12px;font-style:normal}
.challenge-hud .challenge-boss-taunt{--paper-text-outline:#152031;align-self:flex-start;max-width:95%;margin:0 0 4px 12px;padding:4px 10px;border:1px solid rgba(255,255,255,.28);border-radius:10px;background:transparent;color:#fff;font-size:15px;font-weight:700;line-height:21px;-webkit-text-stroke:3px var(--paper-text-outline);paint-order:stroke fill;pointer-events:none}
html.zixing .challenge-hud .zx-battle-lane .camp-notices{align-items:center;gap:3px}
html.zixing .challenge-hud .zx-toast-layer .camp-notices>.toast{border-left:0;align-items:center;max-width:95%;min-height:25px;padding:3px 10px;gap:6px;background:#49383e;border:1px solid #aa8c68;border-radius:12px;color:#fff0ce;font-size:12px;line-height:17px}
html.zixing .challenge-hud .camp-notices .toast .zx-note-tab{display:flex;width:5px;height:5px;background:#edc881;border-radius:3px}
.exp-loss .exp-loss-receipt{max-width:300px;padding:16px;gap:11px;background:#f4eadb;border-color:#a88e82}
.exp-loss-progress{display:flex;flex-direction:column;align-items:center;gap:3px}
.exp-loss-progress small,.exp-loss-progress span{font-size:12px;color:#78665f}
.exp-loss-progress b{font-size:21px;line-height:27px;color:#51424d}
.exp-loss-stats{display:flex;flex-direction:row;justify-content:center;gap:22px;font-size:13px;color:#68574f}
.exp-loss .exp-loss-receipt .zx-outcome-reward{padding:7px;gap:2px;background:#e8dccb}
.exp-loss .exp-loss-receipt .zx-outcome-reward>b{font-size:15px;line-height:20px;color:#705846}
.zx img.exp-result-stamp{width:215px;height:132px;object-fit:contain}
.camp-lab-offline{position:absolute;top:40%;width:100%;display:flex;flex-direction:column;align-items:center;color:#655140}
.report-loot{width:100%;display:flex;flex-direction:column;gap:7px}
.report-loot-heading{color:#5a4338;font-size:14px}
.exp-tutorial-summary .exp-title{max-width:7.5em}
.exp-tutorial-rewards .report-item-kind{font-size:10px;line-height:13px;font-weight:bold;color:#805526}
.report-loot-scroll{width:100%;max-height:170px;overflow-y:auto;display:flex;flex-direction:column;gap:4px}
.report-item-row{width:100%;display:flex;flex-direction:row;gap:1%;flex:none}
.report-item{width:24%;display:flex;align-items:center;flex-direction:column;gap:2px}
.report-item-face{position:relative;width:44px;height:42px;align-items:center;justify-content:center;display:flex;background:#e8d8bb;border:1px solid #bfa477;border-radius:7px}
.zx .report-item-art{position:relative;width:29px;height:29px;object-fit:contain}
.report-dust{color:#d39128;font-size:30px;line-height:31px}
.report-item-count{position:absolute;bottom:0;right:0;padding:0 3px;border-radius:4px;background:#604b40;color:#fff2d1;font-size:10px;line-height:13px}
.report-item-name{width:100%;font-size:11px;line-height:15px;color:#533f36;text-align:center;white-space:normal}
.report-loot-empty{display:block;width:100%;text-align:center;color:#7a695c;font-size:13px}
.result-ledger{position:relative;width:96%;max-width:334px;display:flex;flex-direction:column;align-items:center}
.zx .result-ledger-art{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
.exp-outcome .result-ledger .zx-outcome-body{position:relative;width:100%;max-width:100%;padding:18px 21px 20px;gap:10px;background:transparent;border:0;border-radius:0}
.report-loot-title{width:100%;display:flex;flex-direction:row;justify-content:center;align-items:center;gap:8px}
.report-rule{width:20px;height:1px;background:#ae8a57}
.report-item-face{width:49px;height:45px;border:1px solid #ac8c61;background:linear-gradient(#f9edd2,#e7d3ac);border-radius:8px}
.zx .report-item-art{width:32px;height:32px}
.report-item-count{background:#563d36;color:#fff0cc}
.exp-outcome .result-ledger .zx-outcome-metrics{border-bottom:0;padding-bottom:0}
.exp-outcome .result-ledger .zx-outcome-stat{border-radius:6px;background:#e8d6b2}
.exp-loss .result-ledger .exp-loss-progress{gap:2px}
.zx img.exp-loss-stamp{width:205px;height:128px}
.report-battle-line{width:100%;display:flex;flex-direction:row;align-items:center;justify-content:space-around;padding:3px 0 8px;border-bottom:1px solid #c7a875}
.report-fact{display:flex;flex-direction:row;align-items:center;gap:4px}
.report-fact small{font-size:11px;color:#74604d}
.report-fact b{font-size:15px;color:#503b33}
.exp-pause .result-ledger .exp-rest-card{width:100%;background:transparent;border:0;padding:22px 20px 16px;gap:8px}
.exp-panel .exp-footer>button.camp-painted-action{display:flex;align-items:center;justify-content:center;padding:0;border:0;background:transparent;box-shadow:none;min-width:0;width:140px;max-width:46%;height:44px;min-height:44px}
.exp-revive .exp-footer{flex:none;gap:10px}
.exp-panel.exp-revive .exp-footer>button{display:flex;align-items:center;justify-content:center;width:140px;min-width:0;max-width:46%;height:46px;min-height:46px;padding:0 6px;background:#f7e8c8;border:2px solid #7c5937;border-radius:11px;color:#493325;font-size:16px;font-weight:bold}
.exp-panel.exp-revive .exp-footer>button.exp-main{background:#ffd267;color:#493019}
.exp-panel.exp-revive .exp-footer>button:disabled{background:#d1c5ad;color:#51483a;border-color:#897c65;opacity:1}
.zx canvas.camp-action-ink{position:relative;width:100%;height:41px;pointer-events:none}
.zx .camp-compact-action canvas.camp-action-ink{height:34px}
.pause-overview .result-ledger{max-width:300px}
.exp-pause .result-ledger .pause-menu{width:100%;align-items:center;padding:19px 16px 9px;gap:6px;background:transparent;border:0}
.pause-location,.pause-objective{width:100%;text-align:center}
.pause-location{font-size:13px;color:#715642}
.pause-objective{font-size:21px;line-height:28px;color:#49343a}
.pause-overview .pause-menu>button.camp-painted-action{width:140px;height:44px;align-items:center;justify-content:center;display:flex;margin-top:5px;padding:0;background:transparent;border:0;box-shadow:none}
.pause-menu-links{width:100%;display:flex;flex-direction:row;align-items:center;justify-content:center;border-top:1px solid #c2a77f;margin-top:4px}
.pause-overview .pause-menu-link{width:33%;height:42px;min-width:0;min-height:0;display:flex;align-items:center;justify-content:center;padding:0;border:0;box-shadow:none;background:transparent;color:#715743}
.pause-menu-link b{font-size:13px;color:#715743}
.pause-menu-link[data-action="pause-end"] b{color:#a23935}
.exp-pet-result{gap:5px}
.exp-pet-result .exp-heading{width:205px;height:77px;object-fit:contain}
.pet-reveal-stage{width:228px;height:133px;position:relative;display:flex;align-items:center;justify-content:center}
.pet-reveal-light{position:absolute;left:0;top:0;width:228px;height:133px;object-fit:contain}
.pet-reveal-actor{position:relative;width:96px;height:96px}
.exp-pet-result .exp-sub{color:#fff0ca;font-weight:bold;margin-bottom:3px}
.exp-pet-result .result-ledger{width:286px;max-width:95%}
.pet-reveal-content{position:relative;display:flex;flex-direction:column;width:100%;padding:12px 19px 13px}
.pet-reveal-identity{display:flex;align-items:center;flex-direction:row;gap:12px;padding-bottom:7px;border-bottom:1px solid #d8c19b}
.pet-item-icon{width:48px;height:48px;flex:none}
.pet-reveal-identity b{color:#49323a;font-size:20px}
.pet-reveal-content .pet-stats{background:transparent;padding:6px 0 0;gap:3px}
.exp-pet-result .exp-footer{margin-top:6px}
.camp-shop-stock{display:flex;flex-direction:column;overflow-y:auto}
.camp-shop-shelf{position:relative;display:flex;flex-direction:row;justify-content:center;align-items:flex-end;width:100%;padding:0 4% 2px;flex-shrink:0}
.camp-shelf-art{position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none}
.camp-shop-product{position:relative;display:flex;justify-content:center;align-items:center;width:32%;height:96%;border:0;padding:0;margin:0;background:transparent}
/* Thumb controls follow the ultimate's existing anchor. The transparent gaps pass movement through. */
html.zixing .tc .challenge-cast-dock{position:absolute;right:0;top:-117px;width:142px;height:193px;overflow:visible;pointer-events:none}
html.zixing .tc .challenge-cast-dock .zx-skill-slots{position:absolute;top:0;left:0;bottom:auto;width:100%;height:100%;margin:0;padding:0;overflow:visible;pointer-events:none}
html.zixing .tc .challenge-cast-dock .tc-btn{position:absolute;display:flex;justify-content:center;align-items:center;padding:0;margin:0;pointer-events:auto;transform:none;box-shadow:none}
html.zixing .tc .challenge-cast-dock .zx-skill-slot{width:44px;height:44px;min-width:44px;min-height:44px;overflow:visible;border:2px solid #c39353;border-radius:50%;background:#57434b}
html.zixing .tc .challenge-cast-dock .zx-skill-slot.empty,html.zixing .tc .challenge-cast-dock .zx-skill-slot.locked{background:rgba(47,39,48,.76);border-color:#918478}
/* Four 44px buttons, at 60-degree intervals on the ultimate's 83px semicircle. */
html.zixing .tc .manual-skills .challenge-cast-dock{height:275px}
html.zixing .tc .challenge-cast-dock [data-skill-slot="1"]{right:13px;top:47px}
html.zixing .tc .challenge-cast-dock [data-skill-slot="2"]{right:85px;top:88.5px}
html.zixing .tc .challenge-cast-dock [data-skill-slot="3"]{right:85px;top:171.5px}
html.zixing .tc .challenge-cast-dock [data-skill-slot="0"]{right:13px;top:213px;pointer-events:none}
html.zixing .tc.zx-paper-touch .zx-field-controls.manual-skills .zx-field-prompts{margin-top:90px}
html.zixing .tc .challenge-cast-dock .exp-skill-art{width:32px;height:32px;pointer-events:none}
html.zixing .tc .challenge-cast-dock .challenge-empty-mark{width:19px;height:19px;pointer-events:none}
html.zixing .tc .challenge-cast-dock .zx-skill-cooldown{position:absolute;left:0;top:0;width:40px;height:40px;transform:none;pointer-events:none}
html.zixing .tc .challenge-cast-dock .zx-slot-level{position:absolute;right:-1px;bottom:-1px;min-width:14px;height:14px;padding:0 2px;font-size:10px;line-height:14px;text-align:center;border:0;border-radius:5px;background:#594139;color:#fff2cf;pointer-events:none}
html.zixing .tc .challenge-cast-dock .challenge-auto{right:4px;top:3px;width:62px;height:35px;min-height:35px;border-radius:18px;border:2px solid #a99a8a;background:#423944;color:#f1e5d7;font-size:14px;font-weight:bold}
html.zixing .tc .challenge-cast-dock .challenge-auto.enabled{background:#365747;border-color:#a5cb85;color:#e7ffd2}
html.zixing .tc .challenge-cast-dock .filled.on{background:#87633e;border-color:#ffe6a3}
html.zixing .tc .challenge-cast-dock .tc-btn,html.zixing .tc .challenge-cast-dock .tc-btn.enabled,html.zixing .tc .challenge-cast-dock .zx-skill-slot.empty,html.zixing .tc .challenge-cast-dock .zx-skill-slot.locked{background:transparent;border:0}
html.zixing .tc .challenge-cast-dock .challenge-skill-socket{position:absolute;left:0;top:0;width:44px;height:44px;pointer-events:none}
html.zixing .tc .challenge-cast-dock .zx-skill-slot>.exp-skill-art{position:absolute;left:6px;top:6px}
html.zixing .tc .challenge-cast-dock .zx-skill-cooldown{left:2px;top:2px}
html.zixing .tc .challenge-cast-dock .challenge-empty-mark{position:absolute;left:13px;top:12px}
html.zixing .tc .challenge-cast-dock .challenge-empty-hit{display:none}
html.zixing .tc .challenge-cast-dock .challenge-auto-face{width:62px;height:35px;pointer-events:none}
html.zixing .tc .challenge-auto-hint{position:absolute;right:74px;top:8px;display:flex;align-items:center;justify-content:center;width:174px;height:25px;border-radius:7px;background:rgba(35,28,32,.84);color:#fff6df;font-size:12px;white-space:nowrap;pointer-events:none}
html.zixing .tc .challenge-cast-dock .compact-auto .zx-skill-slot{width:20px;height:20px;min-width:20px;min-height:20px;pointer-events:none}
html.zixing .tc .challenge-cast-dock .compact-auto .zx-skill-slot.empty{pointer-events:auto}
/* Keep the compact icons in the same top-to-bottom order as the manual buttons. */
html.zixing .tc .challenge-cast-dock .compact-auto [data-skill-slot="1"]{right:30px;top:88px}
html.zixing .tc .challenge-cast-dock .compact-auto [data-skill-slot="2"]{right:58px;top:103px}
html.zixing .tc .challenge-cast-dock .compact-auto [data-skill-slot="3"]{right:77px;top:133px}
html.zixing .tc .challenge-cast-dock .compact-auto [data-skill-slot="0"]{right:77px;top:164px}
html.zixing .tc .challenge-cast-dock .compact-auto .challenge-skill-socket{width:20px;height:20px;pointer-events:none}
html.zixing .tc .challenge-cast-dock .compact-auto .zx-skill-slot>.exp-skill-art{left:2px;top:2px;width:16px;height:16px}
html.zixing .tc .challenge-cast-dock .compact-auto .zx-skill-cooldown{left:1px;top:1px;width:18px;height:18px}
html.zixing .tc .challenge-cast-dock .compact-auto .challenge-empty-mark,html.zixing .tc .challenge-cast-dock .compact-auto .locked>svg{left:5px;top:5px;width:10px;height:10px;pointer-events:none}
html.zixing .tc .challenge-cast-dock .compact-auto .challenge-empty-hit{display:block;position:absolute;left:-5px;top:-5px;width:30px;height:30px;pointer-events:auto}
html.zixing .tc .challenge-cast-dock .compact-auto .zx-slot-level{display:none}
html.zixing .tc .challenge-cast-dock .challenge-skill-tag{position:absolute;left:7px;top:45px;width:30px;height:13px;pointer-events:none}
html.zixing .tc .challenge-cast-dock .compact-auto .challenge-skill-tag{display:none}
html.zixing .tc .challenge-cast-dock [data-skill-slot="0"] .zx-skill-cooldown{left:0;top:0;width:44px;height:44px}
html.zixing .tc .challenge-cast-dock .compact-auto [data-skill-slot="0"] .zx-skill-cooldown{width:20px;height:20px}

.screen.zx.zx-settings>.pref-body{padding:0;border:0;background:transparent;box-shadow:none;display:flex;overflow:hidden}
.zx-settings .camp-preferences{display:flex;flex-direction:column;gap:0;padding:0 6px;overflow-y:auto}
.zx-settings .camp-preferences .pref-group{margin:3px 0 2px;padding:0 0 0 8px;border-left:3px solid #ad7c40;color:#83603e;font-size:13px;font-weight:800;line-height:18px}
.zx-settings .camp-preferences .zx-setting{padding:7px 0;gap:2px;border:0;border-bottom:1px solid #e0d1bc}
.zx-settings .camp-preferences .zx-setting>.zx-row{display:flex;flex-direction:row;justify-content:space-between;align-items:center;width:100%;min-height:22px}
.zx-settings .camp-preferences .zx-setting b{font-size:15px;color:#4a373b;font-weight:bold}
.zx-settings .camp-preferences .zx-row>.zx-note{font-size:13px;color:#855c31;font-weight:bold}
.zx-settings .camp-preferences .zx-range{height:25px;min-height:25px;margin:0;accent-color:#daa342}
.zx-settings .camp-preferences .pref-group:nth-child(4){margin-top:9px}
.zx-settings .camp-preferences .zx-options{display:flex;flex-direction:row;gap:2px;padding:3px;background:#574956;border-radius:9px}
.zx-settings .camp-preferences .zx-option{width:45px;min-width:0;min-height:30px;height:30px;margin:0;padding:0;border:0;border-radius:7px;background:transparent;color:#fff1dd;font-size:13px;font-weight:bold}
.zx-settings .camp-preferences .zx-option.on{background:#ffd06a;color:#573b24}
.zx-settings .camp-preferences .zx-setting>small{color:#786754;font-size:12px;line-height:17px}
.zx-settings .camp-preferences .pref-quality,.zx-settings .camp-preferences .pref-lock{gap:5px;padding:9px 0}
.zx-settings .camp-preferences .pref-lock{border:0}
.zx-settings .camp-preferences .zx-switch{display:flex;align-items:center;justify-content:flex-start;padding:3px;width:55px;min-width:55px;height:31px;min-height:31px;border:0;border-radius:15px;background:#887c7c}
.zx-settings .camp-preferences .zx-switch.on{justify-content:flex-end;background:#557758}
.zx-settings .camp-preferences .zx-switch i{display:flex;align-items:center;justify-content:center;width:25px;height:25px;border-radius:13px;background:#fff2d7;color:#554337;font-size:12px;font-weight:bold;font-style:normal}
`;
