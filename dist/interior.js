import { plan } from './plan.js';

const STORAGE_KEY = 'room-tour-interior-furniture-v1';
const SVG_NS = 'http://www.w3.org/2000/svg';

export const FURNITURE_CATALOG = [
  { type: 'bed',       name: '침대',     w: 110, d: 200, h: 0.52, color: '#e9decb', stroke: '#9f8868', icon: '🛏' },
  { type: 'sofa',      name: '소파',     w: 180, d: 85,  h: 0.78, color: '#c8d9d2', stroke: '#4c7266', icon: '🛋' },
  { type: 'desk',      name: '책상',     w: 120, d: 60,  h: 0.74, color: '#dfcaa8', stroke: '#8c6d46', icon: '🖥' },
  { type: 'chair',     name: '의자',     w: 48,  d: 48,  h: 0.82, color: '#e5d4b7', stroke: '#8b6f47', icon: '🪑' },
  { type: 'wardrobe',  name: '옷장',     w: 120, d: 60,  h: 1.95, color: '#ebe7de', stroke: '#7f786c', icon: '🚪' },
  { type: 'table',     name: '식탁',     w: 120, d: 75,  h: 0.74, color: '#e3cfa9', stroke: '#8f7045', icon: '🍽' },
  { type: 'dresser',   name: '서랍장',   w: 80,  d: 45,  h: 0.85, color: '#e6d8c3', stroke: '#8c7456', icon: '🗄' },
  { type: 'bookshelf', name: '책장',     w: 80,  d: 30,  h: 1.80, color: '#d8c3a5', stroke: '#7b6243', icon: '📚' },
  { type: 'tvstand',   name: 'TV장',     w: 140, d: 40,  h: 0.48, color: '#d4dce0', stroke: '#546973', icon: '📺' },
  { type: 'custom',    name: '직접입력', w: 80,  d: 60,  h: 0.75, color: '#d8e3e6', stroke: '#526e78', icon: '📦' }
];

// 붙박이 주방 (기본 고정)
const BUILTIN_KITCHEN = [
  { label: '싱크대', x: 740, z: 220, w: 60, d: 160, kind: 'sink' },
  { label: '조리대', x: 620, z: 320, w: 120, d: 60, kind: 'stove' }
];

// 기타 고정 설비 (충돌 체크 대상 · 냉장고/세탁기 제외)
const FIXED_FIXTURES = [
  { label: '신발장', x: 440, z: 400, w: 30, d: 55 },
  { label: '세면대', x: 300, z: 458, w: 46, d: 29 },
  { label: '변기',   x: 375, z: 430, w: 36, d: 58 },
  { label: '보일러', x: 752, z: 3,   w: 38, d: 25 }
];

// 여닫이문 열림 방향 및 반경 (app.js의 실제 문 방향과 100% 일치)
const DOOR_SWINGS = [
  { id: 'large-door', name: '큰방 문',   cx: 320, cz: 285, r: 80, startDeg: 180, endDeg: 270, quad: 'tl' },
  { id: 'small-door', name: '작은방 문', cx: 280, cz: 310, r: 70, startDeg: 90,  endDeg: 180, quad: 'bl' },
  { id: 'bath-door',  name: '화장실 문', cx: 300, cz: 390, r: 70, startDeg: 0,   endDeg: 90,  quad: 'br' }
];

// 미닫이/현관 출입구 통로 보호 구역
const DOOR_PASSAGES = [
  { name: '세탁실 문 앞', x: 690, z: 185, w: 90, d: 25 },
  { name: '현관 출입구',  x: 470, z: 435, w: 70, d: 45 }
];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getItemBox(item) {
  const rotated = (item.rotation % 180) !== 0;
  const hw = (rotated ? item.d : item.w) / 2;
  const hd = (rotated ? item.w : item.d) / 2;
  return { x1: item.x - hw, z1: item.z - hd, x2: item.x + hw, z2: item.z + hd };
}

function boxesOverlap(a, b, tol = 1.5) {
  return a.x1 < b.x2 - tol && a.x2 > b.x1 + tol && a.z1 < b.z2 - tol && a.z2 > b.z1 + tol;
}

function rectToBox(x, z, w, d) {
  return { x1: x, z1: z, x2: x + w, z2: z + d };
}

function pointInPolygon(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const intersect = ((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function boxIntersectsDoorSwing(box, door) {
  // 사분원 경계 사각형
  let qBox;
  if (door.quad === 'tl') qBox = { x1: door.cx - door.r, z1: door.cz - door.r, x2: door.cx, z2: door.cz };
  else if (door.quad === 'bl') qBox = { x1: door.cx - door.r, z1: door.cz, x2: door.cx, z2: door.cz + door.r };
  else qBox = { x1: door.cx, z1: door.cz, x2: door.cx + door.r, z2: door.cz + door.r };

  const ix1 = Math.max(box.x1, qBox.x1);
  const iz1 = Math.max(box.z1, qBox.z1);
  const ix2 = Math.min(box.x2, qBox.x2);
  const iz2 = Math.min(box.z2, qBox.z2);
  if (ix2 - ix1 <= 1.5 || iz2 - iz1 <= 1.5) return false;

  const qx = clamp(door.cx, ix1, ix2);
  const qz = clamp(door.cz, iz1, iz2);
  const dist = Math.hypot(qx - door.cx, qz - door.cz);
  return dist < door.r - 1.5;
}

function validateAll(items) {
  const map = new Map();
  const collidedDoors = new Set();
  const wallBoxes = [
    ...plan.outerWalls.map(r => rectToBox(...r)),
    ...plan.innerWalls.map(r => rectToBox(...r)),
    ...plan.windows.map(r => rectToBox(...r))
  ];
  const fixedBoxes = [
    ...BUILTIN_KITCHEN.map(f => ({ name: f.label, box: rectToBox(f.x, f.z, f.w, f.d) })),
    ...FIXED_FIXTURES.map(f => ({ name: f.label, box: rectToBox(f.x, f.z, f.w, f.d) }))
  ];

  for (const item of items) {
    const warns = [];
    const box = getItemBox(item);

    // 1. 집 바깥 벗어남 검사 (안쪽 2cm 여유)
    const testPts = [
      [item.x, item.z],
      [box.x1 + 2, box.z1 + 2],
      [box.x2 - 2, box.z1 + 2],
      [box.x1 + 2, box.z2 - 2],
      [box.x2 - 2, box.z2 - 2]
    ];
    if (testPts.some(([x, z]) => !pointInPolygon(x, z, plan.perimeter))) {
      warns.push('집 도면 바깥으로 벗어남');
    }

    // 2. 벽·창문 침범 검사
    if (wallBoxes.some(wb => boxesOverlap(box, wb, 1.5))) {
      warns.push('벽과 겹침');
    }

    // 3. 문 열림 범위 침범 검사
    for (const door of DOOR_SWINGS) {
      if (boxIntersectsDoorSwing(box, door)) {
        warns.push(`${door.name} 열리는 범위 침범`);
        collidedDoors.add(door.id);
      }
    }
    for (const pass of DOOR_PASSAGES) {
      if (boxesOverlap(box, rectToBox(pass.x, pass.z, pass.w, pass.d), 1.5)) {
        warns.push(`${pass.name} 막힘`);
      }
    }

    // 4. 붙박이 주방 및 기본 설비 겹침 검사
    for (const fx of fixedBoxes) {
      if (boxesOverlap(box, fx.box, 1.5)) {
        warns.push(`${fx.name}와 겹침`);
      }
    }

    // 5. 다른 배치 가구와 겹침 검사
    for (const other of items) {
      if (other.id === item.id) continue;
      if (boxesOverlap(box, getItemBox(other), 1.5)) {
        warns.push(`'${other.name}'와 겹침`);
      }
    }

    map.set(item.id, [...new Set(warns)]);
  }
  return { map, collidedDoors };
}

export function initInterior({ onChange, onGo3D }) {
  const $ = id => document.getElementById(id);
  const svg = $('plan2d-svg');
  const wrap = $('plan2d-wrap');
  const catalogEl = $('furniture-catalog');
  const nameInput = $('furn-name');
  const wInput = $('furn-width');
  const dInput = $('furn-depth');
  const placeBtn = $('place-mode-btn');
  const placedListEl = $('placed-list');
  const placedCountEl = $('placed-count');
  const clearAllBtn = $('clear-all-btn');
  const selTitle = $('sel-furn-title');
  const selActions = $('selection-actions');
  const selW = $('sel-w');
  const selD = $('sel-d');
  const snapToggle = $('snap-toggle');
  const banner = $('placement-banner');
  const bannerText = $('placement-banner-text');
  const warningBar = $('warning-bar');
  const warningText = $('warning-text');
  const saveBadge = $('save-badge');

  let items = loadItems();
  let selectedId = null;
  let activeType = 'bed';
  let placeMode = true;
  let dragState = null;
  let validation = { map: new Map(), collidedDoors: new Set() };

  // SVG 레이어 구조
  const defs = svgEl('defs');
  const gridPattern = svgEl('pattern', { id: 'grid50', width: 50, height: 50, patternUnits: 'userSpaceOnUse' });
  gridPattern.append(svgEl('path', { d: 'M 50 0 L 0 0 0 50', fill: 'none', stroke: '#cbd6d8', 'stroke-width': 0.8 }));
  const subGridPattern = svgEl('pattern', { id: 'grid10', width: 10, height: 10, patternUnits: 'userSpaceOnUse' });
  subGridPattern.append(svgEl('path', { d: 'M 10 0 L 0 0 0 10', fill: 'none', stroke: '#e2e9eb', 'stroke-width': 0.5 }));
  defs.append(subGridPattern, gridPattern);
  svg.append(defs);

  const staticLayer = svgEl('g', { id: 'layer-static' });
  const doorSwingLayer = svgEl('g', { id: 'layer-doors', 'pointer-events': 'none' });
  const furnitureLayer = svgEl('g', { id: 'layer-furniture' });
  const previewLayer = svgEl('g', { id: 'layer-preview', 'pointer-events': 'none' });
  svg.append(staticLayer, doorSwingLayer, furnitureLayer, previewLayer);

  buildStaticPlan(staticLayer);

  // 가구 카탈로그 버튼 생성
  for (const preset of FURNITURE_CATALOG) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'catalog-card';
    card.dataset.type = preset.type;
    card.draggable = true;
    card.innerHTML = `
      <span class="cat-icon" aria-hidden="true">${preset.icon}</span>
      <span class="cat-name">${preset.name}</span>
      <span class="cat-size">${preset.w}×${preset.d}</span>
    `;
    card.addEventListener('click', () => selectCatalogType(preset.type, true));
    card.addEventListener('dragstart', e => {
      selectCatalogType(preset.type, false);
      const spec = getCurrentSpec();
      e.dataTransfer.setData('application/json', JSON.stringify(spec));
      e.dataTransfer.effectAllowed = 'copy';
    });
    catalogEl.append(card);
  }

  function loadItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveItems() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      saveBadge.textContent = '자동 저장됨';
    } catch {
      saveBadge.textContent = '저장 공간 부족';
    }
  }

  function refreshValidationAndRender() {
    validation = validateAll(items);
    renderDoorSwings();
    renderFurniture();
    renderPlacedList();
    updateSelectionBar();
    updateWarningBar();
  }

  function notify() {
    saveItems();
    refreshValidationAndRender();
    onChange?.(items);
  }

  function getPreset(type) {
    return FURNITURE_CATALOG.find(p => p.type === type) || FURNITURE_CATALOG[FURNITURE_CATALOG.length - 1];
  }

  function selectCatalogType(type, enablePlaceMode) {
    activeType = type;
    const preset = getPreset(type);
    nameInput.value = type === 'custom' ? '가구' : preset.name;
    wInput.value = preset.w;
    dInput.value = preset.d;
    catalogEl.querySelectorAll('.catalog-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.type === type);
    });
    if (enablePlaceMode) setPlaceMode(true);
  }

  function getCurrentSpec() {
    const preset = getPreset(activeType);
    const w = clamp(Math.round(Number(wInput.value) || preset.w), 20, 500);
    const d = clamp(Math.round(Number(dInput.value) || preset.d), 20, 500);
    const name = (nameInput.value || '').trim() || preset.name;
    return {
      type: preset.type,
      name,
      w,
      d,
      h: preset.h,
      color: preset.color,
      stroke: preset.stroke
    };
  }

  function setPlaceMode(on) {
    placeMode = on;
    placeBtn.setAttribute('aria-pressed', String(on));
    placeBtn.classList.toggle('active', on);
    placeBtn.textContent = on ? '도면 클릭해서 놓기 (켜짐)' : '도면 클릭해서 놓기';
    wrap.classList.toggle('placing', on);
    banner.hidden = !on;
    if (on) {
      const spec = getCurrentSpec();
      bannerText.textContent = `[${spec.name} ${spec.w}×${spec.d}cm] 도면의 원하는 자리를 클릭해서 놓아주세요`;
    } else {
      previewLayer.innerHTML = '';
    }
  }

  function snap(val) {
    return snapToggle.checked ? Math.round(val / 5) * 5 : Math.round(val);
  }

  function clientToSvg(clientX, clientY) {
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 200, z: 200 };
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, z: p.y };
  }

  function addFurnitureAt(x, z, specOverride) {
    const spec = specOverride || getCurrentSpec();
    const item = {
      id: `f-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: spec.type,
      name: spec.name,
      w: spec.w,
      d: spec.d,
      h: spec.h,
      color: spec.color,
      stroke: spec.stroke,
      x: clamp(snap(x), -10, 810),
      z: clamp(snap(z), -10, 510),
      rotation: 0
    };
    items.push(item);
    selectedId = item.id;
    setPlaceMode(false);
    notify();
  }

  function getSelected() {
    return items.find(i => i.id === selectedId) || null;
  }

  function rotateSelected(delta) {
    const item = getSelected();
    if (!item) return;
    item.rotation = (item.rotation + delta + 360) % 360;
    notify();
  }

  function deleteSelected() {
    if (!selectedId) return;
    items = items.filter(i => i.id !== selectedId);
    selectedId = null;
    notify();
  }

  function duplicateSelected() {
    const item = getSelected();
    if (!item) return;
    const copy = {
      ...item,
      id: `f-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      x: clamp(item.x + 25, 0, 800),
      z: clamp(item.z + 25, 0, 500)
    };
    items.push(copy);
    selectedId = copy.id;
    notify();
  }

  function buildStaticPlan(layer) {
    const pts = plan.perimeter.map(([x, z]) => `${x},${z}`).join(' ');
    layer.append(svgEl('polygon', { points: pts, fill: '#f9fbfb', stroke: '#b8c6c9', 'stroke-width': 2 }));

    const roomFills = { wood: '#f7f1e6', tile: '#e8f0ef', entry: '#e4e9e9' };
    for (const room of plan.rooms) {
      const [x, z, w, d] = room.bounds;
      layer.append(svgEl('rect', {
        x, y: z, width: w, height: d,
        fill: roomFills[room.material] || '#f7f1e6',
        stroke: '#e0e6e4', 'stroke-width': 1
      }));
    }
    layer.append(svgEl('rect', { x: 290, y: 310, width: 370, height: 70, fill: '#f7f1e6' }));
    layer.append(svgEl('rect', { x: 660, y: 200, width: 140, height: 180, fill: '#f7f1e6' }));

    const clip = svgEl('clipPath', { id: 'plan-clip' });
    clip.append(svgEl('polygon', { points: pts }));
    defs.append(clip);
    layer.append(svgEl('rect', { x: -20, y: -20, width: 840, height: 540, fill: 'url(#grid10)', 'clip-path': 'url(#plan-clip)', opacity: 0.45 }));
    layer.append(svgEl('rect', { x: -20, y: -20, width: 840, height: 540, fill: 'url(#grid50)', 'clip-path': 'url(#plan-clip)', opacity: 0.75 }));

    // 붙박이 주방 (싱크대 + 조리대 기본 고정 표시)
    for (const k of BUILTIN_KITCHEN) {
      const g = svgEl('g');
      g.append(svgEl('rect', {
        x: k.x, y: k.z, width: k.w, height: k.d, rx: 3,
        fill: '#d9e3e1', stroke: '#3f5f5a', 'stroke-width': 2
      }));
      if (k.kind === 'sink') {
        // 싱크볼 표현
        g.append(svgEl('rect', { x: 750, y: 237, width: 40, height: 49, rx: 5, fill: '#b7cac9', stroke: '#567473', 'stroke-width': 1.4 }));
      } else if (k.kind === 'stove') {
        // 인덕션/가스레인지 화구 표현
        g.append(svgEl('rect', { x: 635, y: 332, width: 46, height: 37, rx: 4, fill: '#5d7375', opacity: 0.3 }));
        g.append(svgEl('circle', { cx: 647, cy: 342, r: 8, fill: 'none', stroke: '#455c5f', 'stroke-width': 1.5 }));
        g.append(svgEl('circle', { cx: 668, cy: 356, r: 9, fill: 'none', stroke: '#455c5f', 'stroke-width': 1.5 }));
      }
      const tx = k.kind === 'stove' ? k.x + k.w - 28 : k.x + k.w / 2;
      const ty = k.kind === 'sink' ? k.z + 124 : k.z + k.d / 2 - 2;
      const t = svgEl('text', {
        x: tx, y: ty,
        'text-anchor': 'middle', 'font-size': 11.5, fill: '#2a4743', 'font-weight': 700
      });
      t.textContent = k.label;
      const t2 = svgEl('text', {
        x: tx, y: ty + 13,
        'text-anchor': 'middle', 'font-size': 9.5, fill: '#4c6d68', 'font-weight': 600
      });
      t2.textContent = '붙박이';
      g.append(t, t2);
      layer.append(g);
    }

    // 기타 기본 설비
    for (const fx of FIXED_FIXTURES) {
      const g = svgEl('g', { opacity: 0.9 });
      g.append(svgEl('rect', {
        x: fx.x, y: fx.z, width: fx.w, height: fx.d, rx: 4,
        fill: '#e3eaec', stroke: '#8da3a8', 'stroke-width': 1.5
      }));
      const t = svgEl('text', {
        x: fx.x + fx.w / 2, y: fx.z + fx.d / 2 + 4,
        'text-anchor': 'middle', 'font-size': 11.5, fill: '#516970', 'font-weight': 600
      });
      t.textContent = fx.label;
      g.append(t);
      layer.append(g);
    }

    // 방 이름 워터마크
    for (const room of plan.rooms) {
      const t = svgEl('text', {
        x: room.label[0], y: room.label[1],
        'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700,
        fill: '#5c7575', opacity: 0.52, 'pointer-events': 'none'
      });
      t.textContent = room.name;
      const sub = svgEl('text', {
        x: room.label[0], y: room.label[1] + 19,
        'text-anchor': 'middle', 'font-size': 12, fill: '#758b8b', opacity: 0.62, 'pointer-events': 'none'
      });
      sub.textContent = room.size;
      layer.append(t, sub);
    }

    // 외벽 & 내벽
    for (const [x, z, w, d] of plan.outerWalls) {
      layer.append(svgEl('rect', { x, y: z, width: w, height: d, fill: '#2c4249' }));
    }
    for (const [x, z, w, d] of plan.innerWalls) {
      layer.append(svgEl('rect', { x, y: z, width: w, height: d, fill: '#476168' }));
    }

    // 창문
    for (const [x, z, w, d] of plan.windows) {
      layer.append(svgEl('rect', { x, y: z, width: w, height: d, fill: '#9fd0df', stroke: '#4a7a88', 'stroke-width': 1.5 }));
    }

    // 문 개구부
    for (const [x, z, w, d] of plan.openings) {
      layer.append(svgEl('rect', { x, y: z, width: w, height: d, fill: '#ffffff', opacity: 0.85, stroke: '#9ab0b3', 'stroke-width': 1 }));
    }

    drawDim(layer, 0, -45, 320, -45, '320 cm');
    drawDim(layer, 330, -45, 660, -45, '330 cm');
    drawDim(layer, 670, -45, 800, -45, '130 cm');
    drawDim(layer, -48, 0, -48, 300, '300 cm', true);
    drawDim(layer, -48, 310, -48, 500, '190 cm', true);
    drawDim(layer, 0, 548, 280, 548, '280 cm (임시)');
    drawDim(layer, 290, 548, 430, 548, '140 cm (임시)');
  }

  // 문 열림 반경(부채꼴) 시각화 (충돌 시 빨간색 경고 강조)
  function renderDoorSwings() {
    doorSwingLayer.innerHTML = '';
    for (const door of DOOR_SWINGS) {
      const hit = validation.collidedDoors.has(door.id);
      const a1 = (door.startDeg * Math.PI) / 180;
      const a2 = (door.endDeg * Math.PI) / 180;
      const x1 = door.cx + door.r * Math.cos(a1);
      const y1 = door.cz + door.r * Math.sin(a1);
      const x2 = door.cx + door.r * Math.cos(a2);
      const y2 = door.cz + door.r * Math.sin(a2);

      // 부채꼴 영역
      const dPath = `M ${door.cx} ${door.cz} L ${x1} ${y1} A ${door.r} ${door.r} 0 0 1 ${x2} ${y2} Z`;
      doorSwingLayer.append(svgEl('path', {
        d: dPath,
        fill: hit ? '#e04f4f' : '#4a8f7b',
        'fill-opacity': hit ? 0.22 : 0.08,
        stroke: hit ? '#d13b3b' : '#589483',
        'stroke-width': hit ? 2 : 1.2,
        'stroke-dasharray': '5 4'
      }));

      // 문짝 선 (열린 방향 표시)
      const midA = ((door.startDeg + door.endDeg) / 2 * Math.PI) / 180;
      doorSwingLayer.append(svgEl('line', {
        x1: door.cx, y1: door.cz,
        x2: door.cx + door.r * Math.cos(midA),
        y2: door.cz + door.r * Math.sin(midA),
        stroke: hit ? '#c63636' : '#8b6f4e',
        'stroke-width': 3.5,
        'stroke-linecap': 'round'
      }));
    }
  }

  function drawDim(layer, x1, y1, x2, y2, text, vertical = false) {
    layer.append(svgEl('line', { x1, y1, x2, y2, stroke: '#5c8c7c', 'stroke-width': 1.2 }));
    const tick = 6;
    if (vertical) {
      layer.append(svgEl('line', { x1: x1 - tick, y1, x2: x1 + tick, y2: y1, stroke: '#5c8c7c', 'stroke-width': 1.2 }));
      layer.append(svgEl('line', { x1: x2 - tick, y1: y2, x2: x2 + tick, y2: y2, stroke: '#5c8c7c', 'stroke-width': 1.2 }));
    } else {
      layer.append(svgEl('line', { x1, y1: y1 - tick, x2: x1, y2: y1 + tick, stroke: '#5c8c7c', 'stroke-width': 1.2 }));
      layer.append(svgEl('line', { x1: x2, y1: y2 - tick, x2: x2, y2: y2 + tick, stroke: '#5c8c7c', 'stroke-width': 1.2 }));
    }
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const t = svgEl('text', {
      x: vertical ? mx - 10 : mx,
      y: vertical ? my + 4 : my - 7,
      'text-anchor': 'middle', 'font-size': 12, fill: '#477265', 'font-weight': 600,
      transform: vertical ? `rotate(-90 ${mx - 10} ${my})` : ''
    });
    t.textContent = text;
    layer.append(t);
  }

  function renderFurniture() {
    furnitureLayer.innerHTML = '';
    for (const item of items) {
      const isSel = item.id === selectedId;
      const warns = validation.map.get(item.id) || [];
      const hasWarn = warns.length > 0;

      const g = svgEl('g', {
        class: `furn-item${isSel ? ' selected' : ''}${hasWarn ? ' has-warn' : ''}`,
        'data-id': item.id,
        transform: `translate(${item.x} ${item.z}) rotate(${item.rotation})`
      });

      g.append(svgEl('rect', {
        x: -item.w / 2, y: -item.d / 2, width: item.w, height: item.d, rx: 5,
        fill: hasWarn ? '#ffe5e5' : (item.color || '#e2e8e6'),
        stroke: hasWarn ? '#d13434' : (isSel ? '#1d6f5f' : (item.stroke || '#607578')),
        'stroke-width': (isSel || hasWarn) ? 3.2 : 1.8
      }));

      // 가구 방향 디테일
      if (item.type === 'bed') {
        g.append(svgEl('rect', { x: -item.w / 2 + 4, y: -item.d / 2 + 4, width: item.w - 8, height: Math.min(26, item.d * 0.18), rx: 4, fill: '#fffdf9', stroke: '#b5a287', 'stroke-width': 1.2 }));
        g.append(svgEl('line', { x1: -item.w / 2, y1: -item.d / 2 + Math.min(48, item.d * 0.3), x2: item.w / 2, y2: -item.d / 2 + Math.min(48, item.d * 0.3), stroke: '#b5a287', 'stroke-width': 1.2, 'stroke-dasharray': '5 3' }));
      } else if (item.type === 'sofa') {
        g.append(svgEl('rect', { x: -item.w / 2 + 3, y: -item.d / 2 + 3, width: item.w - 6, height: Math.min(18, item.d * 0.25), rx: 3, fill: '#9eb8ae', opacity: 0.7 }));
      } else if (item.type === 'chair') {
        g.append(svgEl('rect', { x: -item.w / 2 + 4, y: -item.d / 2 + 3, width: item.w - 8, height: Math.max(7, item.d * 0.18), rx: 3, fill: '#8b6f47', opacity: 0.65 }));
      } else if (item.type === 'wardrobe' || item.type === 'dresser' || item.type === 'bookshelf') {
        g.append(svgEl('line', { x1: -item.w / 2 + 8, y1: item.d / 2 - 5, x2: item.w / 2 - 8, y2: item.d / 2 - 5, stroke: item.stroke || '#5a6d72', 'stroke-width': 2.2 }));
      } else if (item.type === 'tvstand') {
        g.append(svgEl('line', { x1: -item.w * 0.36, y1: 0, x2: item.w * 0.36, y2: 0, stroke: '#2c3f46', 'stroke-width': 4, 'stroke-linecap': 'round' }));
      } else {
        g.append(svgEl('circle', { cx: 0, cy: item.d / 2 - 7, r: 3, fill: item.stroke || '#5a6d72', opacity: 0.65 }));
      }

      if (isSel) {
        g.append(svgEl('rect', {
          x: -item.w / 2 - 5, y: -item.d / 2 - 5, width: item.w + 10, height: item.d + 10, rx: 7,
          fill: 'none', stroke: hasWarn ? '#d13434' : '#24826f', 'stroke-width': 1.8, 'stroke-dasharray': '6 4'
        }));
      }

      const textRot = item.rotation === 180 ? 180 : (item.rotation === 270 ? 90 : (item.rotation === 90 ? -90 : 0));
      const labelGroup = svgEl('g', { transform: `rotate(${textRot})`, 'pointer-events': 'none' });
      const title = svgEl('text', {
        x: 0, y: -2, 'text-anchor': 'middle',
        'font-size': Math.min(15, Math.max(10.5, Math.min(item.w, item.d) * 0.22)),
        'font-weight': 700, fill: hasWarn ? '#9e1f1f' : '#22353d'
      });
      title.textContent = (hasWarn ? '⚠ ' : '') + item.name;
      const dim = svgEl('text', {
        x: 0, y: 12, 'text-anchor': 'middle',
        'font-size': 10, fill: hasWarn ? '#b83232' : '#4f656e', 'font-weight': 500
      });
      dim.textContent = `${item.w}×${item.d}`;
      labelGroup.append(title, dim);
      g.append(labelGroup);

      g.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.stopPropagation();
        setPlaceMode(false);
        selectedId = item.id;
        refreshValidationAndRender();
        const pt = clientToSvg(e.clientX, e.clientY);
        dragState = {
          id: item.id,
          offsetX: item.x - pt.x,
          offsetZ: item.z - pt.z,
          moved: false
        };
        svg.setPointerCapture(e.pointerId);
      });

      furnitureLayer.append(g);
    }
  }

  function renderPlacedList() {
    placedCountEl.textContent = String(items.length);
    if (!items.length) {
      placedListEl.innerHTML = '<p class="empty-hint">아직 놓인 가구가 없어요.</p>';
      return;
    }
    placedListEl.innerHTML = '';
    for (const item of items) {
      const warns = validation.map.get(item.id) || [];
      const row = document.createElement('div');
      row.className = `placed-row${item.id === selectedId ? ' active' : ''}${warns.length ? ' has-warn' : ''}`;
      row.innerHTML = `
        <button type="button" class="placed-select" title="${warns.join(', ')}">
          <span class="placed-name">${warns.length ? '<span class="placed-warn">⚠</span>' : ''}${item.name}</span>
          <span class="placed-dim">${item.w}×${item.d}cm · ${item.rotation}°</span>
        </button>
        <button type="button" class="placed-del" title="삭제" aria-label="${item.name} 삭제">✕</button>
      `;
      row.querySelector('.placed-select').addEventListener('click', () => {
        selectedId = item.id;
        setPlaceMode(false);
        refreshValidationAndRender();
      });
      row.querySelector('.placed-del').addEventListener('click', () => {
        items = items.filter(i => i.id !== item.id);
        if (selectedId === item.id) selectedId = null;
        notify();
      });
      placedListEl.append(row);
    }
  }

  function updateWarningBar() {
    const messages = [];
    const sel = getSelected();
    if (sel) {
      const sw = validation.map.get(sel.id) || [];
      if (sw.length) messages.push(`[${sel.name}] ${sw.join(', ')}`);
    }
    for (const item of items) {
      if (sel && item.id === sel.id) continue;
      const w = validation.map.get(item.id) || [];
      if (w.length) messages.push(`[${item.name}] ${w.join(', ')}`);
    }
    if (!messages.length) {
      warningBar.hidden = true;
      return;
    }
    warningBar.hidden = false;
    warningText.textContent = messages.slice(0, 3).join('  |  ') + (messages.length > 3 ? ` 외 ${messages.length - 3}건` : '');
  }

  function updateSelectionBar() {
    const item = getSelected();
    if (!item) {
      selTitle.textContent = '가구를 선택하면 여기서 돌리거나 지울 수 있어요';
      selActions.hidden = true;
      return;
    }
    selTitle.textContent = `선택됨: ${item.name} (${item.rotation}°)`;
    selW.value = item.w;
    selD.value = item.d;
    selActions.hidden = false;
  }

  svg.addEventListener('pointermove', e => {
    const pt = clientToSvg(e.clientX, e.clientY);
    if (dragState) {
      const item = items.find(i => i.id === dragState.id);
      if (!item) return;
      item.x = clamp(snap(pt.x + dragState.offsetX), -10, 810);
      item.z = clamp(snap(pt.z + dragState.offsetZ), -10, 510);
      dragState.moved = true;
      refreshValidationAndRender();
      return;
    }
    if (placeMode) {
      const spec = getCurrentSpec();
      const x = snap(pt.x);
      const z = snap(pt.z);
      previewLayer.innerHTML = '';
      previewLayer.append(svgEl('rect', {
        x: x - spec.w / 2, y: z - spec.d / 2, width: spec.w, height: spec.d, rx: 5,
        fill: spec.color, 'fill-opacity': 0.55, stroke: '#1d6f5f', 'stroke-width': 2, 'stroke-dasharray': '6 4'
      }));
    }
  });

  svg.addEventListener('pointerup', e => {
    if (dragState) {
      const moved = dragState.moved;
      dragState = null;
      if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
      if (moved) notify();
    }
  });

  svg.addEventListener('pointerleave', () => {
    if (!dragState) previewLayer.innerHTML = '';
  });

  svg.addEventListener('click', e => {
    if (dragState) return;
    if (placeMode) {
      const pt = clientToSvg(e.clientX, e.clientY);
      addFurnitureAt(pt.x, pt.z);
      previewLayer.innerHTML = '';
    } else if (e.target === svg || e.target.closest('#layer-static')) {
      selectedId = null;
      refreshValidationAndRender();
    }
  });

  wrap.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const pt = clientToSvg(e.clientX, e.clientY);
    const spec = getCurrentSpec();
    previewLayer.innerHTML = '';
    previewLayer.append(svgEl('rect', {
      x: snap(pt.x) - spec.w / 2, y: snap(pt.z) - spec.d / 2, width: spec.w, height: spec.d, rx: 5,
      fill: spec.color, 'fill-opacity': 0.55, stroke: '#1d6f5f', 'stroke-width': 2, 'stroke-dasharray': '6 4'
    }));
  });

  wrap.addEventListener('dragleave', () => {
    previewLayer.innerHTML = '';
  });

  wrap.addEventListener('drop', e => {
    e.preventDefault();
    previewLayer.innerHTML = '';
    const pt = clientToSvg(e.clientX, e.clientY);
    let spec = null;
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (raw) spec = JSON.parse(raw);
    } catch { /* ignore */ }
    addFurnitureAt(pt.x, pt.z, spec);
  });

  placeBtn.addEventListener('click', () => setPlaceMode(!placeMode));
  $('cancel-place-btn').addEventListener('click', () => setPlaceMode(false));
  $('btn-rotate-cw').addEventListener('click', () => rotateSelected(90));
  $('btn-rotate-ccw').addEventListener('click', () => rotateSelected(-90));
  $('btn-duplicate').addEventListener('click', duplicateSelected);
  $('btn-delete').addEventListener('click', deleteSelected);
  $('go-3d-btn').addEventListener('click', () => onGo3D?.());

  selW.addEventListener('change', () => {
    const item = getSelected();
    if (!item) return;
    item.w = clamp(Math.round(Number(selW.value) || item.w), 20, 500);
    notify();
  });
  selD.addEventListener('change', () => {
    const item = getSelected();
    if (!item) return;
    item.d = clamp(Math.round(Number(selD.value) || item.d), 20, 500);
    notify();
  });

  for (const inp of [nameInput, wInput, dInput]) {
    inp.addEventListener('input', () => {
      if (placeMode) setPlaceMode(true);
    });
  }

  clearAllBtn.addEventListener('click', () => {
    if (!items.length) return;
    if (!confirm('배치한 가구를 모두 비울까요?')) return;
    items = [];
    selectedId = null;
    notify();
  });

  window.addEventListener('keydown', e => {
    if ($('interior-stage').hidden) return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      rotateSelected(90);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selectedId) {
        e.preventDefault();
        deleteSelected();
      }
    } else if (e.key === 'Escape') {
      if (placeMode) setPlaceMode(false);
      else {
        selectedId = null;
        refreshValidationAndRender();
      }
    }
  });

  selectCatalogType('bed', true);
  refreshValidationAndRender();
  onChange?.(items);

  return {
    getItems: () => items
  };
}
