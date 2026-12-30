window.Comms={
  add(i,message){
    Sim.events.push({time:Math.floor(Sim.time),officer:i,message});
    Sim.reports++;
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
