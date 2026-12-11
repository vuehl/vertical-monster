import {w as Color} from '../vendor/three-DmSYIDKK.js';

export function applyPaperDaylight(run){
  const r=run.r;
  r.setSky(0x172c50,0x263b5b,0x36596c,220,400,1,0xffd79d,0x334753);
  r.sky.visible=false;if(!r.scene.background?.isColor)r.scene.background=new Color();r.scene.background.set(0x30465d);
  r.setSun([-50,85,38],.8,0xffedcf,0,0);r.sun.color.set(0xffedcf);r.sun.intensity=2.8;
  r.hemi.color.set(0xb4c9ed);r.hemi.groundColor.set(0x485c8e);r.hemi.intensity=.48;
  r.shared.uLight.value.setRGB(1,1,1);r.shared.uWind.value=0;
  r.setAtmos(1,1,1,0,.02);r.grade.uniforms.get('uAmount').value=.025;
  r.renderer.toneMapping=0;r.renderer.toneMappingExposure=1;
  if(run.terrain)run.terrain.workshopLighting='daylight';
}
