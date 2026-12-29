window.Monitor = {
  draw(){
    const c=document.getElementById('feed'),g=c.getContext('2d');
    g.fillStyle='#263426';g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#52664e';for(let x=0;x<c.width;x+=22){g.beginPath();g.moveTo(x,0);g.lineTo(x,c.height);g.stroke();}
    for(let y=0;y<c.height;y+=22){g.beginPath();g.moveTo(0,y);g.lineTo(c.width,y);g.stroke();}
    g.strokeStyle='#b6d2a6';g.strokeRect(15,15,c.width-30,c.height-30);
    g.fillStyle='#c3d5bb';g.font='16px monospace';g.fillText('ОБЗОР '+Sim.sector,28,40);
    document.getElementById('charge').value=Sim.battery;
    document.getElementById('battery').textContent='Заряд борта · '+Sim.battery+'%';
  },
  init(){
    const select=document.getElementById('sector');
    for(let a=0;a<10;a++)for(let b=1;b<=10;b++){const o=document.createElement('option');o.value=o.textContent=String.fromCharCode(65+a)+b;select.append(o);}
    select.value=Sim.sector;select.onchange=()=>{Sim.sector=select.value;this.draw();};
    document.getElementById('rotate').onclick=()=>{Sim.battery=100;this.draw();Comms.add('Борт заменён.');};this.draw();
  }
};
