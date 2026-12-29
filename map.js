window.MapView = {
  draw(){
    const c=document.getElementById('map'), g=c.getContext('2d'), n=c.width;
    g.fillStyle='#293828';g.fillRect(0,0,n,n);
    g.fillStyle='#1b3021';
    for(let i=0;i<65;i++){let x=(i*79%240),y=(i*47%220);g.beginPath();g.arc(x,y,18,0,Math.PI*2);g.fill();}
    g.strokeStyle='#59604a';g.lineWidth=12;g.beginPath();g.moveTo(0,n*.6);g.lineTo(n,n*.42);g.moveTo(n*.48,0);g.lineTo(n*.55,n);g.stroke();
    g.fillStyle='#555747';for(let i=0;i<18;i++)g.fillRect(n*.65+(i%6)*19,n*.65+Math.floor(i/6)*22,13,15);
    g.lineWidth=1;g.strokeStyle='#58664f';g.fillStyle='#b9c7af';g.font='14px monospace';
    for(let i=0;i<=10;i++){let p=i*n/10;g.beginPath();g.moveTo(p,0);g.lineTo(p,n);g.moveTo(0,p);g.lineTo(n,p);g.stroke();if(i<10){g.fillText(String.fromCharCode(65+i),p+4,16);g.fillText(String(i+1),4,p+32);}}
    const dot=(x,y,label,color)=>{g.fillStyle=color;g.beginPath();g.arc(x*n,y*n,6,0,Math.PI*2);g.fill();g.font='14px system-ui';g.fillText(label,x*n+10,y*n-8);};
    Sim.sites.forEach(s=>dot(s.x,s.y,s.name,'#a7cc9c'));
    Sim.marks.forEach(s=>dot(s.x,s.y,'Метка','#e7c77b'));
  },
  init(){
    let placing=false;const c=document.getElementById('map');
    document.getElementById('mark').onclick=()=>{placing=true;document.getElementById('hint').textContent='Нажмите на карту для метки.';};
    c.onclick=e=>{if(!placing)return;const r=c.getBoundingClientRect();Sim.marks.push({x:Math.min(.999,(e.clientX-r.left)/r.width),y:Math.min(.999,(e.clientY-r.top)/r.height)});placing=false;document.getElementById('hint').textContent='Метка добавлена.';this.draw();};
    document.getElementById('clear').onclick=()=>{Sim.marks=[];this.draw();};this.draw();
  }
};
