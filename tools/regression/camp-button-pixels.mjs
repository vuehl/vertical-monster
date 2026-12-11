import assert from 'node:assert/strict';
import sharp from 'sharp';

// Inspect the presented frame. A transparent button can still pass the hit test.
export async function checkGoldButton(page,action){
  const clip=await page.evaluate(key=>{
    const button=inspected.doc.querySelector('[data-action="'+key+'"]');
    const b=button.getBoundingClientRect(),view=inspected.env.entryViewport();
    if(!button.contains(inspected.layout.hit(b.x+b.width/2,b.y+b.height/2)))return null;
    return {x:view.x+b.x,y:view.y+b.y,width:b.width,height:b.height};
  },action);
  assert.ok(clip,action+' must accept a tap at its center');
  const {data,info}=await sharp(await page.screenshot({clip})).removeAlpha().raw().toBuffer({resolveWithObject:true});
  let gold=0,edge=0,letters=0;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
    const i=(y*info.width+x)*info.channels,r=data[i],g=data[i+1],b=data[i+2];
    if(r>230 && g>=170 && g<=230 && b<145)gold++;
    if(r>=75 && r<=120 && g>=45 && g<=85 && b>=28 && b<=62){
      if(y<info.height*.20 || y>info.height*.75)edge++;
      else if(x>info.width*.25 && x<info.width*.75)letters++;
    }
    if(action==='journey' && x>info.width*.25 && x<info.width*.75 && y>info.height*.25 && y<info.height*.72 &&
      r>240 && g>235 && b>205)letters++;
  }
  assert.ok(gold>info.width*info.height*.35 && edge>info.width*.45 && letters>16,
    action+' must show a gold face, dark rim and caption: '+JSON.stringify({gold,edge,letters,width:info.width,height:info.height}));
}
