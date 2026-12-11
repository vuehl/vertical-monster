import {loadingBackdropColor} from './menu-scene.js';

// Drawn only while crossing the camp gate. All geometry shares the portal's vanishing point.
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};

export function paintGatePassage(c,layout,desk,magic,actor,heroSize,t,clock){
  const {width:w,height:h,scale,cx,floorY}=layout,gy=layout.y+685*scale;
  const jump=smooth((t-.13)/.45),dive=clamp((t-.42)/.58);
  const zoom=1+.11*smooth(t/.44)+8*dive*dive;
  const viewY=gy+(floorY-gy)*.52*smooth((t-.43)/.51);
  c.save();c.translate(cx,viewY);c.scale(zoom,zoom);c.translate(-cx,-gy);
  c.drawImage(desk,layout.x,layout.y,w,h);
  const {canvas,crop}=magic.draw(clock);
  c.drawImage(canvas,layout.x+crop.x*scale,layout.y+crop.y*scale,crop.width*scale,crop.height*scale);
  // The pulse stays on the floor as the hero springs up and leaves it behind.
  const pulse=clamp(t/.45);
  if(pulse<1){
    c.save();c.translate(cx,floorY);c.scale(1,.25);
    c.beginPath();c.arc(0,0,scale*(78+285*pulse),0,Math.PI*2);
    c.lineWidth=scale*(6-3*pulse);c.strokeStyle='rgba(255,222,255,'+Math.sin(Math.PI*pulse)*.88+')';c.stroke();c.restore();
  }
  if(actor&&jump<1){
    const lift=Math.sin(Math.PI*jump),crouch=Math.sin(Math.PI*clamp(t/.18));
    const side=heroSize*1.6*(1-.91*jump),ax=cx+lift*scale*34;
    const ay=(floorY-heroSize*.35)*(1-jump)+gy*jump-lift*heroSize*.39+crouch*heroSize*.04;
    c.save();c.translate(ax,ay);c.rotate(-.17*lift);
    c.scale(1+.11*crouch-.10*lift,1-.13*crouch+.14*lift);
    c.globalAlpha=1-smooth((jump-.82)/.18);c.drawImage(actor,-side/2,-side/2,side,side);c.restore();
  }
  c.restore();
  const rush=clamp((t-.48)/.52);
  if(!rush)return;
  // Keep the tunnel in screen space so nearby streaks remain sharp as the painted gate passes the camera.
  const unit=scale*zoom,mouth=105*unit;
  c.save();c.translate(cx,viewY);c.scale(1,1.21);
  c.beginPath();c.arc(0,0,mouth*1.35,0,Math.PI*2);c.clip();
  const depth=c.createRadialGradient(0,0,0,0,0,mouth*1.35);
  depth.addColorStop(0,'#100a28');depth.addColorStop(.28,'#241038');
  depth.addColorStop(.63,'#4f227c');depth.addColorStop(1,'rgba(88,38,138,0)');
  c.globalAlpha=smooth(rush/.55);c.fillStyle=depth;c.fillRect(-mouth*1.35,-mouth*1.35,mouth*2.7,mouth*2.7);
  const intensity=Math.sin(Math.PI*rush)**.7;
  for(let i=0;i<42;i++){
    const z=(i*.618034+rush*(.65+i%4*.09))%1,angle=i*2.39996+rush*.72+z*.33;
    const r=scale*(16+640*z*z),tail=r*(.83-.22*z);
    c.globalAlpha=intensity*(.28+.69*z)*Math.sin(Math.PI*z);
    c.strokeStyle=['#daa4ff','#9357e3','#ffe2f1'][i%3];c.lineWidth=scale*(1+5*z*z);
    c.beginPath();c.moveTo(Math.cos(angle-.055)*tail,Math.sin(angle-.055)*tail);
    c.quadraticCurveTo(Math.cos(angle-.018)*(r+tail)/2,Math.sin(angle-.018)*(r+tail)/2,Math.cos(angle)*r,Math.sin(angle)*r);c.stroke();
  }
  const exit=smooth((rush-.43)/.57);
  if(exit>0){
    // Daylight appears in the vanishing point before it fills the loading scene.
    const radius=mouth*(.08+2.6*exit*exit);
    const daylight=c.createRadialGradient(0,0,0,0,0,radius);
    daylight.addColorStop(0,loadingBackdropColor);daylight.addColorStop(.46,'#a5dfef');
    daylight.addColorStop(.77,'rgba(172,171,241,.64)');daylight.addColorStop(1,'rgba(166,138,222,0)');
    c.globalAlpha=exit;c.fillStyle=daylight;c.fillRect(-radius,-radius,2*radius,2*radius);
  }
  c.restore();
}
