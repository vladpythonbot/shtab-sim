window.Review={
  init(){
    const dialog=document.getElementById('review');
    document.getElementById('finish').onclick=()=>{
      Sim.running=false;
      document.getElementById('review-text').textContent='Длительность: '+Math.floor(Sim.time)+' с\nДокладов: '+Sim.reports+'\nМеток: '+Sim.marks.length+'\nРешений: '+Sim.events.filter(e=>e.message.includes('подтверждено')).length;
      dialog.showModal();
    };
    document.getElementById('close-review').onclick=()=>dialog.close();
  }
};
