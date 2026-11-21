import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { plan } from './plan.js';
import { initInterior } from './interior.js';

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
function buildWalls(){
  clearGroup(walls);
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
    // Mirror the large-room door across its opening: hinge at the lower jamb.
    door(320,285,80,225,dh);door(280,310,70,135,dh);door(300,390,70,45,dh);
    // Sliding door panels stay in their confirmed lower utility-room opening.
    box(walls,690,193,48,3,dh,materials.glass);box(walls,735,198,45,3,dh,materials.glass);
    for(const x of [690,737,778])box(walls,x,192,2,10,dh,materials.frame);
    box(walls,690,190,90,10,.025,materials.frame,dh-.025);
  }
}
function door(x,z,width,degrees,h){
  const group=new THREE.Group();group.position.set(px(x),0,pz(z));group.rotation.y=-THREE.MathUtils.degToRad(degrees);
  const leaf=new THREE.Mesh(new THREE.BoxGeometry(cm(width),h,.035),materials.oak);leaf.position.set(cm(width)/2,h/2,0);leaf.castShadow=true;leaf.receiveShadow=true;group.add(leaf);
  const handle=new THREE.Mesh(new THREE.SphereGeometry(.022,12,8),materials.metal);handle.position.set(cm(width)-.08,Math.min(.93,h-.07),.035);group.add(handle);walls.add(group);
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
// Boiler in the utility room (washer removed).
box(fixtures,752,3,38,25,.67,materials.white,1.18);
for(const x of [760,777])box(fixtures,x,13,2,2,.55,materials.metal,.63);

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
  controls.update();renderer.render(scene,camera);updateLabels();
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
  wardrobe:new THREE.MeshStandardMaterial({color:0xebe7de,roughness:.75}),
  screen:new THREE.MeshStandardMaterial({color:0x222c30,roughness:.25,metalness:.35}),
  generic:new THREE.MeshStandardMaterial({color:0xc7d6da,roughness:.72})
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

    if(item.type==='bed'){
      addLocalBox(g,0,0,0,w,.22,d,furnMaterials.bedFrame);
      addLocalBox(g,0,.22,0,w*.96,.24,d*.95,furnMaterials.mattress);
      addLocalBox(g,0,0,-d/2+.04,w,.92,.08,furnMaterials.bedFrame);
      addLocalBox(g,0,.46,d*.12,w*.98,.05,d*.66,furnMaterials.blanket);
      const pillowCount=w>=1.35?2:1;
      const pw=(w*.78)/pillowCount-.04;
      for(let i=0;i<pillowCount;i++){
        const ox=pillowCount===1?0:(i===0?-pw/2-.04:pw/2+.04);
        addLocalBox(g,ox,.46,-d/2+.26,pw,.10,.30,furnMaterials.pillow);
      }
    }else if(item.type==='sofa'){
      const arm=Math.min(.16,w*.12), back=Math.min(.20,d*.26);
      addLocalBox(g,0,.04,0,w,.34,d,furnMaterials.sofa);
      addLocalBox(g,0,.38,-d/2+back/2,w,.40,back,furnMaterials.sofa);
      addLocalBox(g,-w/2+arm/2,.38,back/2,arm,.20,d-back,furnMaterials.sofa);
      addLocalBox(g,w/2-arm/2,.38,back/2,arm,.20,d-back,furnMaterials.sofa);
      addLocalBox(g,0,.38,back/2,w-arm*2-.02,.08,d-back-.04,furnMaterials.sofaCushion);
    }else if(item.type==='desk'||item.type==='table'){
      const h=.74, top=.045, leg=.05;
      addLocalBox(g,0,h-top,0,w,top,d,furnMaterials.wood);
      const lx=w/2-leg/2-.03, lz=d/2-leg/2-.03;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,sx*lx,0,sz*lz,leg,h-top,leg,furnMaterials.woodDark);
    }else if(item.type==='chair'){
      const seatH=.44, backH=.82, leg=.04;
      addLocalBox(g,0,seatH-.04,0,w,.04,d,furnMaterials.wood);
      addLocalBox(g,0,seatH,-d/2+.025,w,backH-seatH,.04,furnMaterials.woodDark);
      const lx=w/2-leg/2-.02, lz=d/2-leg/2-.02;
      for(const sx of [-1,1])for(const sz of [-1,1])addLocalBox(g,sx*lx,0,sz*lz,leg,seatH-.04,leg,furnMaterials.woodDark);
    }else if(item.type==='wardrobe'){
      const h=1.95;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.wardrobe);
      addLocalBox(g,0,.04,d/2+.006,.008,h-.08,.01,furnMaterials.woodDark);
      addLocalBox(g,-.05,.95,d/2+.015,.02,.18,.02,materials.metal);
      addLocalBox(g,.05,.95,d/2+.015,.02,.18,.02,materials.metal);
    }else if(item.type==='dresser'){
      const h=.85;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.wood);
      for(let i=0;i<3;i++){
        const y=.06+i*(h-.10)/3;
        addLocalBox(g,0,y,d/2+.006,w-.06,(h-.16)/3,.012,furnMaterials.wardrobe);
        addLocalBox(g,0,y+(h-.16)/6,d/2+.016,.14,.02,.018,materials.metal);
      }
    }else if(item.type==='bookshelf'){
      const h=1.80, t=.03;
      addLocalBox(g,-w/2+t/2,0,0,t,h,d,furnMaterials.woodDark);
      addLocalBox(g,w/2-t/2,0,0,t,h,d,furnMaterials.woodDark);
      addLocalBox(g,0,0,-d/2+.01,w,h,.02,furnMaterials.wood);
      for(let i=0;i<=4;i++)addLocalBox(g,0,i*(h-t)/4,0,w-t*2,t,d,furnMaterials.wood);
    }else if(item.type==='tvstand'){
      const h=.46;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.woodDark);
      const tvW=Math.min(w*.78,1.25), tvH=tvW*.58;
      addLocalBox(g,0,h,0,.18,.06,.14,materials.metal);
      addLocalBox(g,0,h+.06,0,tvW,tvH,.04,furnMaterials.screen);
    }else{
      const h=item.h||.75;
      addLocalBox(g,0,0,0,w,h,d,furnMaterials.generic);
      addLocalBox(g,0,h,0,w+.01,.02,d+.01,furnMaterials.wood);
    }
    customFurniture.add(g);
  }
}

// 상단 탭 전환 (3D 둘러보기 ↔ 인테리어 배치)
function setMode(mode){
  const is3D=mode==='3d';
  $('workspace').dataset.mode=mode;
  $('tab-3d').classList.toggle('active',is3D);
  $('tab-3d').setAttribute('aria-selected',String(is3D));
  $('tab-interior').classList.toggle('active',!is3D);
  $('tab-interior').setAttribute('aria-selected',String(!is3D));
  $('sidebar-3d').hidden=!is3D;
  $('stage').hidden=!is3D;
  $('sidebar-interior').hidden=is3D;
  $('interior-stage').hidden=is3D;
  if(is3D){
    requestAnimationFrame(()=>resize());
  }
}

$('tab-3d').addEventListener('click',()=>setMode('3d'));
$('tab-interior').addEventListener('click',()=>setMode('interior'));

initInterior({
  onChange: items => buildCustomFurniture3D(items),
  onGo3D: () => setMode('3d')
});
if(location.hash==='#interior')setMode('interior');
