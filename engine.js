window.Sim={
  time:0, running:true, reports:0, selected:0, marks:[], sector:'E5', thermal:false,
  officers:[
    {name:'Начальник штаба',state:'ready',report:'Координация в штатном режиме.',actions:['Подтвердить сводку','Запросить обновление']},
    {name:'Офицер разведки / БПЛА',state:'wait',report:'Требуется подтверждение сектора наблюдения.',actions:['Сменить сектор','Заменить батарею','Тепловизор']},
    {name:'Офицер поддержки',state:'ready',report:'Пункт поддержки готов к докладу.',actions:['Подтвердить готовность','Запросить сводку']},
    {name:'Начальник связи и РЭБ',state:'ready',report:'Связь устойчива.',actions:['Сменить канал','Проверить связь']},
    {name:'Начальник тыла / БК',state:'ready',report:'Снабжение ожидает разрешения.',actions:['Разрешить рейс','Отложить рейс']},
    {name:'Офицер эвакуации',state:'ready',report:'Эвакуационная группа на связи.',actions:['Разрешить рейс','Отложить рейс']}
  ],
  events:[], battery:100, channel:1, signal:100, observedUntil:0,
  sectorAt(x,y){return String.fromCharCode(65+Math.min(9,Math.max(0,Math.floor(x*10))))+(1+Math.min(9,Math.max(0,Math.floor(y*10))));},
  advance(dt){
    if(!this.running)return;
    const before=Math.floor(this.time/25);this.time+=dt;
    if(Math.floor(this.time/25)>before){
      const i=1+Math.floor(this.time/25)%6, o=this.officers[i-1];
      o.state=i===4?'crisis':'wait';
      o.report=i===4?'Нестабильный сигнал. Требуется смена канала.':'Поступило новое решение на утверждение.';
      if(i===4)this.signal=35;
      Comms.add(i,o.report);
    }
    this.battery=Math.max(0,100-Math.floor((this.time-(this.timeBatteryReset||0))/3));
  },
  decide(i,action){
    const o=this.officers[i-1];if(!o)return;
    if(action==='Сменить сектор'){
      
      this.sector=this.sector==='E5'?'F5':'E5';
    }
    if(action==='Заменить батарею')this.timeBatteryReset=this.time;
    if(action==='Тепловизор')this.thermal=!this.thermal;
    if(action==='Сменить канал'){this.channel=this.channel%3+1;this.signal=100;}
    if(i===2)this.observedUntil=this.time+20;
    o.state='ready';o.report=action+' · подтверждено.';
    Comms.add(i,o.report);
  },
  visibleRed(){return this.sector==='E5' && this.time<this.observedUntil;}
};

