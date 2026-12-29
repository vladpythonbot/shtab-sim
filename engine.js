window.Sim = {
  started: Date.now(), sector: 'E5', marks: [], running: true, battery: 100, reports: 0,
  sectorAt(x,y){return String.fromCharCode(65+Math.min(9,Math.max(0,Math.floor(x*10))))+(1+Math.min(9,Math.max(0,Math.floor(y*10))));},
  elapsed(){return Math.floor((Date.now()-this.started)/1000);},
  sites: [{x:.22,y:.32,name:'Пункт 1'},{x:.65,y:.48,name:'Пункт 2'},{x:.43,y:.78,name:'Пункт 3'}]
};
