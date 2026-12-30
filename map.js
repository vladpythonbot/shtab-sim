window.MapView={
  canvas:null,texture:null,placing:false,
  init(){
    this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=768;
    this.draw();
  },
  draw(){
    const g=this.canvas.getContext('2d'),n=768;
    g.fillStyle='#67726b';g.fillRect(0,0,n,n);
    g.strokeStyle='#56635b';g.lineWidth=2;
    for(let k=0;k<35;k++){
      g.beginPath();
      for(let x=0;x<=n;x+=6){
        const y=k*26-50+19*Math.sin(x/85+k*.22)+8*Math.cos(x/42+k*.15);
        if(x===0)g.moveTo(x,y);else g.lineTo(x,y);
      }g.stroke();
    }
    const forests=[[100,150,95,38],[530,180,110,48],[170,530,125,45],[600,610,100,40]];
    forests.forEach(([x,y,a,b])=>{
      g.fillStyle='#36563c';
      for(let i=0;i<150;i++){
        const t=i*2.39996,r=Math.sqrt(i/150);
        g.beginPath();g.arc(x+Math.cos(t)*a*r,y+Math.sin(t)*b*r,4+i%3,0,Math.PI*2);g.fill();
      }
    });
    const roads=()=>{g.beginPath();g.moveTo(0,440);g.lineTo(768,330);g.moveTo(365,0);g.lineTo(410,768);};
    roads();g.strokeStyle='#505749';g.lineWidth=17;g.stroke();
    roads();g.strokeStyle='#aaa88a';g.lineWidth=9;g.stroke();
    g.strokeStyle='#46594088';g.lineWidth=1;
    for(let i=0;i<=10;i++){let p=i*n/10;g.beginPath();g.moveTo(p,0);g.lineTo(p,n);g.moveTo(0,p);g.lineTo(n,p);g.stroke();}
    g.font='bold 17px monospace';g.fillStyle='#e1e8ce';
    for(let i=0;i<10;i++){g.fillText(String.fromCharCode(65+i),i*n/10+5,20);g.fillText(String(i+1),5,i*n/10+39);}
    [[.22,.32],[.65,.48],[.43,.78]].forEach(([x,y])=>this.symbol(g,x*n,y*n,'#277cb7'));
    if(Sim.visibleRed())this.symbol(g,.488*n,.445*n,'#a9453e');
    Sim.marks.forEach(m=>{
      const x=m.x*n,y=m.y*n;g.fillStyle='#f4cf73';g.beginPath();g.moveTo(x,y-10);g.lineTo(x+10,y);g.lineTo(x,y+10);g.lineTo(x-10,y);g.closePath();g.fill();
    });
    if(this.texture)this.texture.needsUpdate=true;
  },
  symbol(g,x,y,color){
    g.fillStyle=color;g.strokeStyle='#dfebd9';g.lineWidth=2;g.fillRect(x-17,y-11,34,22);g.strokeRect(x-17,y-11,34,22);
    g.beginPath();g.moveTo(x-12,y-7);g.lineTo(x+12,y+7);g.moveTo(x+12,y-7);g.lineTo(x-12,y+7);g.stroke();
  },
  click(u,v){
    const x=Math.min(.999,Math.max(0,u)),y=Math.min(.999,Math.max(0,1-v));
    if(!Sim.running)return;
    Sim.marks.push({x,y});this.draw();
    document.getElementById('brief-text').textContent='Метка добавлена · '+Sim.sectorAt(x,y);
  }
};

