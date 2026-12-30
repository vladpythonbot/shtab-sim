(function(){
  const host=document.getElementById('viewport');
  if(!window.THREE){host.textContent='Three.js недоступен. Проверьте подключение к CDN.';return;}
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x292b2e);
  const camera=new THREE.PerspectiveCamera(65,1,.08,90);
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));
  renderer.outputEncoding=THREE.sRGBEncoding;host.append(renderer.domElement);
  const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,...extra});
  const wall=material(0x626469),dark=material(0x303238),steel=material(0x42464b),
    desk=material(0x34383d),cloth=material(0x51575c),skin=material(0xa78c72),
    black=material(0x202328),trim=material(0x686c70),wood=material(0x594536);
  const box=(parent,w,h,d,x,y,z,mat)=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);parent.add(m);return m;
  };
  const sphere=(parent,r,x,y,z,mat,sx=1,sy=1,sz=1)=>{
    const m=new THREE.Mesh(new THREE.SphereGeometry(r,12,10),mat);
    m.scale.set(sx,sy,sz);m.position.set(x,y,z);parent.add(m);return m;
  };
  const cylinder=(parent,r1,r2,h,x,y,z,mat)=>{
    const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,12),mat);
    m.position.set(x,y,z);parent.add(m);return m;
  };
  scene.background.setHex(0x141210);scene.fog=new THREE.FogExp2(0x141210,.045);
  const pine=material(0x80583a),bark=material(0x60432d),netMat=material(0x49472d);
  const glow=material(0xffdfaa,{emissive:0xffb36b,emissiveIntensity:1.7});
  box(scene,7.8,.2,6.8,0,-.11,0,dark);
  box(scene,7.8,.14,6.8,0,2.69,0,bark);
  box(scene,7.8,2.6,.2,0,1.3,-3.35,bark);
  box(scene,7.8,2.6,.2,0,1.3,3.35,bark);
  for(const x of [-3.85,3.85])box(scene,.2,2.6,6.7,x,1.3,0,bark);
  for(let y=.15;y<2.6;y+=.29){
    const rear=cylinder(scene,.155,.155,7.6,0,y,-3.27,pine);rear.rotation.z=Math.PI/2;
    for(const x of [-3.74,3.74]){
      const log=cylinder(scene,.155,.155,6.5,x,y,0,pine);log.rotation.x=Math.PI/2;
    }
  }
  for(let z=-3.1;z<3.3;z+=.48){
    const log=cylinder(scene,.24,.24,7.6,0,2.72,z,pine);log.rotation.z=Math.PI/2;
  }
  // Sagging net strands and a string of warm LEDs.
  function strand(points,mat,radius){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,24,radius,5,false),mat);
    scene.add(mesh);return curve;
  }
  for(let x=-3.5;x<=3.5;x+=.32)
    strand([[x,2.58,-3.15],[x,2.41,0],[x,2.58,3.15]],netMat,.008);
  for(let z=-3.1;z<=3.1;z+=.32){
    const y=2.57-.12*Math.sin((z+3.1)/6.2*Math.PI);
    strand([[-3.6,2.58,z],[0,y-.05,z],[3.6,2.58,z]],netMat,.008);
  }
  const cable=strand([[-3.55,2.48,-2.9],[0,2.31,-2.9],[3.55,2.48,-2.9]],black,.012);
  for(let i=0;i<=24;i++){
    const p=cable.getPoint(i/24);sphere(scene,.032,p.x,p.y-.035,p.z,glow);
  }
  scene.add(new THREE.AmbientLight(0xffe1c4,.12));
  const stringLight=new THREE.PointLight(0xffb36b,1.1,5,2);
  stringLight.position.set(0,2.27,-2.8);scene.add(stringLight);
  function deskLamp(parent,x,y,z){
    cylinder(parent,.13,.16,.035,x,y+.018,z,black);
    cylinder(parent,.018,.022,.32,x,y+.18,z,steel);
    cylinder(parent,.085,.17,.17,x,y+.39,z,material(0xb98651,{side:THREE.DoubleSide}));
    sphere(parent,.045,x,y+.33,z,glow);
    const light=new THREE.PointLight(0xffb36b,1.25,3.1,2);
    light.position.set(x,y+.28,z);parent.add(light);
  }

  MapView.init();
  MapView.texture=new THREE.CanvasTexture(MapView.canvas);MapView.texture.encoding=THREE.sRGBEncoding;
  const screenMat=new THREE.MeshBasicMaterial({map:MapView.texture,side:THREE.DoubleSide});
  const feed=Uav.init(renderer);
  const statusTexture=Comms.initWall();
  function wallScreen(x,texture){
    box(scene,2.3,1.34,.16,x,1.73,-3.02,black);
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(2.18,1.22),new THREE.MeshBasicMaterial({map:texture}));
    screen.position.set(x,1.73,-2.93);scene.add(screen);
  }
  wallScreen(-2.4,MapView.texture);wallScreen(0,feed);wallScreen(2.4,statusTexture);
  const table=new THREE.Group();scene.add(table);table.position.set(0,0,2.15);table.scale.set(.62,.82,.62);
  box(table,3.8,.16,2.05,0,1.05,0,desk);
  for(const x of [-1.5,1.5])box(table,.22,1,.9,x,.52,0,steel);
  const tabletFrame=box(table,1.65,.08,1.55,0,1.17,0,black);
  const tablet=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.4),screenMat);
  tablet.rotation.x=-Math.PI/2;tablet.position.set(0,1.216,0);table.add(tablet);
  tablet.userData.tablet=true;
  for(const x of [-1.25,1.25]){
    box(table,.36,.08,.55,x,1.17,.05,black);
    for(let k=0;k<4;k++)box(table,.24,.015,.025,x,1.215,-.12+k*.09,trim);
  }
  deskLamp(table,-1.55,1.14,-.62);
  const paper=material(0xbca77c),ink=material(0x786c4d),red=material(0xb8442c,{emissive:0xff321c,emissiveIntensity:1.1});
  const leather=material(0x66533b),enamel=material(0x788071);
  function mug(parent,x,y,z){
    cylinder(parent,.065,.055,.12,x,y+.06,z,enamel);
    cylinder(parent,.052,.052,.005,x,y+.122,z,black);
    const handle=new THREE.Mesh(new THREE.TorusGeometry(.043,.012,6,12),enamel);
    handle.position.set(x+.071,y+.064,z);parent.add(handle);
  }
  function papers(parent,x,y,z){
    for(let k=0;k<4;k++){
      const sheet=box(parent,.27,.008,.22,x,y+.008*k,z,paper);sheet.rotation.y=(k-2)*.055;
    }
    for(let k=0;k<3;k++)box(parent,.15,.002,.006,x,y+.028,z-.06+k*.05,ink);
  }
  function thermos(parent,x,y,z){
    cylinder(parent,.052,.055,.24,x,y+.12,z,steel);
    cylinder(parent,.055,.055,.045,x,y+.25,z,black);
  }
  function telephone(parent,x,y,z){
    box(parent,.27,.085,.21,x,y+.043,z,leather);
    box(parent,.22,.045,.055,x,y+.13,z-.045,black);
    for(const dx of [-.09,.09])box(parent,.055,.055,.075,x+dx,y+.105,z-.045,black);
    cylinder(parent,.045,.045,.012,x,y+.09,z+.05,trim);
    cylinder(parent,.025,.025,.014,x,y+.097,z+.05,black);
  }
  function powerStrip(parent,x,y,z){
    box(parent,.28,.04,.085,x,y+.02,z,trim);
    for(let k=0;k<3;k++)box(parent,.037,.008,.047,x-.09+k*.067,y+.043,z,black);
    sphere(parent,.014,x+.12,y+.046,z,red);
  }
  mug(table,1.55,1.14,-.55);papers(table,1.3,1.14,.6);
  telephone(table,-1.5,1.14,.55);
  const folder=box(table,.48,.055,.36,1.36,1.19,-.1,leather);
  box(table,.27,.006,.095,1.36,1.22,-.1,paper);
  const stamp=document.createElement('canvas');stamp.width=256;stamp.height=64;
  const sg=stamp.getContext('2d');sg.fillStyle='#bca77c';sg.fillRect(0,0,256,64);
  sg.fillStyle='#813c2c';sg.font='bold 25px sans-serif';sg.textAlign='center';sg.textBaseline='middle';sg.fillText('\u0413\u0420\u0418\u0424',128,32);
  const stampMesh=new THREE.Mesh(new THREE.PlaneGeometry(.25,.09),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(stamp)}));
  stampMesh.rotation.x=-Math.PI/2;stampMesh.position.set(1.36,1.225,-.1);table.add(stampMesh);
  // Equipment crates and a small glowing heater along the walls.
  for(const x of [-3.35,3.35])for(const z of [-2.4,-1.55,.2]){
    box(scene,.48,.42,.65,x,.21,z,leather);
    for(const dz of [-.21,.21])box(scene,.49,.035,.045,x,.43,z+dz,steel);
  }
  box(scene,.5,.62,.42,-3.29,.31,2.65,black);
  const ember=material(0xff7e35,{emissive:0xff5319,emissiveIntensity:1.5});
  for(let k=0;k<5;k++)box(scene,.32,.025,.012,-3.29,.15+k*.075,2.868,ember);
  const heat=new THREE.PointLight(0xff823c,1.5,2.8,2);heat.position.set(-3.15,.65,2.7);scene.add(heat);
  const officers=[],pick=[tablet],statuses=[],idle=[];
  const coords=[[-2.25,1.75],[2.25,1.75],[-2.25,0],[2.25,0],[-2.25,-1.75],[2.25,-1.75]];
  function label(text){
    const c=document.createElement('canvas');c.width=512;c.height=80;
    const g=c.getContext('2d');g.fillStyle='rgba(35,28,20,.58)';g.fillRect(0,0,512,80);
    g.font='bold 27px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#dcebd1';g.fillText(text,256,40,490);
    const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false}));
    s.scale.set(1.55,.24,1);return s;
  }
  coords.forEach(([x,z],i)=>{
    const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=Math.PI+Math.sign(x)*.10;scene.add(group);
    group.userData.officer=i+1;officers.push(group);
    box(group,2.15,.13,1.05,0,1.05,.7,desk);
    for(const xx of [-.8,.8])box(group,.12,1,.7,xx,.5,.7,steel);
    box(group,.68,.12,.65,0,.62,-.05,black);
    box(group,.68,.67,.12,0,1,-.36,black);
    const torso=new THREE.Group();group.add(torso);
    cylinder(torso,.28,.34,.67,0,1.19,0,cloth);
    const head=new THREE.Group();head.position.set(0,1.72,.015);group.add(head);
    sphere(head,.22,0,0,0,skin,.88,1.15,.92);
    cylinder(head,.22,.23,.12,0,.17,0,cloth);
    box(head,.36,.045,.19,0,.13,.155,cloth);
    const hands=[];
    for(const sign of [-1,1]){
      const arm=cylinder(group,.105,.085,.48,sign*.32,1.22,.22,cloth);
      arm.rotation.x=-.65;
      const hand=sphere(group,.09,sign*.31,1.07,.43,skin);hands.push(hand);
      box(group,.19,.42,.23,sign*.16,.72,.17,cloth);
    }
    idle.push({torso,head,hands});
    // Coat draped over the chair back.
    box(group,.63,.63,.12,0,1.02,-.43,leather);
    for(const sign of [-1,1]){
      const sleeve=box(group,.16,.47,.15,sign*.34,.88,-.42,leather);sleeve.rotation.z=sign*.15;
    }
    box(group,.67,.035,.23,0,1.14,.53,black);
    for(let k=0;k<4;k++)box(group,.56,.008,.018,0,1.161,.45+k*.048,trim);
    deskLamp(group,-.89,1.115,.85);
    if(i%3===0){thermos(group,.86,1.115,.9);mug(group,.86,1.115,.44);}
    if(i%3===1){papers(group,.82,1.12,.52);powerStrip(group,.77,1.115,1.12);}
    if(i%3===2){telephone(group,.83,1.115,.7);papers(group,-.76,1.12,.43);}
    const monitor=box(group,1.05,.61,.09,0,1.48,1.03,black);
    monitor.rotation.x=-.12;
    if(i===1){
      const screen=new THREE.Mesh(new THREE.PlaneGeometry(.94,.49),new THREE.MeshBasicMaterial({map:feed}));
      screen.position.set(0,1.49,.973);screen.rotation.y=Math.PI;screen.rotation.x=-.12;group.add(screen);
      const overlay=new THREE.Mesh(new THREE.PlaneGeometry(.94,.49),Uav.noise.material);
      overlay.position.copy(screen.position);overlay.position.z-=.007;overlay.rotation.copy(screen.rotation);group.add(overlay);
      const outward=new THREE.Mesh(new THREE.PlaneGeometry(.94,.49),new THREE.MeshBasicMaterial({map:feed}));
      outward.position.set(0,1.49,1.085);outward.rotation.x=-.12;group.add(outward);
      const hud=new THREE.Mesh(new THREE.PlaneGeometry(.94,.49),Uav.noise.material);
      hud.position.set(0,1.49,1.09);hud.rotation.x=-.12;group.add(hud);
    }else{
      const sm=material(0x536f53,{emissive:0x233f29,emissiveIntensity:.6});
      box(group,.9,.45,.012,0,1.48,1.08,sm);
    }
    const indicator=material(0x75b978,{emissive:0x75b978,emissiveIntensity:1.3});
    sphere(group,.095,0,2.15,0,indicator);statuses.push(indicator);
    const tag=label((i+1)+' · '+Sim.officers[i].name);tag.position.set(0,2.23,0);group.add(tag);
    group.traverse(o=>{if(o.isMesh){o.userData.officer=i+1;pick.push(o);}});
  });
  idle.forEach((motion,i)=>{
    const group=officers[i];
    const angleTo=p=>{
      const local=group.worldToLocal(p.clone());
      return Math.max(-.85,Math.min(.85,Math.atan2(local.x,local.z)));
    };
    motion.commanderTurn=angleTo(table.position);
    motion.neighborTurn=angleTo(officers[i^1].position);
  });

  // Fine dust concentrated around the desk lamps.
  const dustPositions=[];
  let seed=37;
  function random(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646;}
  for(const group of officers){
    for(let k=0;k<30;k++){
      const p=group.localToWorld(new THREE.Vector3(-.89+(random()-.5)*.65,1.2+random()*.85,.85+(random()-.5)*.65));
      dustPositions.push(p.x,p.y,p.z);
    }
  }
  const dustGeometry=new THREE.BufferGeometry();
  dustGeometry.setAttribute('position',new THREE.Float32BufferAttribute(dustPositions,3));
  const dust=new THREE.Points(dustGeometry,new THREE.PointsMaterial({color:0xffd6a0,size:.014,transparent:true,opacity:.45,depthWrite:false}));
  scene.add(dust);

  let focus=0;
  const homePos=new THREE.Vector3(0,2.05,3.06),homeTarget=new THREE.Vector3(0,1.48,-1.35);
  camera.position.copy(homePos);
  const look=homeTarget.clone(),desired=new THREE.Vector3(),target=new THREE.Vector3();
  const nav=document.getElementById('positions'),buttons=[];
  const select=i=>{
    focus=i;Comms.show(i);
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
  };
  ['Стол командира',...Sim.officers.map(o=>o.name)].forEach((name,i)=>{
    const b=document.createElement('button');
    if(i){const dot=document.createElement('span');dot.className='dot';b.append(dot);}
    b.append(document.createTextNode(i+' · '+name));b.onclick=()=>select(i);nav.append(b);buttons.push(b);
  });
  select(0);Review.init();
  window.addEventListener('keydown',e=>{
    if(document.getElementById('review').open)return;
    if(/^[0-6]$/.test(e.key))select(Number(e.key));
    if(e.key==='Escape')select(0);
  });
  const canvas=renderer.domElement,ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
  canvas.addEventListener('click',e=>{
    if(e.button!==0)return;
    const r=canvas.getBoundingClientRect();
    pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
    ray.setFromCamera(pointer,camera);
    const hits=ray.intersectObjects(pick,false);
    if(!hits.length)return;
    const hit=hits[0];
    if(hit.object.userData.tablet&&hit.uv){select(0);MapView.click(hit.uv.x,hit.uv.y);}
    else if(hit.object.userData.officer)select(hit.object.userData.officer);
  });
  const resize=()=>{
    const w=host.clientWidth,h=host.clientHeight;
    camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();renderer.setSize(w,h);
  };
  window.addEventListener('resize',resize);resize();
  let last=performance.now(),lastFeed=-1,lastMap=-1;
  const base=new THREE.Vector3(),dir=new THREE.Vector3();
  function frame(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;Sim.advance(dt);
    const t=Sim.time,crisis=Sim.officers.some(o=>o.state==='crisis');
    if(focus){
      const g=officers[focus-1];g.getWorldPosition(base);
      target.set(base.x,1.55,base.z);
      dir.set(-Math.sign(base.x)*1.15,.42,.85);
      desired.copy(target).add(dir);
      desired.z=Math.max(-3,Math.min(3.05,desired.z));
    }else{desired.copy(homePos);target.copy(homeTarget);}

    const a=1-Math.exp(-dt*5);
    camera.position.lerp(desired,a);look.lerp(target,a);
    camera.lookAt(look);
    if(Sim.shakeUntil>t){
      const strength=.035*(Sim.shakeUntil-t)/.8;
      camera.position.x+=Math.sin(t*67)*strength;
      camera.position.y+=Math.cos(t*79)*strength*.65;
    }
    Sim.officers.forEach((o,i)=>{
      const motion=idle[i],phase=t*1.8+i*1.7;
      motion.torso.scale.y=1+Math.sin(phase)*.009;
      const glance=Math.pow(Math.max(0,Math.sin(t*.48+i*1.9)),12);
      const turn=Math.sin(t*.24+i)>0?motion.commanderTurn:motion.neighborTurn;
      motion.head.rotation.y=glance*turn+Math.sin(phase*.6)*.035;
      motion.head.rotation.x=.08+Math.sin(phase*.7)*.025;
      motion.hands.forEach((hand,k)=>{
        hand.position.y=1.07+Math.max(0,Math.sin(phase*3+k*2))*.025;
        hand.position.z=.43+Math.sin(phase*2+k)*.022;
      });
      const color=o.state==='crisis'?0xec6961:o.state==='wait'?0xe9be60:0x78bc79;
      statuses[i].color.setHex(color);statuses[i].emissive.setHex(color);
      buttons[i+1].querySelector('.dot').className='dot '+o.state;
    });
    dust.position.y=Math.sin(t*.45)*.035;dust.position.x=Math.sin(t*.32)*.045;
    if(t-lastMap>.5||lastMap<0){MapView.draw();lastMap=t;}
    if(t-lastFeed>.15||lastFeed<0){Uav.update(renderer);lastFeed=t;}
    document.getElementById('clock').textContent=new Date().toLocaleTimeString('ru-RU')+' · смена '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    Comms.drawWall();
    renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

