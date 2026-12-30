window.Comms={
  wall:null,texture:null,feed:null,lastCount:-1,
  initWall(){
    this.wall=document.createElement('canvas');this.wall.width=768;this.wall.height=384;
    this.texture=new THREE.CanvasTexture(this.wall);this.texture.encoding=THREE.sRGBEncoding;
    this.feed=document.getElementById('radio-feed');this.drawWall();return this.texture;
  },
  drawWall(){
    if(!this.wall)return;
    const key=[Math.floor(Sim.time),Sim.signal,Sim.officers.map(o=>o.state).join(',')].join('|');
    if(key===this.wallKey)return;this.wallKey=key;
    const g=this.wall.getContext('2d');g.fillStyle='#20262d';g.fillRect(0,0,768,384);
    g.fillStyle='#d9e2e9';g.font='bold 25px sans-serif';g.fillText('СОСТОЯНИЕ ПОДРАЗДЕЛЕНИЙ',24,40);
    g.font='20px sans-serif';
    ['Отряд 01','Отряд 02','Отряд 03'].forEach((name,i)=>{
      g.fillStyle='#9cb8cf';g.fillText(name,24,82+i*39);
      g.fillStyle='#d9e2e9';g.fillText('На связи',270,82+i*39);
    });
    g.fillText('БК · '+Sim.ammo+'%',24,226);
    g.fillText('РЭБ · '+(100-Sim.signal)+'%',24,263);
    g.fillText('Смена · '+Math.floor(Sim.time/60)+':'+String(Math.floor(Sim.time%60)).padStart(2,'0'),24,300);
    g.fillStyle='#e8bd72';g.fillText('Ожидают решения · '+Sim.officers.filter(o=>o.state!=='ready').length,24,344);
    this.texture.needsUpdate=true;
  },
  add(i,message){
    Sim.events.push({time:Math.floor(Sim.time),officer:i,message});
    Sim.reports++;
    if(this.feed){
      const row=document.createElement('li');row.textContent=message;
      this.feed.prepend(row);while(this.feed.children.length>4)this.feed.lastElementChild.remove();
    }
  },
  show(i){
    Sim.selected=i;
    const o=Sim.officers[i-1];
    document.getElementById('officer-name').textContent=o?o.name:'Старший командир';
    document.getElementById('brief-text').textContent=o?o.report:'Общий вид. Выберите офицера или нажмите на планшет.';
    const box=document.getElementById('directives');box.replaceChildren();
    if(o)o.actions.forEach(action=>{
      const b=document.createElement('button');b.textContent=action;
      b.onclick=()=>{Sim.decide(i,action);this.show(i);};box.append(b);
    });
  }
};
