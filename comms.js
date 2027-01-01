function animate(){
  const wave=$('wave');
  if(wave){const c=wave.getContext('2d');c.fillStyle='#172019';c.fillRect(0,0,320,38);c.strokeStyle='#77bf92';c.beginPath();for(let x=0;x<320;x++){const y=19+8*Math.sin(x*.14+state.seconds)+3*Math.sin(x*.39);x?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
