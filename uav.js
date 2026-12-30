window.Uav={
  scene:null,camera:null,target:null,noise:null,red:null,ground:null,materials:[],
  height(x,z){return 9*Math.sin(x*.018)*Math.cos(z*.014)+5*Math.sin(z*.027+x*.009);},
  init(renderer){
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x849887);
    this.scene.fog=new THREE.FogExp2(0x849887,.0025);
    this.camera=new THREE.PerspectiveCamera(50,16/9,1,1500);
    this.target=new THREE.WebGLRenderTarget(640,360);
    const geo=new THREE.PlaneGeometry(1000,1000,100,100);geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,this.height(pos.getX(i),pos.getZ(i)));
    geo.computeVertexNormals();
    const mat=new THREE.MeshLambertMaterial({color:0x78885e});
    this.ground=new THREE.Mesh(geo,mat);this.scene.add(this.ground);this.materials.push([mat,0x78885e,0x444444]);
    this.scene.add(new THREE.AmbientLight(0xd5e4d0,.85));
    const sun=new THREE.DirectionalLight(0xffe4bd,1);sun.position.set(100,230,80);this.scene.add(sun);
    const roadMat=new THREE.MeshLambertMaterial({color:0x77766a,side:THREE.DoubleSide});
    this.materials.push([roadMat,0x77766a,0x777777]);
    const ribbon=(point)=>{
      const vertices=[],indices=[];
      for(let i=0;i<=100;i++){
        const [x,z,dx,dz]=point(i/100);
        for(const s of [-1,1]){
          const xx=x+dx*s,zz=z+dz*s;vertices.push(xx,this.height(xx,zz)+.5,zz);
        }
        if(i<100){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
      }
      const g=new THREE.BufferGeometry();g.setIndex(indices);g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
      this.scene.add(new THREE.Mesh(g,roadMat));
    };
    ribbon(t=>[-500+1000*t,73-143*t,0,6]);
    ribbon(t=>[-25+59*t,-500+1000*t,6,0]);
    const treeMat=new THREE.MeshLambertMaterial({color:0x36583b});
    this.materials.push([treeMat,0x36583b,0x888888]);
    const trees=new THREE.InstancedMesh(new THREE.ConeGeometry(3,10,6),treeMat,900);
    const dummy=new THREE.Object3D();
    for(let i=0;i<900;i++){
      const band=Math.floor(i/225),t=(i%225)/225;
      const x=-470+t*940,z=[-320,-165,170,330][band]+Math.sin(i*2.4)*22;
      dummy.position.set(x,this.height(x,z)+4,z);dummy.scale.setScalar(.7+(i%7)*.08);dummy.updateMatrix();trees.setMatrixAt(i,dummy.matrix);
    }this.scene.add(trees);
    const unit=(x,z,color)=>{
      const m=new THREE.MeshLambertMaterial({color});this.materials.push([m,color,0xdddddd]);
      const obj=new THREE.Mesh(new THREE.BoxGeometry(9,4,14),m);
      obj.position.set(x,this.height(x,z)+2,z);this.scene.add(obj);return obj;
    };
    unit(-100,-45,0x348bd1);unit(85,65,0x348bd1);this.red=unit(-12,-55,0xc34b43);
    const c=document.createElement('canvas');c.width=320;c.height=180;
    this.noise={canvas:c,texture:new THREE.CanvasTexture(c)};
    this.noise.texture.minFilter=THREE.LinearFilter;
    this.noise.material=new THREE.MeshBasicMaterial({map:this.noise.texture,transparent:true,depthWrite:false});
    return this.target.texture;
  },
  update(renderer){
    const col=Sim.sector.charCodeAt(0)-65,row=Number(Sim.sector.slice(1))-1;
    const x=-450+col*100,z=-450+row*100;
    this.camera.position.set(x+35,this.height(x,z)+105,z+65);
    this.camera.lookAt(x,this.height(x,z),z);
    this.red.visible=Sim.visibleRed();
    this.materials.forEach(([m,normal,thermal])=>m.color.setHex(Sim.thermal?thermal:normal));
    renderer.setRenderTarget(this.target);renderer.render(this.scene,this.camera);renderer.setRenderTarget(null);
    const g=this.noise.canvas.getContext('2d');g.clearRect(0,0,320,180);
    g.fillStyle='rgba(15,25,18,.22)';
    for(let y=0;y<180;y+=3)g.fillRect(0,y,320,1);
    if(Sim.signal<70){
      for(let i=0;i<75;i++){
        g.fillStyle='rgba(220,235,220,'+(Math.random()*.35)+')';
        g.fillRect(Math.random()*320,Math.random()*180,15+Math.random()*90,1+Math.random()*3);
      }
    }
    g.font='bold 12px monospace';g.fillStyle='#e0efd5';
    g.fillText('БПЛА '+Sim.sector+'  H 150',8,16);
    g.fillText((Sim.thermal?'ТЕПЛОВИЗОР ':'')+'SIG '+Sim.signal+'%',8,172);
    this.noise.texture.needsUpdate=true;
  }
};

