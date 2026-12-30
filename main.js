(function(){
  const host=document.getElementById('viewport');
  if(!window.THREE){host.textContent='Three.js недоступен. Проверьте подключение к CDN.';return;}
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x151d18);
  scene.fog=new THREE.FogExp2(0x151d18,.022);
  const camera=new THREE.PerspectiveCamera(65,1,.08,90);
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));
  renderer.outputEncoding=THREE.sRGBEncoding;host.append(renderer.domElement);
  const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,...extra});
  const wall=material(0x424b42),dark=material(0x242d27),steel=material(0x535e53),
    desk=material(0x414b3c),cloth=material(0x505d46),skin=material(0xa78c72),
    black=material(0x202920),trim=material(0x69755e);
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
  box(scene,25,.25,24,0,-.14,0,dark);
  box(scene,25,.2,24,0,6,0,wall);
  box(scene,25,6,.3,0,3,-11,wall);
  box(scene,.3,6,24,-12,3,0,wall);box(scene,.3,6,24,12,3,0,wall);
  for(let x=-11;x<=11;x+=2){
    box(scene,.045,.012,23,x,.002,0,steel);
    box(scene,1.87,4.9,.12,x,2.8,-10.75,dark);
    box(scene,.13,5.8,.32,x-1,3,-10.6,steel);
  }
  for(let z=-10;z<12;z+=2){
    box(scene,24,.012,.045,0,.005,z,steel);
    for(const x of [-11.8,11.8])box(scene,.32,5.8,.18,x,3,z,steel);
    if(z%4===0)box(scene,24,.22,.22,0,5.7,z,steel);
  }
  const pipe= cylinder(scene,.12,.12,23,0,5.55,0,steel);
  pipe.rotation.x=Math.PI/2;pipe.position.x=-10.8;
  const fixtures=[];
  const glow=material(0xabc799,{emissive:0x94b980,emissiveIntensity:1.4});
  for(const x of [-7,0,7])for(const z of [-6,1,8]){
    box(scene,1.8,.1,.38,x,5.76,z,black);
    box(scene,1.55,.035,.24,x,5.69,z,glow);
    const l=new THREE.PointLight(0xc4dfb8,1.3,10,2);l.position.set(x,5.4,z);scene.add(l);fixtures.push(l);
  }
  scene.add(new THREE.HemisphereLight(0xc8dbc2,0x586451,1.05));
  const fill=new THREE.DirectionalLight(0xd7e5cb,.7);fill.position.set(0,5,7);scene.add(fill);

  MapView.init();
  MapView.texture=new THREE.CanvasTexture(MapView.canvas);MapView.texture.encoding=THREE.sRGBEncoding;
  const screenMat=new THREE.MeshBasicMaterial({map:MapView.texture,side:THREE.DoubleSide});
  const table=new THREE.Group();scene.add(table);table.position.set(0,.18,5.1);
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
  const feed=Uav.init(renderer);
  const officers=[],pick=[tablet],statuses=[];
  const coords=[[-1.65,-2.7],[-5,-1.1],[1.65,-2.7],[5,-1.1],[-8,1.2],[8,1.2]];
  function label(text){
    const c=document.createElement('canvas');c.width=512;c.height=80;
    const g=c.getContext('2d');g.fillStyle='rgba(20,30,22,.88)';g.fillRect(0,0,512,80);
    g.font='bold 27px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#dcebd1';g.fillText(text,256,40,490);
    const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false}));
    s.scale.set(2.5,.39,1);return s;
  }
  coords.forEach(([x,z],i)=>{
    const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=Math.atan2(-x,8-z)*.65;scene.add(group);
    group.userData.officer=i+1;officers.push(group);
    box(group,2.15,.13,1.05,0,1.05,.7,desk);
    for(const xx of [-.8,.8])box(group,.12,1,.7,xx,.5,.7,steel);
    box(group,.68,.12,.65,0,.62,-.05,black);
    box(group,.68,.67,.12,0,1,-.36,black);
    const body=cylinder(group,.28,.34,.67,0,1.19,0,cloth);
    sphere(group,.22,0,1.72,.015,skin,.88,1.15,.92);
    cylinder(group,.22,.23,.12,0,1.89,.01,cloth);
    box(group,.36,.045,.19,0,1.85,.17,cloth);
    for(const sign of [-1,1]){
      const arm=cylinder(group,.105,.085,.48,sign*.32,1.22,.22,cloth);
      arm.rotation.x=-.65;
      sphere(group,.09,sign*.31,1.07,.43,skin);
      box(group,.19,.42,.23,sign*.16,.72,.17,cloth);
    }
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
    const tag=label((i+1)+' · '+Sim.officers[i].name);tag.position.set(0,2.48,0);group.add(tag);
    group.traverse(o=>{if(o.isMesh){o.userData.officer=i+1;pick.push(o);}});
  });

  let focus=0,drag=null,yaw=0,pitch=0,noticeTimer=0;
  const homePos=new THREE.Vector3(0,2.35,8.25),homeTarget=new THREE.Vector3(0,1.75,-1.1);
  camera.position.copy(homePos);
  const look=homeTarget.clone(),desired=new THREE.Vector3(),target=new THREE.Vector3();
  const nav=document.getElementById('positions'),buttons=[];
  const select=i=>{
    focus=i;yaw=0;pitch=0;Comms.show(i);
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
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(e.button===2){drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return;
    yaw-= (e.clientX-drag.x)*.004;pitch=Math.max(-.65,Math.min(.65,pitch+(e.clientY-drag.y)*.004));
    drag={x:e.clientX,y:e.clientY};
  });
  const endDrag=()=>{drag=null;};
  canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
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
      dir.set(-base.x*.13,.28,1).normalize().multiplyScalar(3.05);
      desired.copy(target).add(dir);
    }else{desired.copy(homePos);target.copy(homeTarget);}

    const a=1-Math.exp(-dt*5);
    camera.position.lerp(desired,a);look.lerp(target,a);
    camera.position.x+=Math.sin(now*.009)*.003;
    camera.position.y+=Math.cos(now*.012)*.002;
    camera.lookAt(look);
    camera.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch,yaw,0, "YXZ")));
    fixtures.forEach((l,i)=>l.intensity=crisis&&Math.sin(now*.017+i)>0.75?.45:1.3);
    Sim.officers.forEach((o,i)=>{
      const color=o.state==='crisis'?0xec6961:o.state==='wait'?0xe9be60:0x78bc79;
      statuses[i].color.setHex(color);statuses[i].emissive.setHex(color);
      buttons[i+1].querySelector('.dot').className='dot '+o.state;
    });
    if(t-lastMap>.5||lastMap<0){MapView.draw();lastMap=t;}
    if(t-lastFeed>.15||lastFeed<0){Uav.update(renderer);lastFeed=t;}
    document.getElementById('clock').textContent=new Date().toLocaleTimeString('ru-RU')+' · смена '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

