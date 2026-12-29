MapView.init();Monitor.init();Review.init();
document.getElementById('staff').textContent='Связист · Пилот · Координатор · Старшина';
document.getElementById('report').onclick=()=>Comms.tick();
function refresh(){
  document.getElementById('clock').textContent=new Date().toLocaleTimeString('ru-RU');
  document.getElementById('phase').textContent='Фаза сеанса · '+(Math.floor(Sim.elapsed()/60)%2?'Сумерки':'День');
}
refresh();Comms.tick();
setInterval(()=>{refresh();if(Sim.running&&Sim.elapsed()%10===0){Sim.battery=Math.max(0,Sim.battery-1);Monitor.draw();Comms.tick();}},1000);
