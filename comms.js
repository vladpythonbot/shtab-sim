window.Comms = {
  add(message){
    const row=document.createElement('div');row.className='entry';
    const t=document.createElement('time');t.textContent=new Date().toLocaleTimeString('ru-RU')+' ';
    row.append(t,document.createTextNode(message));const log=document.getElementById('log');log.prepend(row);
  },
  tick(){
    const s=Sim.sites[Sim.reports%Sim.sites.length];Sim.reports++;
    this.add(s.name+': обзор сектора '+Sim.sectorAt(s.x,s.y)+' завершён.');
  }
};
