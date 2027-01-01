const hills=[[.24,.34,.20],[.73,.27,.18],[.62,.76,.19]];
function tree(c,x,y,r) {
  c.fillStyle='#080c0a70';c.beginPath();c.ellipse(x+r*.9,y+r*.7,r*1.7,r*.55,.6,0,Math.PI*2);c.fill();
  c.fillStyle='#354936';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  c.fillStyle='#506146';c.beginPath();c.arc(x-r*.25,y-r*.28,r*.62,0,Math.PI*2);c.fill();
}
function landscape(c,w,h) {
  c.fillStyle='#232b25';c.fillRect(0,0,w,h);
  for(const [x,y,r] of hills) {
    const g=c.createRadialGradient(x*w-r*w*.3,y*h-r*h*.3,0,x*w,y*h,r*w*1.55);
    g.addColorStop(0,'#50513a');g.addColorStop(.55,'#343a2b');g.addColorStop(1,'#232b2500');c.fillStyle=g;c.fillRect(0,0,w,h);
    c.strokeStyle='#9c89574d';c.lineWidth=Math.max(1,w/800);
    for(let j=1;j<=6;j++){c.beginPath();for(let k=0;k<=90;k++){const a=k/90*Math.PI*2,rr=r*j/6*(1+.08*Math.sin(a*3+j*.4));const xx=(x+Math.cos(a)*rr)*w,yy=(y+Math.sin(a)*rr*.84)*h;k?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.stroke();}
  }
  c.strokeStyle='#647275';c.lineWidth=w*.009;c.beginPath();c.moveTo(w*.04,h*.89);c.bezierCurveTo(w*.32,h*.68,w*.65,h*.30,w*.94,h*.12);c.stroke();
  c.strokeStyle='#89949455';c.lineWidth=w*.002;c.stroke();
  for(let i=0;i<65;i++){const x=.08+i*.013, y=.53+.25*x+.025*Math.sin(i*2.4);if(i%7!==0)tree(c,x*w,y*h,w*.0055);}
  c.strokeStyle='#b5a78020';c.lineWidth=1;
  for(let i=1;i<12;i++){c.beginPath();c.moveTo(w*i/12,0);c.lineTo(w*i/12,h);c.moveTo(0,h*i/12);c.lineTo(w,h*i/12);c.stroke();}
}
const base=document.createElement('canvas');base.width=base.height=800;landscape(base.getContext('2d'),800,800);
function drawMap() {
  ctx.save();ctx.scale(zoom,zoom);const off=(zoom-1)/2;ctx.translate(-800*off/zoom,-800*off/zoom);
  ctx.drawImage(base,0,0);
  ctx.font='16px system-ui';ctx.fillStyle='#c3b18a';
  hills.forEach(([x,y],i)=>ctx.fillText('Ориентир '+(i+1),x*800,y*800-24));
  ctx.fillText('E5',540,410);
  const r=70;ctx.fillStyle='#93cf8f19';ctx.strokeStyle='#8daf7855';ctx.beginPath();ctx.arc(400,400,r,0,Math.PI*2);ctx.fill();ctx.stroke();
  state.groups.forEach((g,i)=>{const x=g.x*800,y=g.y*800;ctx.fillStyle='#316b9b';ctx.strokeStyle='#b1ddf3';ctx.lineWidth=2;ctx.fillRect(x-14,y-11,28,22);ctx.strokeRect(x-14,y-11,28,22);ctx.beginPath();ctx.moveTo(x-9,y-7);ctx.lineTo(x+9,y+7);ctx.moveTo(x+9,y-7);ctx.lineTo(x-9,y+7);ctx.stroke();ctx.fillStyle='#e0d5bc';ctx.fillText('Группа '+(i+1),x-32,y+30);});
  state.marks.forEach(m=>{ctx.strokeStyle='#e9be64';ctx.lineWidth=2;ctx.beginPath();ctx.arc(m.x*800,m.y*800,12,0,Math.PI*2);ctx.stroke();});
  ctx.restore();
}
