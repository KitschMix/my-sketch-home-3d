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
const hemiLight=new THREE.HemisphereLight(0xe9f5ff,0xc9c1ad,1.6);
scene.add(hemiLight);
const sun=new THREE.DirectionalLight(0xfff6e7,2.3);
sun.position.set(-3,8,-9);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-8;sun.shadow.camera.right=8;sun.shadow.camera.top=8;sun.shadow.camera.bottom=-8;
sun.shadow.normalBias=.035;sun.shadow.bias=-.0004;sun.shadow.radius=4;
scene.add(sun);
const fillLight=new THREE.DirectionalLight(0xd4e8f5,.7);fillLight.position.set(6,5,-5);scene.add(fillLight);
// 밤 모드용 실내 천장 조명 (큰방, 거실, 작은방/화장실 부근)
const roomLights=[
  new THREE.PointLight(0xffdfb0,0,7.5,1.4),
  new THREE.PointLight(0xffdfb0,0,8.5,1.4),
  new THREE.PointLight(0xffdfb0,0,6.5,1.4)
];
for(const rl of roomLights)scene.add(rl);
const model=new THREE.Group();scene.add(model);
const floors=new THREE.Group(), walls=new THREE.Group(), fixtures=new THREE.Group(), customFurniture=new THREE.Group(), dimensions=new THREE.Group();
model.add(floors,walls,fixtures,customFurniture,dimensions);dimensions.visible=false;
const labels=[];let selected='all',view='3d',wallHeight=1,transition=null;
let blindMode='half', lightMode='afternoon', floorTone='natural', wallTone='ivory', furnTone='white';
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const materials={
  wall:new THREE.MeshStandardMaterial({color:0xf0eee8,roughness:.88}),
  cut:new THREE.MeshStandardMaterial({color:0xc8d0ce,roughness:1}),
  oak:new THREE.MeshStandardMaterial({color:0xc7ad8c,roughness:.65}),
  dark:new THREE.MeshStandardMaterial({color:0x36544e,roughness:.62}),
  counter:new THREE.MeshStandardMaterial({color:0xf2f0e7,roughness:.45}),
  white:new THREE.MeshStandardMaterial({color:0xf6f6f0,roughness:.3}),
  blind:new THREE.MeshStandardMaterial({color:0xfbfbfa,roughness:.45}),
  metal:new THREE.MeshStandardMaterial({color:0x9daeb5,metalness:.65,roughness:.25}),
  sink:new THREE.MeshStandardMaterial({color:0x687f83,metalness:.4,roughness:.3}),
  glass:new THREE.MeshStandardMaterial({color:0xaad0dd,transparent:true,opacity:.38,roughness:.12,metalness:.08,depthWrite:false}),
  frame:new THREE.MeshStandardMaterial({color:0x657879,metalness:.2,roughness:.45}),
  base:new THREE.MeshStandardMaterial({color:0xc2cbc9,roughness:.9}),
  entry:new THREE.MeshStandardMaterial({color:0xb2bcb9,roughness:.9})
};
const cm=v=>v/100;
const px=x=>cm(x)-4, pz=z=>cm(z)-2.5;
roomLights[0].position.set(px(160),2.22,pz(150));
roomLights[1].position.set(px(500),2.22,pz(155));
roomLights[2].position.set(px(150),2.22,pz(400));
function box(group,x,z,w,d,h,mat,y=0){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(cm(w),h,cm(d)),mat);
  mesh.position.set(px(x+w/2),y+h/2,pz(z+d/2));mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function cylinder(group,x,z,r,height,mat,y=0,scaleZ=1){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,height,40),mat);mesh.position.set(px(x),y+height/2,pz(z));mesh.scale.z=scaleZ;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function texture(kind,tone='natural'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d');
  if(kind==='wood'){
    const pal=tone==='white'
      ? {base:'#e8e3d9',r:222,g:217,b:207,grain:'rgba(130,120,105,.07)'}
      : tone==='walnut'
      ? {base:'#8d6e4e',r:134,g:102,b:72,grain:'rgba(45,28,15,.13)'}
      : {base:'#d6c5a8',r:197,g:184,b:163,grain:'rgba(100,78,47,.08)'};
    ctx.fillStyle=pal.base;ctx.fillRect(0,0,512,512);
    for(let i=0;i<8;i++){
      const d=(i*7%16);ctx.fillStyle=`rgb(${pal.r+d},${pal.g+d-6},${pal.b+d-14})`;ctx.fillRect(0,i*64,512,63);
      ctx.strokeStyle=pal.grain;ctx.lineWidth=1;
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

// 3D 필드 바닥 동·서·남·북 방위 표시 (큰 창문 = 서향 기준)
function addFieldCompass(label,sub,x,z,isMain=false){
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=isMain?'rgba(24,52,64,0.90)':'rgba(255,255,255,0.88)';
  ctx.strokeStyle=isMain?'rgba(120,196,214,0.9)':'rgba(95,120,128,0.45)';
  ctx.lineWidth=6;
  ctx.beginPath();ctx.roundRect(10,12,300,136,28);ctx.fill();ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle=isMain?'#ffffff':'#20343d';
  ctx.font='700 62px "Malgun Gothic","Segoe UI",sans-serif';
  ctx.fillText(label,160,sub?62:82);
  if(sub){
    ctx.fillStyle=isMain?'#a8dfee':'#5b737b';
    ctx.font='600 26px "Malgun Gothic","Segoe UI",sans-serif';
    ctx.fillText(sub,160,118);
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.18,.59),mat);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(px(x),-.112,pz(z));
  scene.add(mesh);
}
addFieldCompass('서','큰 창문 (서향)',480,-82,true);
addFieldCompass('동','현관 쪽',400,582,false);
addFieldCompass('남','작은·큰방 창',-92,250,false);
addFieldCompass('북','주방·세탁실',892,200,false);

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
    const dropRatio=blindMode==='open'?.08:(blindMode==='closed'?.97:.50);
    const blindTop=top-.025;
    const blindH=Math.max(0,(h-.05)*dropRatio);
    const slatStep=.045;
    if(w>d){
      box(walls,x,z+d/2-1,w,2,h,materials.glass,.85);
      for(const xx of [x,x+w/2-1,x+w-2])box(walls,xx,z,2,d,h,materials.frame,.85);
      box(walls,x,z,w,d,.025,materials.frame,.85);box(walls,x,z,w,d,.025,materials.frame,top-.025);
      // 창문 흰색 블라인드
      if(h>.12){
        box(walls,x+3,z+d/2-1.8,w-6,3.6,.032,materials.blind,blindTop-.032);
        for(let sy=blindTop-.055;sy>=blindTop-blindH;sy-=slatStep){
          box(walls,x+4,z+d/2-1.2,w-8,2.4,.012,materials.blind,sy);
        }
      }
    }else{
      box(walls,x+w/2-1,z,2,d,h,materials.glass,.85);
      for(const zz of [z,z+d/2-1,z+d-2])box(walls,x,zz,w,2,h,materials.frame,.85);
      box(walls,x,z,w,d,.025,materials.frame,.85);box(walls,x,z,w,d,.025,materials.frame,top-.025);
      // 창문 흰색 블라인드
      if(h>.12){
        box(walls,x+w/2-1.8,z+3,3.6,d-6,.032,materials.blind,blindTop-.032);
        for(let sy=blindTop-.055;sy>=blindTop-blindH;sy-=slatStep){
          box(walls,x+w/2-1.2,z+4,2.4,d-8,.012,materials.blind,sy);
        }
      }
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
  updateFurnitureDoors(time);
  controls.update();renderer.render(scene,camera);updateLabels();updateWalkerBubble();
}
renderer.setAnimationLoop(frame);
$('wall-height').value=String(wallHeight);
$('show-labels').checked=true;$('show-fixtures').checked=true;$('show-custom-furniture').checked=true;$('show-dimensions').checked=false;
$('loading').hidden=true;stage.dataset.ready='true';stage.dataset.view='3d';announce('3D 공간을 열었습니다.');

// ===== 시간대 조명 · 바닥/벽지/가구 색감 · 블라인드 제어 =====
function applyLightingMode(mode){
  lightMode=mode;
  stage.classList.toggle('night-mode',mode==='night');
  if(mode==='morning'){
    hemiLight.color.setHex(0xfff4e2);hemiLight.groundColor.setHex(0xd6cbb8);hemiLight.intensity=1.55;
    sun.color.setHex(0xffeed1);sun.intensity=2.15;sun.position.set(-2,7.5,9); // 아침: 동쪽(+Z)에서 햇빛
    fillLight.color.setHex(0xdceefa);fillLight.intensity=.65;
    for(const rl of roomLights)rl.intensity=0;
    renderer.toneMappingExposure=.96;
  }else if(mode==='night'){
    hemiLight.color.setHex(0x526b88);hemiLight.groundColor.setHex(0x28323c);hemiLight.intensity=.52;
    sun.color.setHex(0x6e8cb8);sun.intensity=.42;sun.position.set(-5,9,4);
    fillLight.color.setHex(0x3a4d63);fillLight.intensity=.22;
    roomLights[0].intensity=2.6;roomLights[1].intensity=3.2;roomLights[2].intensity=2.4;
    renderer.toneMappingExposure=1.08;
  }else{
    hemiLight.color.setHex(0xe9f5ff);hemiLight.groundColor.setHex(0xc9c1ad);hemiLight.intensity=1.6;
    sun.color.setHex(0xfff6e7);sun.intensity=2.3;sun.position.set(-3,8,-9); // 오후: 서쪽(-Z, 큰 창문)에서 햇빛
    fillLight.color.setHex(0xd4e8f5);fillLight.intensity=.7;
    for(const rl of roomLights)rl.intensity=0;
    renderer.toneMappingExposure=.95;
  }
}

function applyFloorTone(tone){
  floorTone=tone;
  const oldMap=wood.map;
  wood.map=texture('wood',tone);
  wood.needsUpdate=true;
  if(oldMap)oldMap.dispose();
}

let mintWallTex=null;
function getMintWallTexture(){
  if(mintWallTex)return mintWallTex;
  const c=document.createElement('canvas');c.width=256;c.height=256;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#c4ddd3';ctx.fillRect(0,0,256,256);
  ctx.strokeStyle='rgba(128,158,148,0.26)';ctx.lineWidth=1;
  for(let i=0;i<256;i+=4){
    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();
  }
  ctx.fillStyle='rgba(255,255,255,0.14)';
  for(let y=0;y<256;y+=8)for(let x=(y%16?0:4);x<256;x+=8)ctx.fillRect(x,y,2,2);
  mintWallTex=new THREE.CanvasTexture(c);
  mintWallTex.wrapS=mintWallTex.wrapT=THREE.RepeatWrapping;
  mintWallTex.colorSpace=THREE.SRGBColorSpace;
  mintWallTex.repeat.set(4,4);
  return mintWallTex;
}

function applyWallTone(tone){
  wallTone=tone;
  if(tone==='mint'){
    materials.wall.map=getMintWallTexture();
    materials.wall.color.setHex(0xedf7f3);
  }else{
    materials.wall.map=null;
    const hex=tone==='white'?0xfafaf8:(tone==='gray'?0xdce0e2:0xf0eee8);
    materials.wall.color.setHex(hex);
  }
  materials.wall.needsUpdate=true;
}

function applyFurnTone(tone){
  furnTone=tone;
  if(tone==='wood'){
    furnMaterials.pureWhite.color.setHex(0xe4d5c1);
    furnMaterials.softWhite.color.setHex(0xd3c1a8);
    furnMaterials.wardrobe.color.setHex(0xd8c3a5);
    furnMaterials.wood.color.setHex(0xb89468);
    furnMaterials.bedFrame.color.setHex(0x9e7a52);
  }else if(tone==='charcoal'){
    furnMaterials.pureWhite.color.setHex(0x4b555b);
    furnMaterials.softWhite.color.setHex(0x3b4449);
    furnMaterials.wardrobe.color.setHex(0x454e54);
    furnMaterials.wood.color.setHex(0x6f5c4a);
    furnMaterials.bedFrame.color.setHex(0x4a4540);
  }else{
    furnMaterials.pureWhite.color.setHex(0xfafafa);
    furnMaterials.softWhite.color.setHex(0xeeeff1);
    furnMaterials.wardrobe.color.setHex(0xebe7de);
    furnMaterials.wood.color.setHex(0xc9ad86);
    furnMaterials.bedFrame.color.setHex(0xb89c78);
  }
}

function bindSegGroup(selector,attr,handler){
  const btns=[...document.querySelectorAll(selector)];
  for(const b of btns){
    b.addEventListener('click',()=>{
      for(const o of btns)o.classList.remove('selected');
      b.classList.add('selected');
      handler(b.dataset[attr]);
    });
  }
}
bindSegGroup('[data-light]','light',m=>{applyLightingMode(m);announce(`조명을 ${m==='morning'?'아침':m==='night'?'밤(실내등)':'오후'} 모드로 바꿨습니다.`);});
bindSegGroup('[data-blind]','blind',m=>{blindMode=m;buildWalls();announce(`창문 흰색 블라인드를 ${m==='open'?'올렸습니다':m==='closed'?'내렸습니다':'반만 내렸습니다'}.`);});
bindSegGroup('[data-floor]','floor',t=>{applyFloorTone(t);announce('바닥 마루 색감을 변경했습니다.');});
bindSegGroup('[data-walltone]','walltone',t=>{applyWallTone(t);announce('벽지 색감을 변경했습니다.');});
bindSegGroup('[data-furntone]','furntone',t=>{applyFurnTone(t);announce('가구 기본 색감을 변경했습니다.');});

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
  acBody:new THREE.MeshStandardMaterial({color:0xf7fafb,roughness:.32}),
  acLedOff:new THREE.MeshStandardMaterial({color:0x7e8e94,roughness:.4}),
  acLedOn:new THREE.MeshStandardMaterial({color:0x39b8ff,emissive:0x1b8ce0,emissiveIntensity:1.2,roughness:.2}),
  generic:new THREE.MeshStandardMaterial({color:0xf4f6f7,roughness:.55})
};

const openFurnIds=new Set();
let furnInteractables=[];

function addLocalBox(parent,x,y,z,w,h,d,mat){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y+h/2,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}

function buildCustomFurniture3D(items){
  clearGroup(customFurniture);
  furnInteractables=[];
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
      const h=item.h||.82, t=.024, isOpen=openFurnIds.has(item.id);
      addLocalBox(g,0,0,-.01,w,t,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,h,0,w+.01,.02,d+.01,furnMaterials.softWhite);
      addLocalBox(g,-w/2+t/2,0,-.01,t,h,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,w/2-t/2,0,-.01,t,h,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,0,-d/2+t/2,w,h,t,furnMaterials.softWhite);
      addLocalBox(g,0,h*.5,-.01,w-t*2,t*.8,d-.04,furnMaterials.softWhite);
      const doors=w>=1.0?3:2, dw=(w-.01)/doors;
      const pivots=[];
      for(let i=0;i<doors;i++){
        const openRight=i>=Math.floor(doors/2);
        const hingeX=-w/2+(i+(openRight?1:0))*(w/doors);
        const pivot=new THREE.Group();
        pivot.position.set(hingeX,0,d/2-.01);
        const panelX=openRight?-dw/2:dw/2;
        addLocalBox(pivot,panelX,.015,0,dw-.008,h-.025,.02,furnMaterials.pureWhite);
        addLocalBox(pivot,openRight?-dw+.06:dw-.06,Math.max(.12,h-.14),.016,.06,.018,.018,materials.metal);
        g.add(pivot);
        pivots.push({pivot,dir:openRight?1:-1});
      }
      const apply=v=>{for(const p of pivots)p.pivot.rotation.y=p.dir*1.45*v;};
      const state={id:item.id,name:item.name||'수납장',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
    }else if(item.type==='cabinet2'){
      const h=item.h||1.80, t=.03, lowerH=h*.48, isOpen=openFurnIds.has(item.id);
      addLocalBox(g,0,0,-.01,w,t,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,lowerH-t,-.01,w,t,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,-w/2+t/2,0,-.01,t,lowerH,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,w/2-t/2,0,-.01,t,lowerH,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,0,-d/2+t/2,w,lowerH,t,furnMaterials.softWhite);
      addLocalBox(g,0,lowerH*.48,-.01,w-t*2,t*.8,d-.04,furnMaterials.softWhite);
      const dw=w/2-.006;
      const lp=new THREE.Group();lp.position.set(-w/2,0,d/2-.01);
      addLocalBox(lp,dw/2,.015,0,dw,lowerH-.03,.02,furnMaterials.pureWhite);
      addLocalBox(lp,dw-.05,lowerH-.16,.016,.02,.12,.018,materials.metal);
      const rp=new THREE.Group();rp.position.set(w/2,0,d/2-.01);
      addLocalBox(rp,-dw/2,.015,0,dw,lowerH-.03,.02,furnMaterials.pureWhite);
      addLocalBox(rp,-dw+.05,lowerH-.16,.016,.02,.12,.018,materials.metal);
      g.add(lp,rp);
      const apply=v=>{lp.rotation.y=-1.48*v;rp.rotation.y=1.48*v;};
      const state={id:item.id,name:item.name||'수납장',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      addLocalBox(g,-w/2+t/2,lowerH,0,t,h-lowerH,d,furnMaterials.pureWhite);
      addLocalBox(g,w/2-t/2,lowerH,0,t,h-lowerH,d,furnMaterials.pureWhite);
      addLocalBox(g,0,lowerH,-d/2+.01,w,h-lowerH,.02,furnMaterials.softWhite);
      for(let i=1;i<=3;i++)addLocalBox(g,0,lowerH+i*((h-lowerH)/3)-t,0,w-t*2,t,d,furnMaterials.pureWhite);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
    }else if(item.type==='slim_cab'){
      const h=item.h||1.80, gap=.032, mid=h*.49, t=.022, isOpen=openFurnIds.has(item.id);
      addLocalBox(g,0,0,-.01,w,t,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,h-t,-.01,w,t,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,-w/2+t/2,0,-.01,t,h,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,w/2-t/2,0,-.01,t,h,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,0,-d/2+t/2,w,h,t,furnMaterials.softWhite);
      addLocalBox(g,0,mid-gap/2,-.01,w-t*2,gap,d-.02,furnMaterials.softWhite);
      const topDoor=new THREE.Group();topDoor.position.set(w/2,0,d/2-.01);
      addLocalBox(topDoor,-w/2,mid+gap/2,0,w-.006,h-(mid+gap/2)-.008,.02,furnMaterials.pureWhite);
      const botDoor=new THREE.Group();botDoor.position.set(w/2,0,d/2-.01);
      addLocalBox(botDoor,-w/2,.01,0,w-.006,mid-gap/2-.01,.02,furnMaterials.pureWhite);
      g.add(topDoor,botDoor);
      const apply=v=>{topDoor.rotation.y=1.45*v;botDoor.rotation.y=1.45*v;};
      const state={id:item.id,name:item.name||'틈새수납장',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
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
      const h=item.h||1.85, foot=.025, bodyH=h-foot, t=.03, isOpen=openFurnIds.has(item.id);
      const splitY=foot+bodyH*.39;
      for(const sx of [-1,1])for(const sz of [-1,1]){
        addLocalBox(g,sx*(w/2-.06),0,sz*(d/2-.06),.04,foot,.04,furnMaterials.screen);
      }
      addLocalBox(g,0,foot,-d/2+t/2,w,bodyH,t,furnMaterials.fridgeBody);
      addLocalBox(g,-w/2+t/2,foot,-.02,t,bodyH,d-.04,furnMaterials.fridgeBody);
      addLocalBox(g,w/2-t/2,foot,-.02,t,bodyH,d-.04,furnMaterials.fridgeBody);
      addLocalBox(g,0,h-t,-.02,w,t,d-.04,furnMaterials.fridgeBody);
      addLocalBox(g,0,foot,-.02,w,t,d-.04,furnMaterials.fridgeBody);
      addLocalBox(g,0,splitY-.01,-.02,w-t*2,.025,d-.06,furnMaterials.fridgeTrim);
      for(const sy of [splitY+(h-splitY)*.33,splitY+(h-splitY)*.66]){
        addLocalBox(g,0,sy,-.03,w-t*2,.015,d-.08,furnMaterials.pureWhite);
      }
      const botDoor=new THREE.Group();botDoor.position.set(w/2,0,d/2-.02);
      addLocalBox(botDoor,-w/2,foot+.006,0,w-.006,splitY-foot-.024,.04,furnMaterials.fridgeDoor);
      const topDoor=new THREE.Group();topDoor.position.set(w/2,0,d/2-.02);
      addLocalBox(topDoor,-w/2,splitY+.014,0,w-.006,h-(splitY+.014)-.004,.04,furnMaterials.fridgeDoor);
      addLocalBox(topDoor,-w/2,h-.14,.022,.07,.012,.004,furnMaterials.fridgeTrim);
      g.add(botDoor,topDoor);
      const apply=v=>{topDoor.rotation.y=1.48*v;botDoor.rotation.y=1.42*v;};
      const state={id:item.id,name:item.name||'냉장고',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
    }else if(item.type==='wash_tower'){
      const h=item.h||1.89, r=Math.min(w,d,h*.45)*.33, isOpen=openFurnIds.has(item.id);
      addLocalBox(g,0,0,-.01,w,h,d-.02,furnMaterials.pureWhite);
      addLocalBox(g,0,h*.48,d/2-.004,w-.04,.11,.012,furnMaterials.screen);
      const drums=[];
      for(const cy of [h*.25,h*.75]){
        const hole=new THREE.Mesh(new THREE.CylinderGeometry(r*.84,r*.84,.02,32),furnMaterials.screen);
        hole.rotation.x=Math.PI/2;hole.position.set(0,cy,d/2-.008);g.add(hole);
        const dp=new THREE.Group();dp.position.set(-r,cy,d/2+.006);
        const rim=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.026,36),materials.frame);
        rim.rotation.x=Math.PI/2;rim.position.set(r,0,0);rim.castShadow=true;dp.add(rim);
        const glass=new THREE.Mesh(new THREE.CylinderGeometry(r*.78,r*.78,.03,36),furnMaterials.screen);
        glass.rotation.x=Math.PI/2;glass.position.set(r,0,.004);dp.add(glass);
        g.add(dp);drums.push(dp);
      }
      const apply=v=>{for(const dp of drums)dp.rotation.y=-1.35*v;};
      const state={id:item.id,name:item.name||'세탁기타워',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
    }else if(item.type==='wardrobe'){
      const h=item.h||1.95, t=.03, isOpen=openFurnIds.has(item.id);
      addLocalBox(g,0,0,-.01,w,t,d-.02,furnMaterials.wardrobe);
      addLocalBox(g,0,h-t,-.01,w,t,d-.02,furnMaterials.wardrobe);
      addLocalBox(g,-w/2+t/2,0,-.01,t,h,d-.02,furnMaterials.wardrobe);
      addLocalBox(g,w/2-t/2,0,-.01,t,h,d-.02,furnMaterials.wardrobe);
      addLocalBox(g,0,0,-d/2+t/2,w,h,t,furnMaterials.wood);
      addLocalBox(g,0,h-.32,-.02,w-t*2,t*.8,d-.06,furnMaterials.wood);
      const rod=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,w-t*2,12),materials.metal);
      rod.rotation.z=Math.PI/2;rod.position.set(0,h-.42,0);g.add(rod);
      const clothCount=Math.max(3,Math.floor((w-.12)/.14));
      for(let i=0;i<clothCount;i++){
        const cx=-w/2+.12+i*((w-.24)/Math.max(1,clothCount-1));
        addLocalBox(g,cx,h-1.22,0,.065,.76,d*.56,i%2?furnMaterials.cloth1:furnMaterials.cloth2);
      }
      const dw=w/2-.005;
      const lp=new THREE.Group();lp.position.set(-w/2,0,d/2-.01);
      addLocalBox(lp,dw/2,.015,0,dw,h-.03,.024,furnMaterials.wardrobe);
      addLocalBox(lp,dw-.05,h*.48,.018,.02,.18,.02,materials.metal);
      const rp=new THREE.Group();rp.position.set(w/2,0,d/2-.01);
      addLocalBox(rp,-dw/2,.015,0,dw,h-.03,.024,furnMaterials.wardrobe);
      addLocalBox(rp,-dw+.05,h*.48,.018,.02,.18,.02,materials.metal);
      g.add(lp,rp);
      const apply=v=>{lp.rotation.y=-1.62*v;rp.rotation.y=1.62*v;};
      const state={id:item.id,name:item.name||'옷장',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
    }else if(item.type==='dresser'){
      const h=item.h||.85, t=.026, isOpen=openFurnIds.has(item.id);
      addLocalBox(g,0,0,-.01,w,t,d-.02,furnMaterials.wood);
      addLocalBox(g,0,h-t,-.01,w,t,d-.02,furnMaterials.wood);
      addLocalBox(g,-w/2+t/2,0,-.01,t,h,d-.02,furnMaterials.wood);
      addLocalBox(g,w/2-t/2,0,-.01,t,h,d-.02,furnMaterials.wood);
      addLocalBox(g,0,0,-d/2+t/2,w,h,t,furnMaterials.woodDark);
      const drawers=[];
      for(let i=0;i<3;i++){
        const y=.05+i*(h-.09)/3, dh=Math.max(.04,(h-.16)/3);
        const dg=new THREE.Group();
        addLocalBox(dg,0,y,0,w-t*2-.02,dh,d-.05,furnMaterials.wood);
        addLocalBox(dg,0,y,d/2-.01,w-.05,dh,.016,furnMaterials.wardrobe);
        addLocalBox(dg,0,y+dh/2,d/2+.006,.14,.02,.018,materials.metal);
        g.add(dg);drawers.push(dg);
      }
      const apply=v=>{drawers.forEach((dg,idx)=>{dg.position.z=(d*.38)*(idx===2?1:idx===1?.7:.35)*v;});};
      const state={id:item.id,name:item.name||'서랍장',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
    }else if(item.type==='wall_ac'){
      const acH=item.h||.30, isOpen=openFurnIds.has(item.id);
      const mountY=Math.min(1.88,Math.max(.85,wallHeight-acH-.14));
      addLocalBox(g,0,mountY,0,w,acH,d,furnMaterials.acBody);
      addLocalBox(g,0,mountY+acH*.18,d/2+.003,w-.04,acH*.68,.012,furnMaterials.pureWhite);
      const led=addLocalBox(g,w/2-.09,mountY+acH*.5,d/2+.011,.055,.018,.006,isOpen?furnMaterials.acLedOn:furnMaterials.acLedOff);
      const vane=new THREE.Group();vane.position.set(0,mountY+.02,d/2-.01);
      addLocalBox(vane,0,-.01,0,w-.08,.012,.045,furnMaterials.softWhite);
      g.add(vane);
      const apply=v=>{vane.rotation.x=.95*v;led.material=v>.3?furnMaterials.acLedOn:furnMaterials.acLedOff;};
      const state={id:item.id,name:item.name||'벽걸이 에어컨',cur:isOpen?1:0,apply,hitMeshes:[]};
      apply(state.cur);
      g.traverse(o=>{if(o.isMesh){o.userData.furnId=item.id;state.hitMeshes.push(o);}});
      furnInteractables.push(state);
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
// ===== 남(178cm·100kg) / 여(160cm·50kg) 고품질 3D 캐릭터 & 터치 산책 =====
const walkerRoot=new THREE.Group();
walkerRoot.visible=false;
model.add(walkerRoot);

let avatarGender='male';
let walkerParts=null;

function buildAvatar(gender){
  while(walkerRoot.children.length){
    const o=walkerRoot.children[0];
    walkerRoot.remove(o);
    o.traverse(m=>m.geometry?.dispose());
  }
  const isMale=gender==='male';
  const skin=new THREE.MeshStandardMaterial({color:isMale?0xebc4a6:0xf4d2ba,roughness:.68});
  const hairMat=new THREE.MeshStandardMaterial({color:isMale?0x221d1a:0x34241b,roughness:.78});
  const eyeWhite=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.3});
  const eyePupil=new THREE.MeshStandardMaterial({color:0x1b1a19,roughness:.4});
  const lipMat=new THREE.MeshStandardMaterial({color:isMale?0xc98c7b:0xd97f7c,roughness:.6});
  const shirt=new THREE.MeshStandardMaterial({color:isMale?0x2b4657:0x6d9387,roughness:.76});
  const collar=new THREE.MeshStandardMaterial({color:isMale?0xf2f4f5:0xfaf6f0,roughness:.65});
  const pants=new THREE.MeshStandardMaterial({color:isMale?0x293138:0x3f4954,roughness:.82});
  const shoeMat=new THREE.MeshStandardMaterial({color:isMale?0xe9ecef:0xf5ebe2,roughness:.58});
  const soleMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.7});
  const watchMat=new THREE.MeshStandardMaterial({color:0xb8c4c9,metalness:.7,roughness:.25});

  const body=new THREE.Group();
  walkerRoot.add(body);

  // 키/체격 비율 (남: 1.78m·100kg, 여: 1.60m·50kg)
  const legLen=isMale?.84:.77;
  const torsoH=isMale?.56:.48;
  const shoulderX=isMale?.245:.168;
  const hipX=isMale?.105:.078;
  const armLen=isMale?.52:.45;
  const headY=isMale?1.665:1.50;
  const headR=isMale?.112:.102;

  // 머리 & 얼굴 디테일
  const headGroup=new THREE.Group();
  headGroup.position.set(0,headY,0);
  body.add(headGroup);

  const head=new THREE.Mesh(new THREE.SphereGeometry(headR,28,22),skin);
  head.scale.set(isMale?1.02:.95,1.08,.98);
  head.castShadow=true;headGroup.add(head);

  // 귀
  for(const sx of [-1,1]){
    const ear=new THREE.Mesh(new THREE.SphereGeometry(.022,12,10),skin);
    ear.scale.set(.55,1.1,.8);
    ear.position.set(sx*headR*.96,-.008,0);
    headGroup.add(ear);
  }
  // 눈 + 눈동자 + 눈썹 + 코 + 입
  for(const sx of [-1,1]){
    const ew=new THREE.Mesh(new THREE.SphereGeometry(.016,10,10),eyeWhite);
    ew.scale.set(1.1,.8,.5);ew.position.set(sx*.036,.01,headR*.90);headGroup.add(ew);
    const ep=new THREE.Mesh(new THREE.SphereGeometry(.009,10,10),eyePupil);
    ep.position.set(sx*.036,.01,headR*.96);headGroup.add(ep);
    const brow=new THREE.Mesh(new THREE.BoxGeometry(.028,.006,.008),hairMat);
    brow.position.set(sx*.036,.032,headR*.92);brow.rotation.z=sx*-.08;headGroup.add(brow);
  }
  const nose=new THREE.Mesh(new THREE.CapsuleGeometry(.009,.018,6,8),skin);
  nose.position.set(0,-.006,headR*.97);nose.rotation.x=-.2;headGroup.add(nose);
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.028,.006,.008),lipMat);
  mouth.position.set(0,-.038,headR*.92);headGroup.add(mouth);

  // 헤어스타일
  const hairTop=new THREE.Mesh(new THREE.SphereGeometry(headR*1.06,26,18,0,Math.PI*2,0,Math.PI*.56),hairMat);
  hairTop.scale.set(isMale?1.03:.99,1.06,1.02);
  hairTop.position.set(0,.012,-.008);hairTop.castShadow=true;headGroup.add(hairTop);
  if(isMale){
    // 남자 볼륨감 있는 댄디 앞머리/뒷머리
    const bang=new THREE.Mesh(new THREE.CapsuleGeometry(.032,.075,8,12),hairMat);
    bang.rotation.z=Math.PI/2;bang.position.set(0,headR*.56,headR*.62);bang.castShadow=true;headGroup.add(bang);
    const backHair=new THREE.Mesh(new THREE.SphereGeometry(headR*.92,16,14),hairMat);
    backHair.scale.set(.96,1.05,.68);backHair.position.set(0,-.015,-headR*.35);headGroup.add(backHair);
  }else{
    // 여자 자연스러운 중단발 레이어드 헤어
    const backHair=new THREE.Mesh(new THREE.CapsuleGeometry(headR*.96,.13,12,18),hairMat);
    backHair.scale.set(1.04,1,.72);backHair.position.set(0,-.075,-headR*.28);backHair.castShadow=true;headGroup.add(backHair);
    for(const sx of [-1,1]){
      const sideHair=new THREE.Mesh(new THREE.CapsuleGeometry(.034,.15,8,12),hairMat);
      sideHair.position.set(sx*headR*.86,-.055,.01);sideHair.rotation.z=sx*-.1;sideHair.castShadow=true;headGroup.add(sideHair);
    }
  }

  // 목 + 칼라 포인트
  const neck=new THREE.Mesh(new THREE.CapsuleGeometry(isMale?.048:.036,.055,8,14),skin);
  neck.position.set(0,headY-headR-.03,0);neck.castShadow=true;body.add(neck);
  const collarRing=new THREE.Mesh(new THREE.TorusGeometry(isMale?.072:.056,.016,10,20),collar);
  collarRing.rotation.x=Math.PI/2;collarRing.position.set(0,legLen+torsoH-.01,0);body.add(collarRing);

  // 상체 (어깨 + 흉곽 + 허리/복부 + 골반)
  const chest=new THREE.Mesh(new THREE.CapsuleGeometry(isMale?.155:.115,torsoH*.42,14,22),shirt);
  chest.scale.set(isMale?1.32:1.18,1,isMale?.88:.76);
  chest.position.set(0,legLen+torsoH*.62,0);chest.castShadow=true;body.add(chest);

  const waist=new THREE.Mesh(new THREE.CapsuleGeometry(isMale?.165:.098,torsoH*.28,14,22),shirt);
  waist.scale.set(isMale?1.26:1.12,1,isMale?.98:.74);
  waist.position.set(0,legLen+torsoH*.28,isMale?.025:0);waist.castShadow=true;body.add(waist);

  const pelvis=new THREE.Mesh(new THREE.CapsuleGeometry(isMale?.152:.112,.06,12,20),pants);
  pelvis.scale.set(isMale?1.22:1.15,1,isMale?.90:.82);
  pelvis.position.set(0,legLen+.04,0);pelvis.castShadow=true;body.add(pelvis);

  // 팔 생성 (상완 + 팔꿈치 + 하완 + 손)
  function makeArm(isLeft){
    const pivot=new THREE.Group();
    const upperR=isMale?.056:.036, lowerR=isMale?.045:.030;
    const upperLen=armLen*.48, lowerLen=armLen*.44;
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(upperR,upperLen*.65,10,16),shirt);
    upper.position.set(0,-upperLen/2,0);upper.castShadow=true;pivot.add(upper);
    const sleeve=new THREE.Mesh(new THREE.CapsuleGeometry(lowerR,lowerLen*.65,10,16),skin);
    sleeve.position.set(0,-upperLen-lowerLen/2+.02,.015);sleeve.rotation.x=-.12;sleeve.castShadow=true;pivot.add(sleeve);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(isMale?.038:.028,12,12),skin);
    hand.scale.set(.85,1.15,.9);hand.position.set(0,-armLen+.02,.03);hand.castShadow=true;pivot.add(hand);
    if(isMale&&isLeft){
      const watch=new THREE.Mesh(new THREE.CylinderGeometry(lowerR*1.08,lowerR*1.08,.024,16),watchMat);
      watch.position.set(0,-armLen+.075,.022);pivot.add(watch);
    }
    return pivot;
  }
  const leftArm=makeArm(true);leftArm.position.set(-shoulderX,legLen+torsoH-.06,0);body.add(leftArm);
  const rightArm=makeArm(false);rightArm.position.set(shoulderX,legLen+torsoH-.06,0);body.add(rightArm);

  // 다리 생성 (허벅지 + 종아리 + 신발/밑창)
  function makeLeg(){
    const pivot=new THREE.Group();
    const thighR=isMale?.082:.054, calfR=isMale?.062:.042;
    const thighLen=legLen*.48, calfLen=legLen*.46;
    const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(thighR,thighLen*.65,10,16),pants);
    thigh.position.set(0,-thighLen/2,0);thigh.castShadow=true;pivot.add(thigh);
    const calf=new THREE.Mesh(new THREE.CapsuleGeometry(calfR,calfLen*.65,10,16),pants);
    calf.position.set(0,-thighLen-calfLen/2+.02,0);calf.castShadow=true;pivot.add(calf);
    const shoe=new THREE.Mesh(new THREE.CapsuleGeometry(isMale?.048:.038,.11,10,14),shoeMat);
    shoe.rotation.x=Math.PI/2;shoe.scale.set(1.0,.82,1.0);
    shoe.position.set(0,-legLen+.042,.042);shoe.castShadow=true;pivot.add(shoe);
    const sole=new THREE.Mesh(new THREE.BoxGeometry(isMale?.092:.074,.018,.195),soleMat);
    sole.position.set(0,-legLen+.01,.042);sole.castShadow=true;pivot.add(sole);
    return pivot;
  }
  const leftLeg=makeLeg();leftLeg.position.set(-hipX,legLen,0);body.add(leftLeg);
  const rightLeg=makeLeg();rightLeg.position.set(hipX,legLen,0);body.add(rightLeg);

  return {body,leftArm,rightArm,leftLeg,rightLeg,bubbleY:headY+headR+.18};
}

walkerParts=buildAvatar(avatarGender);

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
    if(item.type==='wall_ac')continue; // 벽걸이 에어컨은 위쪽 벽에 설치되므로 바닥 보행 통과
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
    const lines=avatarGender==='male'
      ? ['침대 길이 괜찮네, 편하다','잠깐 누워있기 딱 좋다','오늘 피곤한데 푹 잘 것 같아']
      : ['이불 포근하고 너무 좋다~','잠깐만 누워있어도 힐링되네','침대 자리 여기 진짜 괜찮다'];
    showBubble(lines[Math.floor(Math.random()*lines.length)],false,time,2000);
    walkAction={kind:'bed',until:time+2000,returnPos,bubbleY:bedTopY+.58};
  }else{
    const seatY=Math.min(.42,(item.h||.78)*.48);
    walkerParts.body.position.set(0,seatY-.78,.10);
    walkerParts.leftLeg.rotation.x=-Math.PI/2.15;
    walkerParts.rightLeg.rotation.x=-Math.PI/2.15;
    walkerParts.leftArm.rotation.x=-.35;
    walkerParts.rightArm.rotation.x=-.35;
    const lines=avatarGender==='male'
      ? ['소파 탄탄하고 편하네','여기서 쉬면서 TV 보면 딱이다','거실 뷰가 여기서 잘 보이네']
      : ['소파 분위기 있고 편해요~','여기서 커피 한 잔 마시면 딱이겠다','앉아서 보니까 집이 더 이쁘네'];
    showBubble(lines[Math.floor(Math.random()*lines.length)],false,time,2000);
    walkAction={kind:'sofa',until:time+2000,returnPos,bubbleY:1.52};
  }
}

let manualWalkMode=false, joyX=0, joyY=0, joyActive=false;
const camFwd=new THREE.Vector3(), camRight=new THREE.Vector3();

function canWalkAt(wx,wz){
  if(!ptInPerimeter(wx,wz))return false;
  const gx=Math.floor(wx/GRID_STEP), gz=Math.floor(wz/GRID_STEP);
  if(gx<0||gx>=GRID_W||gz<0||gz>=GRID_H)return false;
  return walkGrid[gz*GRID_W+gx]===0;
}

function updateWalker(time){
  if(!walkActive){lastWalkTime=time;return;}
  const dt=Math.min(.05,Math.max(0,(time-(lastWalkTime||time))/1000));
  lastWalkTime=time;

  // 수동 터치 조이스틱 이동 모드
  if(manualWalkMode){
    maybeTriggerBubble(time);
    const mag=Math.hypot(joyX,joyY);
    if(mag>.08){
      camera.getWorldDirection(camFwd);
      camFwd.y=0;
      if(camFwd.lengthSq()<1e-6)camFwd.set(0,0,-1);
      camFwd.normalize();
      camRight.set(-camFwd.z,0,camFwd.x);
      // 조이스틱 위(-joyY) = 화면 앞쪽(camFwd), 오른쪽(joyX) = 화면 오른쪽(camRight)
      const vx=camRight.x*joyX+camFwd.x*(-joyY);
      const vz=camRight.z*joyX+camFwd.z*(-joyY);
      const vLen=Math.hypot(vx,vz)||1;
      const speed=105*Math.min(1,mag);
      const stepX=(vx/vLen)*speed*dt;
      const stepZ=(vz/vLen)*speed*dt;
      const nx=walkPos.x+stepX, nz=walkPos.z+stepZ;
      let moved=false;
      if(canWalkAt(nx,walkPos.z)){walkPos.x=nx;moved=true;}
      if(canWalkAt(walkPos.x,nz)){walkPos.z=nz;moved=true;}
      const targetYaw=Math.atan2(vx,vz);
      let diff=targetYaw-walkYaw;
      while(diff>Math.PI)diff-=Math.PI*2;
      while(diff<-Math.PI)diff+=Math.PI*2;
      walkYaw+=diff*Math.min(1,dt*12);
      if(moved){
        walkPhase+=dt*8.2*Math.min(1,mag+.25);
        const swing=Math.sin(walkPhase);
        walkerParts.leftLeg.rotation.x=swing*.55;
        walkerParts.rightLeg.rotation.x=-swing*.55;
        walkerParts.leftArm.rotation.x=-swing*.45;
        walkerParts.rightArm.rotation.x=swing*.45;
        walkerParts.body.position.y=Math.abs(swing)*.022;
      }else if(mag>.25){
        blockedCountRecent++;
      }
    }else{
      walkerParts.leftLeg.rotation.x*=.82;walkerParts.rightLeg.rotation.x*=.82;
      walkerParts.leftArm.rotation.x*=.82;walkerParts.rightArm.rotation.x*=.82;
      walkerParts.body.position.y*=.82;
    }
    walkerRoot.position.set(px(walkPos.x),0,pz(walkPos.z));
    walkerRoot.rotation.y=walkYaw;
    return;
  }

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

const walkPad=$('walk-pad'), walkKnob=$('walk-knob'), walkPadWrap=$('walk-pad-wrap'), walkAutoBtn=$('walk-auto-btn');

function setWalkManualMode(on){
  manualWalkMode=on;
  if(walkAutoBtn){
    walkAutoBtn.hidden=!walkActive;
    walkAutoBtn.setAttribute('aria-pressed',String(!on));
    walkAutoBtn.textContent=on?'자동 산책 켜기':'자동 산책 중';
  }
}

if(walkPad&&walkKnob){
  const maxR=34;
  let padPointerId=null;
  const updateJoy=(clientX,clientY)=>{
    const rect=walkPad.getBoundingClientRect();
    const cx=rect.left+rect.width/2, cy=rect.top+rect.height/2;
    let dx=clientX-cx, dy=clientY-cy;
    const dist=Math.hypot(dx,dy);
    if(dist>maxR){dx=(dx/dist)*maxR;dy=(dy/dist)*maxR;}
    walkKnob.style.transform=`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    joyX=dx/maxR;joyY=dy/maxR;
  };
  const resetJoy=()=>{
    padPointerId=null;joyX=0;joyY=0;joyActive=false;
    walkKnob.style.transform='translate(-50%,-50%)';
  };
  walkPad.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();
    padPointerId=e.pointerId;joyActive=true;
    walkPad.setPointerCapture(e.pointerId);
    if(walkAction){walkPos={x:walkAction.returnPos.x,z:walkAction.returnPos.z};walkAction=null;resetWalkerPose();}
    setWalkManualMode(true);
    updateJoy(e.clientX,e.clientY);
  });
  walkPad.addEventListener('pointermove',e=>{
    if(!joyActive||e.pointerId!==padPointerId)return;
    e.preventDefault();
    updateJoy(e.clientX,e.clientY);
  });
  walkPad.addEventListener('pointerup',e=>{if(e.pointerId===padPointerId)resetJoy();});
  walkPad.addEventListener('pointercancel',e=>{if(e.pointerId===padPointerId)resetJoy();});
}

walkAutoBtn?.addEventListener('click',()=>{
  if(!walkActive)return;
  if(manualWalkMode){
    setWalkManualMode(false);
    walkPath=[];walkPathIdx=0;walkAction=null;pendingInteract=null;resetWalkerPose();
    pickNextWalkPath();
    announce('자동 산책 모드로 전환했습니다.');
  }
});

bindSegGroup('[data-avatar]','avatar',g=>{
  avatarGender=g;
  walkerParts=buildAvatar(g);
  resetWalkerPose();
  announce(g==='male'?'남자(178cm · 100kg) 캐릭터로 변경했습니다.':'여자(160cm · 50kg) 캐릭터로 변경했습니다.');
});

$('walk-toggle')?.addEventListener('click',()=>{
  walkActive=!walkActive;
  const btn=$('walk-toggle');
  btn.setAttribute('aria-pressed',String(walkActive));
  btn.innerHTML=walkActive?'<span aria-hidden="true">⏸</span> 산책 정지':'<span aria-hidden="true">▶</span> 산책 시작';
  walkerRoot.visible=walkActive;
  if(walkPadWrap)walkPadWrap.hidden=!walkActive;
  if(walkActive){
    rebuildWalkGrid();
    const [sx,sz]=findNearestFree(walkPos.x,walkPos.z);
    walkPos={x:sx*GRID_STEP+5,z:sz*GRID_STEP+5};
    walkerRoot.position.set(px(walkPos.x),0,pz(walkPos.z));
    walkPath=[];walkPathIdx=0;walkPauseUntil=0;walkAction=null;pendingInteract=null;walkStepsSinceInteract=2;resetWalkerPose();lastWalkTime=performance.now();
    nextBubbleAt=performance.now()+2800;bubbleUntil=0;blockedCountRecent=0;
    setWalkManualMode(true);
    announce(`${avatarGender==='male'?'남자(178cm·100kg)':'여자(160cm·50kg)'} 산책을 시작했습니다. 왼쪽 패드를 밀어 걸어보세요.`);
  }else{
    setWalkManualMode(false);
    announce('산책을 정지했습니다.');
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

let lastFurnDoorTime=0;
function updateFurnitureDoors(time){
  const dt=Math.min(.05,Math.max(0,(time-(lastFurnDoorTime||time))/1000));
  lastFurnDoorTime=time;
  for(const st of furnInteractables){
    const target=openFurnIds.has(st.id)?1:0;
    if(Math.abs(target-st.cur)>.002){
      st.cur+=Math.sign(target-st.cur)*Math.min(Math.abs(target-st.cur),3.4*dt);
      st.apply(st.cur);
    }
  }
}

// 3D 캔버스에서 문 & 가구 클릭해서 열기/닫기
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
  const allFurnMeshes=furnInteractables.flatMap(f=>f.hitMeshes);
  const hits=raycaster.intersectObjects([...allDoorMeshes,...allFurnMeshes],false);
  if(hits.length){
    const hitObj=hits[0].object;
    if(hitObj.userData.doorId){
      const id=hitObj.userData.doorId;
      const ds=doorStates.find(d=>d.id===id);
      if(ds){
        const isOpen=(ds.manual!==null?ds.manual:ds.cur)>0.45;
        ds.manual=isOpen?0:1;
        announce(`${id==='large'?'큰방':id==='small'?'작은방':id==='bath'?'화장실':'보일러·세탁실'} 문을 ${isOpen?'닫았습니다':'열었습니다'}.`);
      }
    }else if(hitObj.userData.furnId){
      const fid=hitObj.userData.furnId;
      const st=furnInteractables.find(f=>f.id===fid);
      if(st){
        const wasOpen=openFurnIds.has(fid);
        if(wasOpen)openFurnIds.delete(fid);
        else openFurnIds.add(fid);
        announce(`${st.name}을(를) ${wasOpen?'닫았습니다':'열었습니다'}.`);
      }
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

function analyzeWalkerContext(){
  const gx=Math.floor(walkPos.x/GRID_STEP), gz=Math.floor(walkPos.z/GRID_STEP);
  let total=0, blocked=0;
  for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
    const nx=gx+dx, nz=gz+dz;
    if(nx<0||nx>=GRID_W||nz<0||nz>=GRID_H)continue;
    total++;
    if(walkGrid[nz*GRID_W+nx])blocked++;
  }
  const tightRatio=total?blocked/total:0;
  const threshold=avatarGender==='male'?.36:.45;
  const cramped=tightRatio>threshold||blockedCountRecent>0;

  let doorBlocked=false;
  for(const ds of doorStates){
    const dist=Math.hypot(walkPos.x-ds.hitPos[0],walkPos.z-ds.hitPos[1]);
    if(dist<105){
      const dgx=Math.floor(ds.hitPos[0]/GRID_STEP), dgz=Math.floor(ds.hitPos[1]/GRID_STEP);
      let dtot=0, dblk=0;
      for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
        const nx=dgx+dx, nz=dgz+dz;
        if(nx<0||nx>=GRID_W||nz<0||nz>=GRID_H)continue;
        dtot++;
        if(walkGrid[nz*GRID_W+nx])dblk++;
      }
      if((dtot&&dblk/dtot>.38)||blockedCountRecent>0)doorBlocked=true;
    }
  }

  let roomId='hall';
  for(const r of plan.rooms){
    const [rx,rz,rw,rh]=r.bounds;
    if(walkPos.x>=rx&&walkPos.x<=rx+rw&&walkPos.z>=rz&&walkPos.z<=rz+rh){roomId=r.id;break;}
  }
  return {cramped,doorBlocked,hasFurniture:currentCustomItems.length>0,roomId};
}

function pickContextLine(){
  const ctx=analyzeWalkerContext();
  const isMale=avatarGender==='male';

  if(ctx.doorBlocked){
    return {
      cramped:true,
      text:(isMale
        ? ['문 열고 나가기가 좀 빡빡하네','문 앞에 가구가 가까워서 들락날락하기 힘들다','문 열릴 공간은 좀 더 비워야겠는데?']
        : ['문 열고 나가기 살짝 걸리적거리네','문 앞이 좁아서 문 열기 힘들어요','문 근처는 조금 비워두는 게 좋겠다']
      )[Math.floor(Math.random()*3)]
    };
  }

  if(ctx.cramped){
    return {
      cramped:true,
      text:(isMale
        ? ['어깨 걸릴 것 같아, 여긴 되게 좁네','100kg 체격엔 이 통로가 좀 빡빡하다','지나가기가 되게 좁네, 가구 간격 좀 띄워볼까','몸 돌리기도 살짝 좁은데?']
        : ['어머 여긴 생각보다 되게 좁네','지나다니는 자리가 좀 좁아요','가구 사이가 너무 붙어있어서 답답해요','조금만 넓히면 동선이 훨씬 편하겠다']
      )[Math.floor(Math.random()*4)]
    };
  }

  if(!ctx.hasFurniture){
    return {
      cramped:false,
      text:(isMale
        ? ['아직 텅 비었네, 큰 가구부터 배치해볼까','집 구조가 반듯해서 가구 놓기 좋겠다','기본 구조는 깔끔하고 넓어 보이네','서향 큰 창문 쪽으로 햇빛이 잘 들겠다']
        : ['아직 가구가 하나도 없네요, 뭐부터 놓아볼까?','집 구조가 예뻐서 인테리어 하기 좋겠다!','공간이 깔끔해서 어떤 가구든 잘 어울리겠어요','서향 큰 창문이 있어서 채광이 참 좋겠다']
      )[Math.floor(Math.random()*4)]
    };
  }

  if(ctx.roomId==='bath'||ctx.roomId==='utility'){
    return {
      cramped:false,
      text:(isMale
        ? ['여긴 딱 필요한 만큼만 아담하네','동선이 막히지 않고 괜찮네']
        : ['아담하지만 쓰기 편한 구조네요','정리만 잘하면 깔끔하게 쓰겠어요']
      )[Math.floor(Math.random()*2)]
    };
  }

  const goodPool=isMale
    ? ['가구 배치가 깔끔해서 다니기 편하다','집 구조가 좋아서 동선이 잘 나오네','인테리어 꽤 괜찮은데? 이쁘다','이 정도 공간이면 답답하지 않고 딱 좋네','서향 큰 창문 덕분에 거실이 환하다']
    : ['와, 인테리어 진짜 이쁘다!','가구 배치가 좋아서 집이 훨씬 넓어 보여요','집 구조도 좋고 동선도 너무 편하네요','분위기가 아늑하고 색감이 참 이쁘다','서향 창문으로 들어오는 느낌이 너무 좋아요'];
  return {cramped:false,text:goodPool[Math.floor(Math.random()*goodPool.length)]};
}

function maybeTriggerBubble(time){
  if(!walkActive)return;
  if(time<nextBubbleAt)return;
  const res=pickContextLine();
  bubbleEl.textContent=res.text;
  bubbleEl.classList.toggle('cramped',res.cramped);
  bubbleEl.hidden=false;
  bubbleUntil=time+3400;
  nextBubbleAt=time+8000+Math.random()*4000; // 8~12초마다 상황에 맞게 등장
  blockedCountRecent=0;
}

function updateWalkerBubble(){
  if(!walkActive||performance.now()>bubbleUntil){
    bubbleEl.hidden=true;
    return;
  }
  const w=host.clientWidth, h=host.clientHeight;
  const bx=walkerRoot.position.x, bz=walkerRoot.position.z;
  const by=walkAction?walkAction.bubbleY:(walkerParts?.bubbleY||1.95);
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
