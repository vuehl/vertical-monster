export function paintGatePictogram(g){
  g.fillStyle='#ffe35a';g.strokeStyle='#29263a';g.lineWidth=1.3;g.lineJoin='round';
  g.beginPath();g.moveTo(12,2);
  for(const [x,y] of [[21,12],[15,12],[15,22],[9,22],[9,12],[3,12]])g.lineTo(x,y);
  g.closePath();g.fill();g.stroke();
}
