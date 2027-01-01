function drawView() {
  v.save();landscape(v,480,220);v.fillStyle='#0a151344';v.fillRect(0,0,480,220);
  v.strokeStyle='#96c9a0';v.lineWidth=1;v.beginPath();v.moveTo(228,110);v.lineTo(252,110);v.moveTo(240,98);v.lineTo(240,122);v.stroke();
  v.fillStyle='#a7d4ae';v.font='13px monospace';v.fillText('КАМЕРА · E5',12,20);v.restore();
}
