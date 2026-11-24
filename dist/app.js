import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { plan } from './plan.js';
import { initInterior, getArchDoorRange, getLDeskDims } from './interior.js';

const $ = id => document.getElementById(id);
const host = $('canvas-host'), stage = $('stage');
const scene = new THREE.Scene();
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
} catch (error) {
  $('loading').hidden=true; $('error-panel').hidden=false;
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=.95;
host.append(renderer.domElement);
renderer.domElement.setAttribute('aria-hidden','true');
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('error-panel').hidden=false;$('error-message').textContent='그래픽 연결이 중단되었어요. 다시 열어주세요.';});

const camera=new THREE.OrthographicCamera(-7,7,6,-6,.1,100);
camera.position.set(9,12,14);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,0,0);
controls.enableDamping=true;controls.dampingFactor=.09;
controls.minZoom=.5;controls.maxZoom=5;
controls.minPolarAngle=.03;controls.maxPolarAngle=Math.PI*.47;
controls.autoRotateSpeed=.6;controls.zoomSpeed=.8;controls.panSpeed=.7;
controls.update();
scene.add(new THREE.HemisphereLight(0xe9f5ff,0xc9c1ad,1.6));
const sun=new THREE.DirectionalLight(0xfff6e7,2.3);
sun.position.set(-4,10,6);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-8;sun.shadow.camera.right=8;sun.shadow.camera.top=8;sun.shadow.camera.bottom=-8;
sun.shadow.normalBias=.035;sun.shadow.bias=-.0004;sun.shadow.radius=4;
scene.add(sun);
const fillLight=new THREE.DirectionalLight(0xd4e8f5,.7);fillLight.position.set(6,5,-5);scene.add(fillLight);
const model=new THREE.Group();scene.add(model);
const floors=new THREE.Group(), walls=new THREE.Group(), fixtures=new THREE.Group(), customFurniture=new THREE.Group(), dimensions=new THREE.Group();
model.add(floors,walls,fixtures,customFurniture,dimensions);dimensions.visible=false;
const labels=[];let selected='all',view='3d',wallHeight=1,transition=null;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const materials={
  wall:new THREE.MeshStandardMaterial({color:0xf0eee8,roughness:.88}),
  cut:new THREE.MeshStandardMaterial({color:0xc8d0ce,roughness:1}),
  oak:new THREE.MeshStandardMaterial({color:0xc7ad8c,roughness:.65}),
  dark:new THREE.MeshStandardMaterial({color:0x36544e,roughness:.62}),
  counter:new THREE.MeshStandardMaterial({color:0xf2f0e7,roughness:.45}),
  white:new THREE.MeshStandardMaterial({color:0xf6f6f0,roughness:.3}),
  metal:new THREE.MeshStandardMaterial({color:0x9daeb5,metalness:.65,roughness:.25}),
  sink:new THREE.MeshStandardMaterial({color:0x687f83,metalness:.4,roughness:.3}),
  glass:new THREE.MeshStandardMaterial({color:0xaad0dd,transparent:true,opacity:.38,roughness:.12,metalness:.08,depthWrite:false}),
  frame:new THREE.MeshStandardMaterial({color:0x657879,metalness:.2,roughness:.45}),
  base:new THREE.MeshStandardMaterial({color:0xc2cbc9,roughness:.9}),
  entry:new THREE.MeshStandardMaterial({color:0xb2bcb9,roughness:.9})
};
const cm=v=>v/100;
const px=x=>cm(x)-4, pz=z=>cm(z)-2.5;
function box(group,x,z,w,d,h,mat,y=0){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(cm(w),h,cm(d)),mat);
  mesh.position.set(px(x+w/2),y+h/2,pz(z+d/2));mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function cylinder(group,x,z,r,height,mat,y=0,scaleZ=1){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,height,40),mat);mesh.position.set(px(x),y+height/2,pz(z));mesh.scale.z=scaleZ;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function texture(kind){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d');
  if(kind==='wood'){
    ctx.fillStyle='#d6c5a8';ctx.fillRect(0,0,512,512);
    for(let i=0;i<8;i++){
      const c=197+(i*7%16);ctx.fillStyle=`rgb(${c+19},${c+6},${c-21})`;ctx.fillRect(0,i*64,512,63);
      ctx.strokeStyle='rgba(100,78,47,.08)';ctx.lineWidth=1;
      for(let j=0;j<7;j++){ctx.beginPath();ctx.moveTo(0,i*64+j*8+4);ctx.bezierCurveTo(170,i*64+j*8+1,340,i*64+j*8+7,512,i*64+j*8+4);ctx.stroke();}
      ctx.fillStyle='rgba(90,75,55,.16)';ctx.fillRect((i%3)*170, i*64,1,64);
    }
  }else{
    ctx.fillStyle=kind==='bath'?'#c8d7d4':'#c6d0d2';ctx.fillRect(0,0,512,512);
    ctx.strokeStyle='#e5ece8';ctx.lineWidth=3;
    for(let i=0;i<=512;i+=128){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,512);ctx.moveTo(0,i);ctx.lineTo(512,i);ctx.stroke();}
  }
  const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;tex.repeat.set(2,2);tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);return tex;
}
const wood=new THREE.MeshStandardMaterial({map:texture('wood'),roughness:.85});
const bathTile=new THREE.MeshStandardMaterial({map:texture('bath'),roughness:.8});
const utilityTile=new THREE.MeshStandardMaterial({map:texture('tile'),roughness:.8});
const slabShape=new THREE.Shape();
plan.perimeter.forEach(([x,z],i)=>slabShape[i?'lineTo':'moveTo'](px(x),-pz(z)));slabShape.closePath();
const slab=new THREE.Mesh(new THREE.ExtrudeGeometry(slabShape,{depth:.12,bevelEnabled:false}),[wood,materials.base]);
slab.rotation.x=-Math.PI/2;slab.position.y=-.12;slab.receiveShadow=true;slab.castShadow=true;floors.add(slab);
for(const room of plan.rooms){
  let mat=room.material==='tile'?(room.id==='bath'?bathTile:utilityTile):room.material==='entry'?materials.entry:wood;
  const f=box(floors,...room.bounds,.018,mat);f.userData.room=room.id;
  const label=document.createElement('span');label.className='label';label.textContent=room.name;$('labels').append(label);
  labels.push({el:label,pos:new THREE.Vector3(px(room.label[0]),.05,pz(room.label[1])),room:room.id});
}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(35,35),new THREE.ShadowMaterial({color:0x52676c,opacity:.18}));
ground.rotation.x=-Math.PI/2;ground.position.y=-.13;ground.receiveShadow=true;scene.add(ground);

function wallBox(x,z,w,d,base,top){
  const h=Math.min(wallHeight,top)-base;if(h<=.001)return;
  return box(walls,x,z,w,d,h,[materials.wall,materials.wall,materials.cut,materials.wall,materials.wall,materials.wall],base);
}
function clearGroup(group){while(group.children.length){const o=group.children[0];group.remove(o);o.traverse(m=>m.geometry?.dispose());}}
// 여닫이문 3개 + 보일러실 슬라이딩 도어 1개 상태 관리
const doorStates=[
  { id:'large',   kind:'swing', cx:320, cz:285, width:80, closedDeg:270, openDeg:188, cur:0.52, manual:null, autoOpen:false, hitPos:[320,245], group:null, hitMeshes:[] },
  { id:'small',   kind:'swing', cx:280, cz:310, width:70, closedDeg:90,  openDeg:172, cur:0.52, manual:null, autoOpen:false, hitPos:[280,345], group:null, hitMeshes:[] },
  { id:'bath',    kind:'swing', cx:300, cz:390, width:70, closedDeg:0,   openDeg:82,  cur:0.52, manual:null, autoOpen:false, hitPos:[335,385], group:null, hitMeshes:[] },
  { id:'utility', kind:'slide', cx:690, cz:193, width:48, slideDist:42,               cur:0.0,  manual:null, autoOpen:false, hitPos:[735,195], panel:null, hitMeshes:[] }
];

function applyDoorPose(ds){
  if(ds.kind==='swing'&&ds.group){
    const deg=THREE.MathUtils.lerp(ds.closedDeg,ds.openDeg,ds.cur);
    ds.group.rotation.y=-THREE.MathUtils.degToRad(deg);
  }else if(ds.kind==='slide'&&ds.panel){
    const x=ds.cx+ds.slideDist*ds.cur;
    ds.panel.position.x=px(x+ds.width/2);
  }
}

function buildWalls(){
  clearGroup(walls);
  for(const ds of doorStates){ds.group=null;ds.panel=null;ds.hitMeshes=[];}
  for(const rect of [...plan.outerWalls,...plan.innerWalls])wallBox(...rect,0,plan.height);
  for(const [x,z,w,d] of plan.windows){
    wallBox(x,z,w,d,0,.85);wallBox(x,z,w,d,2.05,plan.height);
    const top=Math.min(wallHeight,2.05),h=top-.85;if(h<=0)continue;
    if(w>d){
      box(walls,x,z+d/2-1,w,2,h,materials.glass,.85);
      for(const xx of [x,x+w/2-1,x+w-2])box(walls,xx,z,2,d,h,materials.frame,.85);
      box(walls,x,z,w,d,.025,materials.frame,.85);box(walls,x,z,w,d,.025,materials.frame,top-.025);
    }else{
      box(walls,x+w/2-1,z,2,d,h,materials.glass,.85);
      for(const zz of [z,z+d/2-1,z+d-2])box(walls,x,zz,w,2,h,materials.frame,.85);
      box(walls,x,z,w,d,.025,materials.frame,.85);box(walls,x,z,w,d,.025,materials.frame,top-.025);
    }
  }
  for(const opening of plan.openings)wallBox(...opening,2.05,plan.height);
  const dh=Math.min(2.0,wallHeight-.035);
  if(dh>0){
    // 여닫이문 3개 생성
    for(const ds of doorStates){
      if(ds.kind==='swing'){
        const group=door(ds.cx,ds.cz,ds.width,ds.closedDeg,dh,ds.id);
        ds.group=group;
        group.traverse(o=>{if(o.isMesh){o.userData.doorId=ds.id;ds.hitMeshes.push(o);}});
        applyDoorPose(ds);
      }
    }
    // 보일러·세탁실 슬라이딩 도어 (왼쪽 패널이 오른쪽으로 스르륵 슬라이딩)
    const uDoor=doorStates.find(d=>d.id==='utility');
    const leftSlide=box(walls,690,193,48,3,dh,materials.glass);
    const rightFixed=box(walls,735,198,45,3,dh,materials.glass);
    leftSlide.userData.doorId='utility';
    rightFixed.userData.doorId='utility';
    uDoor.panel=leftSlide;
    uDoor.hitMeshes=[leftSlide,rightFixed];
    applyDoorPose(uDoor);
    for(const x of [690,778])box(walls,x,192,2,10,dh,materials.frame);
    box(walls,690,190,90,10,.025,materials.frame,dh-.025);
  }
}
function door(x,z,width,degrees,h,doorId){
  const group=new THREE.Group();group.position.set(px(x),0,pz(z));group.rotation.y=-THREE.MathUtils.degToRad(degrees);
  const leaf=new THREE.Mesh(new THREE.BoxGeometry(cm(width),h,.035),materials.oak);leaf.position.set(cm(width)/2,h/2,0);leaf.castShadow=true;leaf.receiveShadow=true;leaf.userData.doorId=doorId;group.add(leaf);
  const handle=new THREE.Mesh(new THREE.SphereGeometry(.022,12,8),materials.metal);handle.position.set(cm(width)-.08,Math.min(.93,h-.07),.035);handle.userData.doorId=doorId;group.add(handle);
  walls.add(group);
  return group;
}
buildWalls();

// Kitchen: continuous right exterior wall and the approved L counter.
for(const [x,z,w,d] of [[740,220,60,160],[620,320,120,60]]){
  box(fixtures,x+2,z+2,w-4,d-4,.10,materials.frame);
  box(fixtures,x,z,w,d,.75,materials.dark,.10);
  box(fixtures,x-1,z-1,w+2,d+2,.045,materials.counter,.85);
}
for(const z of [225,275,325]){box(fixtures,739,z,.7,43,.65,materials.dark,.15);box(fixtures,737.5,z+5,1,16,.016,materials.metal,.76);}
for(const x of [625,680]){box(fixtures,x,319,49,1,.65,materials.dark,.15);box(fixtures,x+6,317.5,22,1,.016,materials.metal,.76);}
box(fixtures,750,237,40,49,.025,materials.metal,.899);
box(fixtures,753,240,34,43,.027,materials.sink,.91);
// Sink tap as a short bent tube.
const tapPoints=[new THREE.Vector3(px(790),.91,pz(260)),new THREE.Vector3(px(790),1.15,pz(260)),new THREE.Vector3(px(777),1.15,pz(260)),new THREE.Vector3(px(777),1.07,pz(260))];
const tap=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tapPoints),20,.012,8,false),materials.metal);fixtures.add(tap);
box(fixtures,635,332,46,37,.018,materials.frame,.90);
for(const [x,z,r] of [[647,342,.075],[668,356,.085]])cylinder(fixtures,x,z,r,.008,materials.sink,.92);
// Shoe cabinet left of the entrance (refrigerator removed).
box(fixtures,440,400,30,55,1.03,materials.oak);
box(fixtures,439,399,32,57,.035,materials.counter,1.03);
box(fixtures,470,402,1,24,.88,materials.oak,.06);box(fixtures,470,428,1,24,.88,materials.oak,.06);
box(fixtures,471,423,1,2,.13,materials.frame,.66);box(fixtures,471,430,1,2,.13,materials.frame,.66);
// One basin and one toilet; locations and appearance remain provisional.
box(fixtures,302,460,42,25,.68,materials.oak);
box(fixtures,300,458,46,29,.10,materials.white,.68);
const basin=cylinder(fixtures,323,472,.14,.012,materials.sink,.787,.64);
box(fixtures,320,481,2.5,2.5,.11,materials.metal,.78);
const toilet=new THREE.Group();fixtures.add(toilet);
box(toilet,375,430,36,18,.76,materials.white);
cylinder(toilet,393,466,.12,.32,materials.white,0,1.3);
cylinder(toilet,393,466,.18,.14,materials.white,.32,1.32);
const seat=new THREE.Mesh(new THREE.TorusGeometry(.13,.026,12,40),materials.white);seat.rotation.x=-Math.PI/2;seat.scale.y=1.35;seat.position.set(px(393),.475,pz(466));toilet.add(seat);
cylinder(toilet,393,466,.105,.008,materials.sink,.46,1.35);
// Reverse the whole toilet around its footprint centre: tank toward the rear wall.
toilet.position.set(px(393),0,pz(460));
for(const part of toilet.children)part.position.sub(toilet.position);
toilet.rotation.y=Math.PI;
// Dynamic boiler group (direction can be changed in the interior tab).
const boilerGroup=new THREE.Group();fixtures.add(boilerGroup);
function buildBoiler3D(preset){
  clearGroup(boilerGroup);
  const b=preset||{x:752,z:3,w:38,d:25,rot:0};
  box(boilerGroup,b.x,b.z,b.w,b.d,.67,materials.white,1.18);
  const cx=b.x+b.w/2, cz=b.z+b.d/2;
  if(b.w>=b.d){
    for(const dx of [-8,9])box(boilerGroup,cx+dx-1,cz-1,2,2,.55,materials.metal,.63);
  }else{
    for(const dz of [-8,9])box(boilerGroup,cx-1,cz+dz-1,2,2,.55,materials.metal,.63);
  }
}

function dimensionLine(x1,z1,x2,z2,text){
  const a=new THREE.Vector3(px(x1),.025,pz(z1)),b=new THREE.Vector3(px(x2),.025,pz(z2));
  const geometry=new THREE.BufferGeometry().setFromPoints([a,b]);dimensions.add(new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0x4f8b76})));
  for(const p of [a,b]){const tick=new THREE.BufferGeometry().setFromPoints([p.clone().add(new THREE.Vector3(0,0,-.07)),p.clone().add(new THREE.Vector3(0,0,.07))]);dimensions.add(new THREE.Line(tick,new THREE.LineBasicMaterial({color:0x4f8b76})));}
  const el=document.createElement('span');el.className='label dimension-label';el.textContent=text;el.hidden=true;$('labels').append(el);
  labels.push({el,pos:a.clone().lerp(b,.5).add(new THREE.Vector3(0,.06,-.12)),dimension:true});
}
dimensionLine(0,-48,320,-48,'320 cm');dimensionLine(330,-48,660,-48,'330 cm');dimensionLine(670,-48,800,-48,'130 cm');
dimensionLine(0,550,280,550,'280 cm · 임시');dimensionLine(290,550,430,550,'140 cm · 임시');

for(const room of plan.rooms){
  const button=document.createElement('button');button.className='room';button.dataset.room=room.id;button.setAttribute('aria-pressed','false');
  const name=document.createElement('span');name.textContent=room.name;
  const sub=document.createElement('span');sub.className='room-sub';sub.textContent=room.id==='living'?'가로 330':room.size.replace(' cm','').replace('크기 미확정','미확정');button.append(name,sub);$('room-buttons').append(button);
}
function announce(text){$('live-status').textContent=text;}
function setSelection(id){
  selected=id;const room=plan.rooms.find(r=>r.id===id);
  document.querySelectorAll('.room').forEach(b=>{b.classList.toggle('active',b.dataset.room===id);b.setAttribute('aria-pressed',String(b.dataset.room===id));});
  labels.forEach(l=>l.el.classList.toggle('focused',l.room===id));
  $('selected-name').textContent=room?.name??'집 전체';$('selected-detail').textContent=room?`${room.size} · ${room.status}`:'가장 비슷하다고 확인한 배치';
  const target=room?new THREE.Vector3(px(room.bounds[0]+room.bounds[2]/2),0,pz(room.bounds[1]+room.bounds[3]/2)):new THREE.Vector3(0,0,0);
  animateCamera(target,room?Math.min(2.7,5/Math.max(room.bounds[2]/100,room.bounds[3]/100)):1);
  announce(`${room?.name??'집 전체'} 보기`);
}
$('room-buttons').addEventListener('click',e=>{const button=e.target.closest('[data-room]');if(button)setSelection(button.dataset.room);});
function animateCamera(target,zoom){
  const offset=view==='top'?new THREE.Vector3(0,20,.01):new THREE.Vector3(9,12,14);
  const end=target.clone().add(offset);
  if(reducedMotion){controls.target.copy(target);camera.position.copy(end);camera.zoom=zoom;camera.updateProjectionMatrix();controls.update();return;}
  transition={start:performance.now(),from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:target,zoomFrom:camera.zoom,zoomTo:zoom};
}
function setView(next){
  view=next;stage.dataset.view=view;controls.enableRotate=view!=='top';
  if(view==='top'){controls.autoRotate=false;$('auto-rotate').setAttribute('aria-pressed','false');}
  for(const [id,value] of [['view-3d','3d'],['view-top','top']]){$(id).classList.toggle('selected',view===value);$(id).setAttribute('aria-pressed',String(view===value));}
  animateCamera(controls.target.clone(),camera.zoom);announce(view==='top'?'위에서 보는 평면 시점':'3D 시점');
}
$('view-3d').addEventListener('click',()=>setView('3d'));$('view-top').addEventListener('click',()=>setView('top'));
$('reset-view').addEventListener('click',()=>{controls.autoRotate=false;$('auto-rotate').setAttribute('aria-pressed','false');setView('3d');setSelection('all');});
function setWallHeight(value){
  wallHeight=Number(value);$('wall-height').value=String(wallHeight);$('wall-value').textContent=`${wallHeight.toFixed(2)} m`;
  for(const [id,h]of [['low-wall',1],['full-wall',2.35]]){$(id).classList.toggle('selected',Math.abs(wallHeight-h)<.001);$(id).setAttribute('aria-pressed',String(Math.abs(wallHeight-h)<.001));}
  buildWalls();
  if(typeof buildCustomFurniture3D==='function'&&typeof currentCustomItems!=='undefined')buildCustomFurniture3D(currentCustomItems);
}
$('wall-height').addEventListener('input',e=>setWallHeight(e.target.value));
$('low-wall').addEventListener('click',()=>setWallHeight(1));$('full-wall').addEventListener('click',()=>setWallHeight(2.35));
$('show-fixtures').addEventListener('change',e=>fixtures.visible=e.target.checked);
$('show-custom-furniture').addEventListener('change',e=>customFurniture.visible=e.target.checked);
$('show-dimensions').addEventListener('change',e=>dimensions.visible=e.target.checked);
$('auto-rotate').addEventListener('click',()=>{if(view==='top')setView('3d');controls.autoRotate=!controls.autoRotate;$('auto-rotate').setAttribute('aria-pressed',String(controls.autoRotate));});
controls.addEventListener('start',()=>{transition=null;});
host.addEventListener('keydown',e=>{
  if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))e.preventDefault();else return;
  transition=null;
  if(e.key==='Home'){$('reset-view').click();return;}
  if(e.key==='+'||e.key==='=')camera.zoom=Math.min(5,camera.zoom*1.12);
  else if(e.key==='-')camera.zoom=Math.max(.5,camera.zoom/1.12);
  else if(view==='3d'){
    const spherical=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if(e.key==='ArrowLeft')spherical.theta-=.12;if(e.key==='ArrowRight')spherical.theta+=.12;
    if(e.key==='ArrowUp')spherical.phi=Math.max(.08,spherical.phi-.1);if(e.key==='ArrowDown')spherical.phi=Math.min(Math.PI*.47,spherical.phi+.1);
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
  }
  camera.updateProjectionMatrix();controls.update();
});
function resize(){
  const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  const aspect=w/h;let spanH=10.2,spanW=spanH*aspect;if(spanW<11.8){spanW=11.8;spanH=spanW/aspect;}
  camera.left=-spanW/2;camera.right=spanW/2;camera.top=spanH/2;camera.bottom=-spanH/2;camera.updateProjectionMatrix();renderer.setSize(w,h);
}
new ResizeObserver(resize).observe(host);resize();
const projected=new THREE.Vector3();
function updateLabels(){
  const w=host.clientWidth,h=host.clientHeight;
  for(const l of labels){
    const enabled=l.dimension?$('show-dimensions').checked:$('show-labels').checked;
    projected.copy(l.pos).project(camera);const x=(projected.x*.5+.5)*w,y=(-projected.y*.5+.5)*h;
    l.el.hidden=!enabled||projected.z>1||projected.z<-1||x<12||x>w-12||y<12||y>h-45;
    l.el.style.left=`${x}px`;l.el.style.top=`${y}px`;
  }
}
function frame(time){
  if(transition){const t=Math.min(1,(time-transition.start)/650),e=1-Math.pow(1-t,3);camera.position.lerpVectors(transition.from,transition.to,e);controls.target.lerpVectors(transition.targetFrom,transition.targetTo,e);camera.zoom=THREE.MathUtils.lerp(transition.zoomFrom,transition.zoomTo,e);camera.updateProjectionMatrix();if(t===1)transition=null;}
  updateWalker(time);
  updateDoors(time);
  controls.update();renderer.render(scene,camera);updateLabels();updateWalkerBubble();
}
renderer.setAnimationLoop(frame);
$('wall-height').value=String(wallHeight);
$('show-labels').checked=true;$('show-fixtures').checked=true;$('show-custom-furniture').checked=true;$('show-dimensions').checked=false;
$('loading').hidden=true;stage.dataset.ready='true';stage.dataset.view='3d';announce('3D 공간을 열었습니다.');

// 배치된 인테리어 가구를 3D로 자동 변환해 표시
const furnMaterials={
  bedFrame:new THREE.MeshStandardMaterial({color:0xb89c78,roughness:.72}),
  mattress:new THREE.MeshStandardMaterial({color:0xf5f1e8,roughness:.85}),
  blanket:new THREE.MeshStandardMaterial({color:0xdce5df,roughness:.88}),
  pillow:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.82}),
  sofa:new THREE.MeshStandardMaterial({color:0x7c9c92,roughness:.85}),
  sofaCushion:new THREE.MeshStandardMaterial({color:0x8fb0a5,roughness:.88}),
  wood:new THREE.MeshStandardMaterial({color:0xc9ad86,roughness:.66}),
  woodDark:new THREE.MeshStandardMaterial({color:0x7e664b,roughness:.65}),
  pureWhite:new THREE.MeshStandardMaterial({color:0xfafafa,roughness:.42}),
  softWhite:new THREE.MeshStandardMaterial({color:0xeeeff1,roughness:.58}),
  mirror:new THREE.MeshStandardMaterial({color:0xd8ecf2,metalness:.55,roughness:.12}),
  wardrobe:new THREE.MeshStandardMaterial({color:0xebe7de,roughness:.75}),
  screen:new THREE.MeshStandardMaterial({color:0x222c30,roughness:.25,metalness:.35}),
  fridgeBody:new THREE.MeshStandardMaterial({color:0x575b5e,roughness:.45,metalness:.45}),
  fridgeDoor:new THREE.MeshStandardMaterial({color:0x868c91,roughness:.32,metalness:.62}),
  fridgeTrim:new THREE.MeshStandardMaterial({color:0xdce1e5,roughness:.2,metalness:.85}),
  cloth1:new THREE.MeshStandardMaterial({color:0xcedae0,roughness:.88}),
  cloth2:new THREE.MeshStandardMaterial({color:0xe8dfd5,roughness:.88}),
  generic:new THREE.MeshStandardMaterial({color:0xf4f6f7,roughness:.55})
};

function addLocalBox(parent,x,y,z,w,h,d,mat){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y+h/2,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}

function buildCustomFurniture3D(items){
  clearGroup(customFurniture);
  for(const item of items){
    const g=new THREE.Group();
    const w=cm(item.w), d=cm(item.d);
    g.position.set(px(item.x),0,pz(item.z));
    g.rotation.y=-THREE.MathUtils.degToRad(item.rotation||0);
    if(item.flipX&&item.type!=='arch_wall'&&item.type!=='l_desk')g.scale.x=-1;

    if(item.type==='bed'){
      const h=item.h||.52, frameH=h*.44, matH=h*.46;
      addLocalBox(g,0,0,0,w,frameH,d,furnMaterials.bedFrame);
      addLocalBox(g,0,frameH,0,w*.96,matH,d*.95,furnMaterials.mattress);
      addLocalBox(g,0,0,-d/2+.04,w,h+.40,.08,furnMaterials.bedFrame);
      addLocalBox(g,0,frameH+matH,d*.12,w*.98,.05,d*.66,furnMaterials.blanket);
      const pillowCount=w>=1.35?2:1;
      const pw=(w*.78)/pillowCount-.04;
      for(let i=0;i<pillowCount;i++){
        const ox=pillowCount===1?0:(i===0?-pw/2-.04:pw/2+.04);
        addLocalBox(g,ox,frameH+matH,-d/2+.26,pw,.10,.30,furnMaterials.pillow);
      }
    }else if(item.type==='sofa'){
      const h=item.h||.78, seatH=Math.min(.40,h*.48), backH=Math.max(.18,h-seatH);
      const arm=Math.min(.16,w*.12), back=Math.min(.20,d*.26);
      addLocalBox(g,0,.04,0,w,seatH-.04,d,furnMaterials.sofa);
      addLocalBox(g,0,seatH,-d/2+back/2,w,backH,back,furnMaterials.sofa);
      addLocalBox(g,-w/2+arm/2,seatH,back/2,arm,backH*.5,d-back,furnMaterials.sofa);
      addLocalBox(g,w/2-arm/2,seatH,back/2,arm,backH*.5,d-back,furnMaterials.sofa);
      addLocalBox(g,0,seatH,back/2,w-arm*2-.02,.08,d-back-.04,furnMaterials.sofaCushion);
    }else if(item.type==='desk'){
      const h=item.h||.74, top=.04, leg=.045;
      addLocalBox(g,0,h-top,0,w,top,d,furnMaterials.pureWhite);
      const lx=w/2-leg/2-.03, lz=d/2-leg/2-.03;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,sx*lx,0,sz*lz,leg,h-top,leg,furnMaterials.softWhite);
    }else if(item.type==='desk_dual'){
      const h=item.h||.74, top=.04, leg=.045;
      addLocalBox(g,0,h-top,0,w,top,d,furnMaterials.pureWhite);
      const lx=w/2-leg/2-.03, lz=d/2-leg/2-.03;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,sx*lx,0,sz*lz,leg,h-top,leg,furnMaterials.softWhite);
      const mw=Math.min(.54,w*.38), mh=.32, mz=-d/2+.14;
      for(const dir of [-1,1]){
        const mg=new THREE.Group();
        mg.position.set(dir*(mw/2+.02),h,mz);
        mg.rotation.y=-dir*.12;
        addLocalBox(mg,0,0,0,.12,.015,.10,materials.metal);
        addLocalBox(mg,0,.015,-.02,.03,.12,.03,materials.metal);
        addLocalBox(mg,0,.11,0,mw,mh,.025,furnMaterials.screen);
        g.add(mg);
      }
      addLocalBox(g,-.04,h,d*.18,.38,.018,.13,furnMaterials.softWhite);
      addLocalBox(g,.22,h,d*.18,.06,.02,.10,furnMaterials.softWhite);
      addLocalBox(g,w/2-.15,0,0,.20,Math.min(.44,h-.10),.42,furnMaterials.pureWhite);
    }else if(item.type==='l_desk'){
      // ㄱ자 화이트 책상 (음수 스케일 없이 flipX 직접 좌표 계산 + 프레임·다리로 입체감 강화)
      const h=item.h||.74, top=.04, leg=.042, apron=.045;
      const ld=getLDeskDims(item);
      const td=cm(ld.topDepth), sw=cm(ld.sideWidth), remD=Math.max(.05,d-td);
      const flip=!!item.flipX;
      const sideX=flip?(-w/2+sw/2):(w/2-sw/2);
      // 위쪽 가로 상판 + 하부 프레임
      addLocalBox(g,0,h-top,-d/2+td/2,w,top,td,furnMaterials.pureWhite);
      addLocalBox(g,0,h-top-apron,-d/2+td/2,w-.06,apron,td-.06,furnMaterials.softWhite);
      // 세로 보조 상판 + 하부 프레임
      addLocalBox(g,sideX,h-top,-d/2+td+remD/2,sw,top,remD,furnMaterials.pureWhite);
      addLocalBox(g,sideX,h-top-apron,-d/2+td+remD/2,sw-.06,apron,Math.max(.03,remD-.04),furnMaterials.softWhite);
      // 6개 다리 (메탈/실버 프레임 느낌으로 하얀 상판과 선명하게 구분)
      const m=.04;
      const legPts=flip?[
        [-w/2+m,-d/2+m],[w/2-m,-d/2+m],
        [w/2-m,-d/2+td-m],[-w/2+sw-m,-d/2+td-m],
        [-w/2+sw-m,d/2-m],[-w/2+m,d/2-m]
      ]:[
        [-w/2+m,-d/2+m],[w/2-m,-d/2+m],
        [-w/2+m,-d/2+td-m],[w/2-sw+m,-d/2+td-m],
        [w/2-sw+m,d/2-m],[w/2-m,d/2-m]
      ];
      for(const [lx,lz] of legPts)addLocalBox(g,lx,0,lz,leg,h-top,leg,materials.metal);
    }else if(item.type==='table'){
      const h=item.h||.74, top=.045, leg=.05;
      addLocalBox(g,0,h-top,0,w,top,d,furnMaterials.pureWhite);
      const lx=w/2-leg/2-.03, lz=d/2-leg/2-.03;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,sx*lx,0,sz*lz,leg,h-top,leg,furnMaterials.softWhite);
    }else if(item.type==='chair'){
      const backH=item.h||.82, seatH=Math.min(.46,backH*.54), leg=.04;
      addLocalBox(g,0,seatH-.04,0,w,.04,d,furnMaterials.pureWhite);
      addLocalBox(g,0,seatH,-d/2+.025,w,Math.max(.12,backH-seatH),.04,furnMaterials.softWhite);
      const lx=w/2-leg/2-.02, lz=d/2-leg/2-.02;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,sx*lx,0,sz*lz,leg,seatH-.04,leg,furnMaterials.softWhite);
    }else if(item.type==='office_chair1'||item.type==='office_chair2'){
      // 컴퓨터용 의자 1(미들백) / 2(하이백+헤드레스트)
      const isHigh=item.type==='office_chair2';
      const totalH=item.h||(isHigh?1.22:1.05);
      const seatH=Math.min(.48,totalH*.44), backH=Math.max(.34,totalH-seatH-(isHigh?.16:0));
      // 오발 바퀴 베이스 + 중심 기둥
      for(let i=0;i<5;i++){
        const a=(i*Math.PI*2)/5;
        const armLen=Math.min(w,d)*.42;
        const legG=new THREE.Group();legG.rotation.y=a;
        addLocalBox(legG,0,.04,armLen/2,.035,.03,armLen,materials.metal);
        addLocalBox(legG,0,0,armLen-.02,.04,.04,.04,furnMaterials.screen);
        g.add(legG);
      }
      const stem=new THREE.Mesh(new THREE.CylinderGeometry(.028,.032,seatH-.06,12),materials.metal);
      stem.position.set(0,(seatH+.06)/2,0);stem.castShadow=true;g.add(stem);
      // 좌석 + 등받이 + 팔걸이
      addLocalBox(g,0,seatH-.06,0,w*.84,.07,d*.82,furnMaterials.pureWhite);
      addLocalBox(g,0,seatH,-d*.36,w*.78,backH,.06,isHigh?furnMaterials.softWhite:furnMaterials.pureWhite);
      if(isHigh){
        addLocalBox(g,0,seatH+backH+.02,-d*.34,w*.48,.14,.06,furnMaterials.pureWhite);
      }
      for(const sx of [-1,1]){
        addLocalBox(g,sx*(w*.42),seatH,0,.045,.18,.045,materials.metal);
        addLocalBox(g,sx*(w*.42),seatH+.18,0,.055,.03,d*.52,furnMaterials.softWhite);
      }
    }else if(item.type==='stool1'){
      // 원형 스툴
      const h=item.h||.45, r=Math.min(w,d)*.48;
      const top=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.06,28),furnMaterials.pureWhite);
      top.position.set(0,h-.03,0);top.castShadow=true;top.receiveShadow=true;g.add(top);
      const lr=r*.66;
      for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
        addLocalBox(g,sx*lr*.7,0,sz*lr*.7,.032,h-.06,.032,furnMaterials.softWhite);
      }
    }else if(item.type==='stool2'){
      // 사각 쿠션 스툴
      const h=item.h||.45;
      addLocalBox(g,0,.03,0,w,h-.09,d,furnMaterials.pureWhite);
      addLocalBox(g,0,h-.06,0,w+.01,.06,d+.01,furnMaterials.softWhite);
      for(const sx of [-1,1])for(const sz of [-1,1]){
        addLocalBox(g,sx*(w/2-.04),0,sz*(d/2-.04),.04,.03,.04,furnMaterials.woodDark);
      }
    }else if(item.type==='hanger1'){
      const h=item.h||1.68, p=.03;
      addLocalBox(g,-w/2+p,0,0,p,h,p,furnMaterials.pureWhite);
      addLocalBox(g,w/2-p,0,0,p,h,p,furnMaterials.pureWhite);
      addLocalBox(g,-w/2+p,0,0,p,.03,d,furnMaterials.pureWhite);
      addLocalBox(g,w/2-p,0,0,p,.03,d,furnMaterials.pureWhite);
      addLocalBox(g,0,.10,0,w-p*2,.03,d*.85,furnMaterials.softWhite);
      addLocalBox(g,0,h-.06,0,w-p*2,.025,.025,materials.metal);
      const clothH=Math.min(.78,h*.5);
      for(let i=-2;i<=2;i++)addLocalBox(g,i*(w*.14),h-.08-clothH,0,.055,clothH,d*.62,i%2?furnMaterials.cloth1:furnMaterials.cloth2);
    }else if(item.type==='hanger2'){
      const h=item.h||1.72, p=.03, shelfW=Math.min(.42,w*.36), rodW=w-shelfW;
      const shelfX=w/2-shelfW/2, rodX=-w/2+rodW/2;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,shelfX+sx*(shelfW/2-p/2),0,sz*(d/2-p/2),p,h,p,furnMaterials.pureWhite);
      for(let i=0;i<4;i++)addLocalBox(g,shelfX,.12+i*((h-.24)/3),0,shelfW,.03,d,furnMaterials.pureWhite);
      addLocalBox(g,-w/2+p/2,0,0,p,h,p,furnMaterials.pureWhite);
      addLocalBox(g,-w/2+p/2,0,0,p,.03,d,furnMaterials.pureWhite);
      addLocalBox(g,rodX,.12,0,rodW,.03,d*.85,furnMaterials.softWhite);
      addLocalBox(g,rodX,h-.08,0,rodW,.025,.025,materials.metal);
      const clothH=Math.min(.78,h*.5);
      for(let i=-1;i<=1;i++)addLocalBox(g,rodX+i*(rodW*.24),h-.10-clothH,0,.06,clothH,d*.62,i%2?furnMaterials.cloth1:furnMaterials.cloth2);
    }else if(item.type==='vanity1'){
      const h=item.h||.76, leg=.04;
      addLocalBox(g,0,h-.16,0,w,.16,d,furnMaterials.pureWhite);
      const lx=w/2-leg/2-.02, lz=d/2-leg/2-.02;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,sx*lx,0,sz*lz,leg,Math.max(.10,h-.16),leg,furnMaterials.softWhite);
      const mw=w*.62, mh=.52;
      addLocalBox(g,0,h,-d/2+.04,mw+.04,mh+.04,.035,furnMaterials.pureWhite);
      addLocalBox(g,0,h+.02,-d/2+.055,mw,mh,.012,furnMaterials.mirror);
    }else if(item.type==='vanity2'){
      const h=item.h||.76;
      addLocalBox(g,0,h-.14,0,w,.14,d,furnMaterials.pureWhite);
      addLocalBox(g,w/2-.18,0,0,.36,Math.max(.10,h-.14),d-.02,furnMaterials.pureWhite);
      addLocalBox(g,-w/2+.03,0,0,.04,Math.max(.10,h-.14),d-.04,furnMaterials.softWhite);
      const mw=w*.54, mh=.54;
      addLocalBox(g,-w*.12,h,-d/2+.04,mw+.04,mh+.04,.035,furnMaterials.pureWhite);
      addLocalBox(g,-w*.12,h+.02,-d/2+.055,mw,mh,.012,furnMaterials.mirror);
      addLocalBox(g,w*.32,h,-d/2+.09,w*.28,.46,.14,furnMaterials.pureWhite);
      addLocalBox(g,w*.32,h+.22,-d/2+.10,w*.26,.02,.13,furnMaterials.softWhite);
    }else if(item.type==='cabinet1'){
      const h=item.h||.82;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.pureWhite);
      addLocalBox(g,0,h,0,w+.01,.02,d+.01,furnMaterials.softWhite);
      const doors=w>=1.0?3:2;
      for(let i=1;i<doors;i++){
        const dx=-w/2+(w/doors)*i;
        addLocalBox(g,dx,.04,d/2+.004,.008,Math.max(.08,h-.08),.008,furnMaterials.softWhite);
      }
      for(let i=0;i<doors;i++){
        const hx=-w/2+(w/doors)*(i+.5);
        addLocalBox(g,hx,Math.max(.12,h-.14),d/2+.014,.08,.018,.018,materials.metal);
      }
    }else if(item.type==='cabinet2'){
      const h=item.h||1.80, t=.03, lowerH=h*.48;
      addLocalBox(g,0,0,0,w,lowerH,d,furnMaterials.pureWhite);
      addLocalBox(g,0,.04,d/2+.005,.008,Math.max(.08,lowerH-.08),.008,furnMaterials.softWhite);
      addLocalBox(g,-.05,lowerH-.16,d/2+.014,.02,.12,.018,materials.metal);
      addLocalBox(g,.05,lowerH-.16,d/2+.014,.02,.12,.018,materials.metal);
      addLocalBox(g,-w/2+t/2,lowerH,0,t,h-lowerH,d,furnMaterials.pureWhite);
      addLocalBox(g,w/2-t/2,lowerH,0,t,h-lowerH,d,furnMaterials.pureWhite);
      addLocalBox(g,0,lowerH,-d/2+.01,w,h-lowerH,.02,furnMaterials.softWhite);
      for(let i=1;i<=3;i++)addLocalBox(g,0,lowerH+i*((h-lowerH)/3)-t,0,w-t*2,t,d,furnMaterials.pureWhite);
    }else if(item.type==='slim_cab'){
      const h=item.h||1.80, gap=.032, mid=h*.49;
      addLocalBox(g,0,0,-.01,w,h,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,.01,d/2-.01,w-.006,mid-gap/2-.01,.02,furnMaterials.pureWhite);
      addLocalBox(g,0,mid+gap/2,d/2-.01,w-.006,h-(mid+gap/2)-.008,.02,furnMaterials.pureWhite);
      addLocalBox(g,0,mid-gap/2,d/2-.016,w-.02,gap,.012,furnMaterials.softWhite);
    }else if(item.type==='arch_wall'){
      // 둥근 아치형 가벽 (집 벽 높이와 연동, 아이보리/화이트 톤)
      const fullH=item.h||plan.height;
      const curH=Math.min(wallHeight,fullH);
      const {left,right,aw,cx}=getArchDoorRange(item);
      const lx=cm(left), rx=cm(right), cax=cm(cx), r=cm(aw)/2;
      const archTop=Math.min(2.12,fullH-.16);
      const springY=Math.max(.35,archTop-r);
      const wallMat=materials.wall;
      const cutMat=materials.cut;
      if(curH<archTop+.02){
        // 낮은 벽 모드에서는 문 양쪽 벽체만 깔끔하게 절단 표시
        const lw=lx-(-w/2), rw=(w/2)-rx;
        if(lw>.01)addLocalBox(g,-w/2+lw/2,0,0,lw,curH,d,[wallMat,wallMat,cutMat,wallMat,wallMat,wallMat]);
        if(rw>.01)addLocalBox(g,rx+rw/2,0,0,rw,curH,d,[wallMat,wallMat,cutMat,wallMat,wallMat,wallMat]);
      }else{
        // 반원 아치 프로파일을 Shape + ExtrudeGeometry로 정밀 생성
        const shape=new THREE.Shape();
        shape.moveTo(-w/2,0);
        shape.lineTo(-w/2,curH);
        shape.lineTo(w/2,curH);
        shape.lineTo(w/2,0);
        shape.lineTo(rx,0);
        shape.lineTo(rx,springY);
        shape.absarc(cax,springY,r,0,Math.PI,false);
        shape.lineTo(lx,0);
        shape.closePath();
        const geo=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:28});
        geo.translate(0,0,-d/2);
        const mesh=new THREE.Mesh(geo,[wallMat,wallMat]);
        mesh.castShadow=true;mesh.receiveShadow=true;
        g.add(mesh);
      }
    }else if(item.type==='fridge'){
      // 사진 기반 메탈 그레이 상냉장·하냉동 2도어 냉장고 (기본 60×66×185cm)
      const h=item.h||1.85, foot=.025, bodyH=h-foot;
      const splitY=foot+bodyH*.39; // 아래 냉동 39%, 위 냉장 61%
      // 바닥 받침발
      for(const sx of [-1,1])for(const sz of [-1,1]){
        addLocalBox(g,sx*(w/2-.06),0,sz*(d/2-.06),.04,foot,.04,furnMaterials.screen);
      }
      // 다크 그레이 본체
      addLocalBox(g,0,foot,-.02,w,bodyH,d-.04,furnMaterials.fridgeBody);
      // 아래 냉동실 메탈 도어
      addLocalBox(g,0,foot+.006,d/2-.02,w-.006,splitY-foot-.024,.04,furnMaterials.fridgeDoor);
      // 위 냉장실 메탈 도어
      addLocalBox(g,0,splitY+.014,d/2-.02,w-.006,h-(splitY+.014)-.004,.04,furnMaterials.fridgeDoor);
      // 도어 경계 실버 트림 띠
      addLocalBox(g,0,splitY-.004,d/2+.001,w-.008,.018,.008,furnMaterials.fridgeTrim);
      // 상단 작은 로고 포인트
      addLocalBox(g,0,h-.14,d/2+.002,.07,.012,.004,furnMaterials.fridgeTrim);
    }else if(item.type==='wash_tower'){
      const h=item.h||1.89, r=Math.min(w,d,h*.45)*.33;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.pureWhite);
      addLocalBox(g,0,h*.48,d/2+.006,w-.04,.11,.012,furnMaterials.screen);
      for(const cy of [h*.25,h*.75]){
        const rim=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.026,36),materials.frame);
        rim.rotation.x=Math.PI/2;rim.position.set(0,cy,d/2+.01);rim.castShadow=true;g.add(rim);
        const glass=new THREE.Mesh(new THREE.CylinderGeometry(r*.78,r*.78,.03,36),furnMaterials.screen);
        glass.rotation.x=Math.PI/2;glass.position.set(0,cy,d/2+.014);g.add(glass);
      }
    }else if(item.type==='wardrobe'){
      const h=item.h||1.95;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.wardrobe);
      addLocalBox(g,0,.04,d/2+.006,.008,Math.max(.08,h-.08),.01,furnMaterials.woodDark);
      addLocalBox(g,-.05,h*.48,d/2+.015,.02,.18,.02,materials.metal);
      addLocalBox(g,.05,h*.48,d/2+.015,.02,.18,.02,materials.metal);
    }else if(item.type==='dresser'){
      const h=item.h||.85;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.wood);
      for(let i=0;i<3;i++){
        const y=.06+i*(h-.10)/3;
        addLocalBox(g,0,y,d/2+.006,w-.06,Math.max(.04,(h-.16)/3),.012,furnMaterials.wardrobe);
        addLocalBox(g,0,y+(h-.16)/6,d/2+.016,.14,.02,.018,materials.metal);
      }
    }else if(item.type==='bookshelf'){
      const h=item.h||1.80, t=.03;
      addLocalBox(g,-w/2+t/2,0,0,t,h,d,furnMaterials.woodDark);
      addLocalBox(g,w/2-t/2,0,0,t,h,d,furnMaterials.woodDark);
      addLocalBox(g,0,0,-d/2+.01,w,h,.02,furnMaterials.wood);
      for(let i=0;i<=4;i++)addLocalBox(g,0,i*(h-t)/4,0,w-t*2,t,d,furnMaterials.wood);
    }else if(item.type==='tvstand'||item.type==='tv_set'){
      const h=item.h||.46;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.pureWhite);
      addLocalBox(g,0,h,0,w+.01,.02,d+.01,furnMaterials.softWhite);
      addLocalBox(g,0,.04,d/2+.005,.008,Math.max(.08,h-.08),.008,furnMaterials.softWhite);
      const tvW=Math.min(w*.82,1.35), tvH=tvW*.58;
      addLocalBox(g,0,h+.02,0,.22,.06,.14,materials.metal);
      addLocalBox(g,0,h+.08,0,tvW,tvH,.04,furnMaterials.screen);
    }else{
      const h=item.h||.75;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.generic);
      addLocalBox(g,0,h,0,w+.01,.02,d+.01,furnMaterials.wood);
    }
    customFurniture.add(g);
  }
}

// 상단 탭 전환 (3D 둘러보기 ↔ 인테리어 배치 ↔ 금액 계산기)
function setMode(mode){
  const is3D=mode==='3d';
  const isInterior=mode==='interior';
  const isBudget=mode==='budget';
  $('workspace').dataset.mode=mode;
  $('tab-3d').classList.toggle('active',is3D);
  $('tab-3d').setAttribute('aria-selected',String(is3D));
  $('tab-interior').classList.toggle('active',isInterior);
  $('tab-interior').setAttribute('aria-selected',String(isInterior));
  $('tab-budget')?.classList.toggle('active',isBudget);
  $('tab-budget')?.setAttribute('aria-selected',String(isBudget));
  $('sidebar-3d').hidden=!is3D;
  $('stage').hidden=!is3D;
  $('sidebar-interior').hidden=!isInterior;
  $('interior-stage').hidden=!isInterior;
  if($('budget-stage'))$('budget-stage').hidden=!isBudget;
  if(is3D){
    requestAnimationFrame(()=>resize());
  }
}

$('tab-3d').addEventListener('click',()=>setMode('3d'));
$('tab-interior').addEventListener('click',()=>setMode('interior'));
$('tab-budget')?.addEventListener('click',()=>setMode('budget'));

let currentCustomItems=[];
// ===== 키 178cm · 100kg 체형 남자 3D 산책 애니메이션 =====
const walkerRoot=new THREE.Group();
walkerRoot.visible=false;
model.add(walkerRoot);

const walkerParts=(()=>{
  const skin=new THREE.MeshStandardMaterial({color:0xeec9ad,roughness:.74});
  const hair=new THREE.MeshStandardMaterial({color:0x231e1b,roughness:.85});
  const shirt=new THREE.MeshStandardMaterial({color:0x2d4859,roughness:.78});
  const pants=new THREE.MeshStandardMaterial({color:0x2c333a,roughness:.84});
  const shoes=new THREE.MeshStandardMaterial({color:0xededeb,roughness:.65});

  const body=new THREE.Group();
  walkerRoot.add(body);

  // 머리 (정수리 높이 정확히 1.78m)
  const head=new THREE.Mesh(new THREE.SphereGeometry(.12,24,18),skin);
  head.scale.set(1.04,1.02,1.02);
  head.position.set(0,1.652,0);head.castShadow=true;body.add(head);
  // 짧은 남성 헤어
  const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.126,24,16,0,Math.PI*2,0,Math.PI*.52),hair);
  hairCap.scale.set(1.04,1.02,1.02);
  hairCap.position.set(0,1.662,-.008);hairCap.castShadow=true;body.add(hairCap);
  for(const ex of [-.04,.04]){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.013,8,8),hair);
    eye.position.set(ex,1.655,.108);body.add(eye);
  }
  // 굵은 목
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.056,.064,.09,16),skin);
  neck.position.set(0,1.495,0);body.add(neck);
  // 든든한 상체 (178cm 100kg 체형: 넓은 어깨 + 볼륨감 있는 가슴·복부)
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.175,.168,.58,20),shirt);
  torso.scale.set(1.24,1,.92);torso.position.set(0,1.15,0);torso.castShadow=true;body.add(torso);
  const belly=new THREE.Mesh(new THREE.SphereGeometry(.172,20,16),shirt);
  belly.scale.set(1.18,1.05,.96);belly.position.set(0,1.04,.045);belly.castShadow=true;body.add(belly);

  function makeLimb(rTop,rBot,len,mat,shoeMat){
    const pivot=new THREE.Group();
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBot,len,16),mat);
    mesh.position.set(0,-len/2,0);mesh.castShadow=true;pivot.add(mesh);
    if(shoeMat){
      const foot=new THREE.Mesh(new THREE.BoxGeometry(.095,.058,.20),shoeMat);
      foot.position.set(0,-len+.029,.04);foot.castShadow=true;pivot.add(foot);
    }
    return pivot;
  }

  const leftArm=makeLimb(.062,.048,.54,shirt,null);
  leftArm.position.set(-.245,1.39,0);body.add(leftArm);
  const rightArm=makeLimb(.062,.048,.54,shirt,null);
  rightArm.position.set(.245,1.39,0);body.add(rightArm);

  const leftLeg=makeLimb(.086,.058,.86,pants,shoes);
  leftLeg.position.set(-.105,.86,0);body.add(leftLeg);
  const rightLeg=makeLimb(.086,.058,.86,pants,shoes);
  rightLeg.position.set(.105,.86,0);body.add(rightLeg);

  return {body,leftArm,rightArm,leftLeg,rightLeg};
})();

const GRID_STEP=10, GRID_W=80, GRID_H=50;
let walkGrid=new Uint8Array(GRID_W*GRID_H);
let baseWalkGrid=new Uint8Array(GRID_W*GRID_H);
const WALK_TARGETS=[
  {x:495,z:160,name:'거실'},
  {x:160,z:150,name:'큰방'},
  {x:120,z:235,name:'큰방'},
  {x:520,z:260,name:'주방'},
  {x:140,z:405,name:'작은방'},
  {x:480,z:315,name:'현관 앞'},
  {x:730,z:115,name:'보일러·세탁실'},
  {x:380,z:120,name:'거실'}
];
let walkActive=false, walkPath=[], walkPathIdx=0, walkTargetIdx=0;
let walkPos={x:495,z:160}, walkYaw=0, walkPhase=0, lastWalkTime=0, walkPauseUntil=0;
let walkAction=null, pendingInteract=null, walkStepsSinceInteract=0; // 침대 눕기 / 소파 앉기 상태

function ptInPerimeter(x,z){
  const poly=plan.perimeter;let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [xi,zi]=poly[i],[xj,zj]=poly[j];
    if(((zi>z)!==(zj>z))&&(x<((xj-xi)*(z-zi))/(zj-zi)+xi))inside=!inside;
  }
  return inside;
}

function rebuildWalkGrid(){
  walkGrid.fill(0);
  baseWalkGrid.fill(0);
  const pad=15; // 문·침대 옆 통로 통과 가능한 체격 반경 여유 (cm)
  const staticObs=[
    ...plan.outerWalls,...plan.innerWalls,...plan.windows,
    [740,220,60,160],[620,320,120,60],[440,400,30,55],[300,458,46,29],[375,430,36,58]
  ];
  const furnObs=[];
  for(const item of currentCustomItems){
    if(item.type==='arch_wall'){
      // 아치형 가벽은 양쪽 막힌 벽만 장애물, 가운데 아치 문은 통과 가능!
      const {left,right}=getArchDoorRange(item);
      const isVert=(item.rotation%180)!==0;
      const segs=[];
      const lw=left-(-item.w/2), rw=(item.w/2)-right;
      if(lw>2)segs.push({c:(-item.w/2+left)/2, len:lw});
      if(rw>2)segs.push({c:(right+item.w/2)/2, len:rw});
      const sign=(item.rotation===180||item.rotation===270)?-1:1;
      for(const s of segs){
        if(!isVert)furnObs.push([item.x+s.c*sign-s.len/2, item.z-item.d/2, s.len, item.d]);
        else furnObs.push([item.x-item.d/2, item.z+s.c*sign-s.len/2, item.d, s.len]);
      }
      continue;
    }
    if(item.type==='l_desk'){
      const ld=getLDeskDims(item);
      const localRects=[
        [-ld.w/2,-ld.d/2,ld.w/2,-ld.d/2+ld.topDepth],
        item.flipX
          ? [-ld.w/2,-ld.d/2+ld.topDepth,-ld.w/2+ld.sideWidth,ld.d/2]
          : [ld.w/2-ld.sideWidth,-ld.d/2+ld.topDepth,ld.w/2,ld.d/2]
      ];
      const rad=((item.rotation||0)*Math.PI)/180;
      const cos=Math.round(Math.cos(rad)), sin=Math.round(Math.sin(rad));
      for(const [x1,z1,x2,z2] of localRects){
        const pts=[[x1,z1],[x2,z1],[x2,z2],[x1,z2]].map(([lx,lz])=>[item.x+lx*cos-lz*sin,item.z+lx*sin+lz*cos]);
        const mnX=Math.min(...pts.map(p=>p[0])), mxX=Math.max(...pts.map(p=>p[0]));
        const mnZ=Math.min(...pts.map(p=>p[1])), mxZ=Math.max(...pts.map(p=>p[1]));
        furnObs.push([mnX,mnZ,mxX-mnX,mxZ-mnZ]);
      }
      continue;
    }
    const rot=(item.rotation%180)!==0;
    const w=rot?item.d:item.w, d=rot?item.w:item.d;
    furnObs.push([item.x-w/2,item.z-d/2,w,d]);
  }
  for(let gz=0;gz<GRID_H;gz++){
    const z=gz*GRID_STEP+5;
    for(let gx=0;gx<GRID_W;gx++){
      const x=gx*GRID_STEP+5;
      const idx=gz*GRID_W+gx;
      if(!ptInPerimeter(x,z)){baseWalkGrid[idx]=1;walkGrid[idx]=1;continue;}
      let hitStatic=false;
      for(const [ox,oz,ow,od] of staticObs){
        if(x>=ox-pad&&x<=ox+ow+pad&&z>=oz-pad&&z<=oz+od+pad){hitStatic=true;break;}
      }
      if(hitStatic){baseWalkGrid[idx]=1;walkGrid[idx]=1;continue;}
      for(const [ox,oz,ow,od] of furnObs){
        if(x>=ox-pad&&x<=ox+ow+pad&&z>=oz-pad&&z<=oz+od+pad){walkGrid[idx]=1;break;}
      }
    }
  }
}
rebuildWalkGrid();

function findNearestFree(x,z,grid=walkGrid){
  const sx=Math.max(0,Math.min(GRID_W-1,Math.floor(x/GRID_STEP)));
  const sz=Math.max(0,Math.min(GRID_H-1,Math.floor(z/GRID_STEP)));
  if(!grid[sz*GRID_W+sx])return [sx,sz];
  for(let r=1;r<12;r++){
    for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
      const nx=sx+dx,nz=sz+dz;
      if(nx>=0&&nx<GRID_W&&nz>=0&&nz<GRID_H&&!grid[nz*GRID_W+nx])return [nx,nz];
    }
  }
  return [sx,sz];
}

function computeWalkPath(fromX,fromZ,toX,toZ,grid=walkGrid){
  const [sx,sz]=findNearestFree(fromX,fromZ,grid);
  const [tx,tz]=findNearestFree(toX,toZ,grid);
  const total=GRID_W*GRID_H;
  const visited=new Uint8Array(total);
  const prev=new Int32Array(total).fill(-1);
  const q=new Int32Array(total);
  let head=0,tail=0;
  const startIdx=sz*GRID_W+sx, targetIdx=tz*GRID_W+tx;
  q[tail++]=startIdx;visited[startIdx]=1;
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  let found=false;
  while(head<tail){
    const cur=q[head++];
    if(cur===targetIdx){found=true;break;}
    const cx=cur%GRID_W, cz=(cur-cx)/GRID_W;
    for(const [dx,dz] of dirs){
      const nx=cx+dx, nz=cz+dz;
      if(nx<0||nx>=GRID_W||nz<0||nz>=GRID_H)continue;
      const ni=nz*GRID_W+nx;
      if(visited[ni]||grid[ni])continue;
      if(dx&&dz&&(grid[cz*GRID_W+nx]||grid[nz*GRID_W+cx]))continue;
      visited[ni]=1;prev[ni]=cur;q[tail++]=ni;
    }
  }
  if(!found)return [];
  const raw=[];
  for(let p=targetIdx;p!==-1;p=prev[p]){
    const px0=p%GRID_W, pz0=(p-px0)/GRID_W;
    raw.push({x:px0*GRID_STEP+5,z:pz0*GRID_STEP+5});
  }
  raw.reverse();
  const smooth=[raw[0]];
  for(let i=2;i<raw.length-1;i+=2)smooth.push(raw[i]);
  if(raw.length>1)smooth.push(raw[raw.length-1]);
  return smooth;
}

function findBlockingFurniture(fromX,fromZ,toX,toZ){
  if(!currentCustomItems.length)return null;
  const basePath=computeWalkPath(fromX,fromZ,toX,toZ,baseWalkGrid);
  if(!basePath.length)return null;
  const pad=22;
  for(const pt of basePath){
    for(const item of currentCustomItems){
      const rot=(item.rotation%180)!==0;
      const hw=(rot?item.d:item.w)/2+pad, hd=(rot?item.w:item.d)/2+pad;
      if(Math.abs(pt.x-item.x)<=hw&&Math.abs(pt.z-item.z)<=hd)return item;
    }
  }
  return null;
}

function resetWalkerPose(){
  walkerParts.body.position.set(0,0,0);
  walkerParts.body.rotation.set(0,0,0);
  walkerParts.leftLeg.rotation.set(0,0,0);
  walkerParts.rightLeg.rotation.set(0,0,0);
  walkerParts.leftArm.rotation.set(0,0,0);
  walkerParts.rightArm.rotation.set(0,0,0);
}

function findReachableInteractPath(item){
  const rotRad=THREE.MathUtils.degToRad(item.rotation||0);
  const cos=Math.cos(rotRad), sin=Math.sin(rotRad);
  const locals=item.type==='sofa'
    ? [[0,item.d/2+26],[-item.w/3,item.d/2+26],[item.w/3,item.d/2+26],[0,-item.d/2-26],[item.w/2+26,0],[-item.w/2-26,0]]
    : [[item.w/2+24,0],[-item.w/2-24,0],[item.w/2+24,item.d/3],[-item.w/2-24,item.d/3],[item.w/2+24,-item.d/3],[-item.w/2-24,-item.d/3],[0,item.d/2+24],[0,-item.d/2-24]];
  for(const [lx,lz] of locals){
    const wx=item.x+lx*cos-lz*sin;
    const wz=item.z+lx*sin+lz*cos;
    if(!ptInPerimeter(wx,wz))continue;
    const [gx,gz]=findNearestFree(wx,wz);
    const fx=gx*GRID_STEP+5, fz=gz*GRID_STEP+5;
    if(Math.hypot(fx-wx,fz-wz)>35)continue;
    const path=computeWalkPath(walkPos.x,walkPos.z,fx,fz);
    if(path.length>0)return {path,spot:{x:fx,z:fz}};
  }
  return null;
}

function pickNextWalkPath(){
  pendingInteract=null;
  const interactables=currentCustomItems.filter(i=>i.type==='bed'||i.type==='sofa');
  if(interactables.length&&walkStepsSinceInteract>=2){
    const shuffled=[...interactables].sort(()=>Math.random()-.5);
    for(const chosen of shuffled){
      const res=findReachableInteractPath(chosen);
      if(res){
        walkPath=res.path;walkPathIdx=res.path.length>1?1:0;
        pendingInteract={item:chosen,returnPos:res.spot};
        walkStepsSinceInteract=0;
        return true;
      }
    }
  }
  walkStepsSinceInteract++;
  let announcedBlock=false;
  for(let tries=0;tries<WALK_TARGETS.length;tries++){
    walkTargetIdx=(walkTargetIdx+1)%WALK_TARGETS.length;
    const tgt=WALK_TARGETS[walkTargetIdx];
    const path=computeWalkPath(walkPos.x,walkPos.z,tgt.x,tgt.z);
    if(path.length>1){walkPath=path;walkPathIdx=1;return true;}
    blockedCountRecent++;
    if(!announcedBlock&&walkActive){
      const blocker=findBlockingFurniture(walkPos.x,walkPos.z,tgt.x,tgt.z);
      if(blocker){
        showBubble(`${blocker.name} 때문에 ${tgt.name}에 갈 수 없어`,true,performance.now(),3200);
        announcedBlock=true;
      }
    }
  }
  walkPath=[];return false;
}

function showBubble(text,cramped,time,duration=2400){
  bubbleEl.textContent=text;
  bubbleEl.classList.toggle('cramped',cramped);
  bubbleEl.hidden=false;
  bubbleUntil=time+duration;
  nextBubbleAt=time+8500+Math.random()*4500;
}

function startFurnitureAction(item,returnPos,time){
  resetWalkerPose();
  const rotY=-THREE.MathUtils.degToRad(item.rotation||0);
  walkerRoot.position.set(px(item.x),0,pz(item.z));
  walkerRoot.rotation.y=rotY;
  if(item.type==='bed'){
    const bedTopY=(item.h||.52)*.92;
    walkerParts.body.rotation.x=-Math.PI/2;
    walkerParts.body.position.set(0,bedTopY+.15,.82);
    walkerParts.leftArm.rotation.z=.12;
    walkerParts.rightArm.rotation.z=-.12;
    const lines=['침대 편하다~','잠깐 쉬어야지','5분만 더 누워있을까','역시 이불 밖은 위험해','꿀잠 자겠다'];
    showBubble(lines[Math.floor(Math.random()*lines.length)],false,time,2000);
    walkAction={kind:'bed',until:time+2000,returnPos,bubbleY:bedTopY+.58};
  }else{
    const seatY=Math.min(.42,(item.h||.78)*.48);
    walkerParts.body.position.set(0,seatY-.78,.10);
    walkerParts.leftLeg.rotation.x=-Math.PI/2.15;
    walkerParts.rightLeg.rotation.x=-Math.PI/2.15;
    walkerParts.leftArm.rotation.x=-.35;
    walkerParts.rightArm.rotation.x=-.35;
    const lines=['소파 푹신하네','여기서 쉬기 좋다','TV나 좀 볼까','아이고 편하다','커피 한 잔 딱이네'];
    showBubble(lines[Math.floor(Math.random()*lines.length)],false,time,2000);
    walkAction={kind:'sofa',until:time+2000,returnPos,bubbleY:1.52};
  }
}

function updateWalker(time){
  if(!walkActive){lastWalkTime=time;return;}
  const dt=Math.min(.05,Math.max(0,(time-(lastWalkTime||time))/1000));
  lastWalkTime=time;

  if(walkAction){
    if(time>=walkAction.until){
      walkPos={x:walkAction.returnPos.x,z:walkAction.returnPos.z};
      walkAction=null;
      resetWalkerPose();
      walkerRoot.position.set(px(walkPos.x),0,pz(walkPos.z));
      pickNextWalkPath();
    }
    return;
  }

  maybeTriggerBubble(time);

  if(time<walkPauseUntil){
    walkerParts.leftLeg.rotation.x*=.85;walkerParts.rightLeg.rotation.x*=.85;
    walkerParts.leftArm.rotation.x*=.85;walkerParts.rightArm.rotation.x*=.85;
    walkerParts.body.position.y*=.85;
    return;
  }

  if(walkPathIdx>=walkPath.length){
    if(pendingInteract){
      const {item,returnPos}=pendingInteract;
      pendingInteract=null;
      if(currentCustomItems.some(i=>i.id===item.id)){
        startFurnitureAction(item,returnPos,time);
        return;
      }
    }
    if(!pickNextWalkPath()){walkPauseUntil=time+1200;return;}
  }
  const target=walkPath[walkPathIdx];
  const dx=target.x-walkPos.x, dz=target.z-walkPos.z;
  const dist=Math.hypot(dx,dz);
  const speed=95;
  if(dist<8){
    walkPos.x=target.x;walkPos.z=target.z;walkPathIdx++;
    if(walkPathIdx>=walkPath.length&&!pendingInteract)walkPauseUntil=time+650;
  }else{
    const step=Math.min(dist,speed*dt);
    walkPos.x+=(dx/dist)*step;
    walkPos.z+=(dz/dist)*step;
    const targetYaw=Math.atan2(dx,dz);
    let diff=targetYaw-walkYaw;
    while(diff>Math.PI)diff-=Math.PI*2;
    while(diff<-Math.PI)diff+=Math.PI*2;
    walkYaw+=diff*Math.min(1,dt*10);
    walkPhase+=dt*7.5;
    const swing=Math.sin(walkPhase);
    walkerParts.leftLeg.rotation.x=swing*.55;
    walkerParts.rightLeg.rotation.x=-swing*.55;
    walkerParts.leftArm.rotation.x=-swing*.45;
    walkerParts.rightArm.rotation.x=swing*.45;
    walkerParts.body.position.y=Math.abs(swing)*.024;
  }
  walkerRoot.position.set(px(walkPos.x),0,pz(walkPos.z));
  walkerRoot.rotation.y=walkYaw;
}

$('walk-toggle')?.addEventListener('click',()=>{
  walkActive=!walkActive;
  const btn=$('walk-toggle');
  btn.setAttribute('aria-pressed',String(walkActive));
  btn.innerHTML=walkActive?'<span aria-hidden="true">⏸</span> 산책 정지':'<span aria-hidden="true">▶</span> 산책 재생 (178cm)';
  walkerRoot.visible=walkActive;
  if(walkActive){
    rebuildWalkGrid();
    const [sx,sz]=findNearestFree(walkPos.x,walkPos.z);
    walkPos={x:sx*GRID_STEP+5,z:sz*GRID_STEP+5};
    walkerRoot.position.set(px(walkPos.x),0,pz(walkPos.z));
    walkPath=[];walkPathIdx=0;walkPauseUntil=0;walkAction=null;pendingInteract=null;walkStepsSinceInteract=2;resetWalkerPose();lastWalkTime=performance.now();
    nextBubbleAt=performance.now()+2800;bubbleUntil=0;blockedCountRecent=0;
    pickNextWalkPath();
    announce('키 178cm(100kg) 남자 산책 애니메이션을 시작했습니다.');
  }else{
    announce('산책 애니메이션을 정지했습니다.');
  }
});

// ===== 문 부드러운 열림·닫힘 & 클릭 조작 + 사람 말풍선 =====
let lastDoorTime=0;
function updateDoors(time){
  const dt=Math.min(.05,Math.max(0,(time-(lastDoorTime||time))/1000));
  lastDoorTime=time;
  for(const ds of doorStates){
    // 산책 중 사람이 문 근처에 오면 자동으로 열리고 지나가면 닫힘
    if(walkActive){
      const dist=Math.hypot(walkPos.x-ds.hitPos[0],walkPos.z-ds.hitPos[1]);
      if(dist<92)ds.autoOpen=true;
      else if(dist>118)ds.autoOpen=false;
    }else{
      ds.autoOpen=false;
    }
    const target=ds.autoOpen?1:(ds.manual!==null?ds.manual:(ds.kind==='slide'?0:0.52));
    const speed=ds.kind==='slide'?2.6:3.2;
    if(Math.abs(target-ds.cur)>0.002){
      ds.cur+=Math.sign(target-ds.cur)*Math.min(Math.abs(target-ds.cur),speed*dt);
      applyDoorPose(ds);
    }
  }
}

// 3D 캔버스에서 문 클릭해서 열기/닫기
const raycaster=new THREE.Raycaster();
const pointerNDC=new THREE.Vector2();
let downPos=null;
renderer.domElement.addEventListener('pointerdown',e=>{downPos={x:e.clientX,y:e.clientY};});
renderer.domElement.addEventListener('pointerup',e=>{
  if(!downPos)return;
  const moved=Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y);
  downPos=null;
  if(moved>6)return; // 드래그 회전은 무시
  const rect=renderer.domElement.getBoundingClientRect();
  pointerNDC.x=((e.clientX-rect.left)/rect.width)*2-1;
  pointerNDC.y=-((e.clientY-rect.top)/rect.height)*2+1;
  raycaster.setFromCamera(pointerNDC,camera);
  const allDoorMeshes=doorStates.flatMap(d=>d.hitMeshes);
  const hits=raycaster.intersectObjects(allDoorMeshes,false);
  if(hits.length){
    const id=hits[0].object.userData.doorId;
    const ds=doorStates.find(d=>d.id===id);
    if(ds){
      const isOpen=(ds.manual!==null?ds.manual:ds.cur)>0.45;
      ds.manual=isOpen?0:1;
      announce(`${id==='large'?'큰방':id==='small'?'작은방':id==='bath'?'화장실':'보일러·세탁실'} 문을 ${isOpen?'닫았습니다':'열었습니다'}.`);
    }
  }
});

$('doors-open-all')?.addEventListener('click',()=>{
  for(const ds of doorStates)ds.manual=1;
  announce('모든 문을 열었습니다.');
});
$('doors-close-all')?.addEventListener('click',()=>{
  for(const ds of doorStates)ds.manual=0;
  announce('모든 문을 닫았습니다.');
});

// 사람 머리 위 말풍선 (가끔 자연스럽게 표시)
const bubbleEl=document.createElement('div');
bubbleEl.className='walker-bubble';
bubbleEl.hidden=true;
$('labels').append(bubbleEl);
let bubbleUntil=0, nextBubbleAt=0, blockedCountRecent=0;

function isCurrentSpotCramped(){
  const gx=Math.floor(walkPos.x/GRID_STEP), gz=Math.floor(walkPos.z/GRID_STEP);
  let total=0, blocked=0;
  for(let dz=-5;dz<=5;dz++)for(let dx=-5;dx<=5;dx++){
    const nx=gx+dx, nz=gz+dz;
    if(nx<0||nx>=GRID_W||nz<0||nz>=GRID_H)continue;
    total++;
    if(walkGrid[nz*GRID_W+nx])blocked++;
  }
  const tightRatio=total?blocked/total:0;
  return tightRatio>0.58||blockedCountRecent>0;
}

const GOOD_LINES=[
  '인테리어가 이쁘다','동선이 딱 좋네','집이 아늑하다','오늘 뭐 먹지?',
  '청소 한 번 해야겠다','물 한 잔 마셔야지','집이 제일 편하네',
  '햇빛 잘 들겠다','이 배치 꽤 괜찮은데?','택배 올 거 있었나?'
];
const CRAMPED_LINES=[
  '좀 비좁네','여긴 살짝 좁다','어깨 걸릴 것 같아',
  '조금만 넓히면 좋겠네','가구 위치 좀 옮겨볼까'
];

function maybeTriggerBubble(time){
  if(!walkActive)return;
  if(time<nextBubbleAt)return;
  const cramped=isCurrentSpotCramped();
  const pool=cramped?CRAMPED_LINES:GOOD_LINES;
  bubbleEl.textContent=pool[Math.floor(Math.random()*pool.length)];
  bubbleEl.classList.toggle('cramped',cramped);
  bubbleEl.hidden=false;
  bubbleUntil=time+3200;
  nextBubbleAt=time+8500+Math.random()*4500; // 8.5~13초마다 가끔 등장
  blockedCountRecent=0;
}

function updateWalkerBubble(){
  if(!walkActive||performance.now()>bubbleUntil){
    bubbleEl.hidden=true;
    return;
  }
  const w=host.clientWidth, h=host.clientHeight;
  const bx=walkerRoot.position.x, bz=walkerRoot.position.z;
  const by=walkAction?walkAction.bubbleY:1.98;
  projected.set(bx,by,bz).project(camera);
  const x=(projected.x*.5+.5)*w, y=(-projected.y*.5+.5)*h;
  bubbleEl.hidden=projected.z>1||projected.z<-1||x<20||x>w-20||y<20||y>h-20;
  bubbleEl.style.left=`${x}px`;
  bubbleEl.style.top=`${y}px`;
}

initInterior({
  onChange: items => { currentCustomItems=items||[]; buildCustomFurniture3D(currentCustomItems); rebuildWalkGrid(); },
  onBoilerChange: preset => buildBoiler3D(preset),
  onGo3D: () => setMode('3d')
});
if(location.hash==='#interior')setMode('interior');
else if(location.hash==='#budget')setMode('budget');
