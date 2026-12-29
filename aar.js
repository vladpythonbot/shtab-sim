window.Review = {
  init(){document.getElementById('finish').onclick=()=>{
    Sim.running=false;
    const out=document.getElementById('review');out.hidden=false;
    out.textContent='Сеанс завершён.\nДокладов: '+Sim.reports+'\nМетки: '+(Sim.marks.map(m=>Sim.sectorAt(m.x,m.y)).join(', ')||'нет');
    Comms.add('Сеанс завершён.');
  }; }
};
