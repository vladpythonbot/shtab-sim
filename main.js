function render() {
  $('clock').textContent=clock();$('battery').textContent=Math.ceil(state.battery)+' с';
  $('phase').textContent=['Совещание штаба','Радиоэфир и специалисты','Разбор смены · '+state.shift][state.phase];
  $('next').textContent=['Начать смену','Завершить смену','Следующая смена'][state.phase];
  const content=$('content');content.replaceChildren();
  const card=(title,body)=>{const el=document.createElement('div');el.className='card';const b=document.createElement('b');b.textContent=title;el.append(b,document.createTextNode(body));content.append(el);};
  if(state.phase===0){
    const select=document.createElement('select');['Удержание контрольного узла E5','Экспедиционный выход к E5'].forEach((s,i)=>select.add(new Option(s,i)));select.value=state.mode;select.onchange=()=>{state.mode=Number(select.value);save();};content.append(select);
    card('Оператор дрона','Для обзора нужны запасные батареи.');
    card('Связист','Предлагаю выделить ресурс на маркеры местности.');
    card('Координатор групп','Оставим резерв энергии для экспедиции.');
    const total=document.createElement('div');total.className='card';total.textContent='Расположите группы перетаскиванием. Клик добавляет отметку.';content.append(total);
  } else if(state.phase===1){
    const names=['Оператор дрона','Связист','Координатор групп'];
    const tasks=[['Смена батареи',20],['Уточнить отчёт',10],['Доставка энергоблоков',25]];
    names.forEach((name,i)=>{
      const el=document.createElement('div');el.className='card';
      const b=document.createElement('b');b.textContent=name;el.append(b);
      const btn=document.createElement('button');btn.dataset.job=i;
      btn.textContent=state.jobs[i]?'Занят · '+state.jobs[i]+' с':tasks[i][0];
      btn.disabled=state.jobs[i]>0;
      btn.onclick=()=>{state.jobs[i]=tasks[i][1];save();render();};
      el.append(btn);content.append(el);
    });
    const wave=document.createElement('canvas');wave.width=320;wave.height=38;wave.id='wave';content.append(wave);
  } else {
    renderReview(card);
  }
  $('mapHint').textContent=state.phase===0?'Перетаскивайте группы · клик — отметка':'Клик по планшету — отметка';
  drawMap();
}
function point(e){const r=terrain.getBoundingClientRect();return {x:((e.clientX-r.left)/r.width*800+800*(zoom-1)/2)/zoom/800,y:((e.clientY-r.top)/r.height*800+800*(zoom-1)/2)/zoom/800};}
terrain.onpointerdown=e=>{const p=point(e);const i=state.phase===0?state.groups.findIndex(g=>Math.hypot(g.x-p.x,g.y-p.y)<.045/zoom):-1;drag={i,p};terrain.setPointerCapture(e.pointerId);};
terrain.onpointermove=e=>{if(drag&&drag.i>=0){const p=point(e);state.groups[drag.i]={x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))};drawMap();}};
terrain.onpointerup=e=>{if(!drag)return;if(drag.i<0){const p=point(e);state.marks.push({...p,time:clock()});}drag=null;save();render();};
terrain.onpointercancel=()=>{drag=null;save();};
document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{zoom=Number(b.dataset.zoom);$('scale').textContent='x'+zoom;drawMap();});
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Продолжить':'Пауза';};
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!['BUTTON','SELECT','INPUT'].includes(document.activeElement.tagName)){e.preventDefault();$('pause').click();}});
$('speed').onclick=()=>{speed=speed===1?2:1;$('speed').textContent='x'+speed;};
$('sound').onclick=toggleSound;
$('next').onclick=()=>{if(state.phase<2)state.phase++;else{state={...defaults(),shift:state.shift+1,trust:state.trust,groups:state.groups,mode:state.mode};}paused=false;$('pause').textContent='Пауза';save();render();};
setInterval(()=>{if(!paused&&state.phase===1){
  state.seconds+=speed;state.battery=Math.max(0,state.battery-speed);
  let completed=false;
  const batteryFinished=state.jobs[0]>0&&state.jobs[0]<=speed;
  state.jobs=state.jobs.map(t=>Math.max(0,t-speed));
  document.querySelectorAll('[data-job]').forEach(b=>{const t=state.jobs[Number(b.dataset.job)];if(t)b.textContent='Занят · '+t+' с';else if(b.disabled){completed=true;}});
  if(batteryFinished)state.battery=150;
  if(completed){render();if(sound&&audioCtx){const o=audioCtx.createOscillator(),g=audioCtx.createGain();g.gain.value=.025;o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.09);}}
  $('clock').textContent=clock();$('battery').textContent=Math.ceil(state.battery)+' с';save();
}},1000);
render();
drawView();
