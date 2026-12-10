import { plan } from './plan.js';

const STORAGE_KEY = 'room-tour-interior-furniture-v1';
const BOILER_STORAGE_KEY = 'room-tour-boiler-dir-v1';
const SAVED_PLANS_KEY = 'room-tour-saved-plans-v1';
const EXTRA_COSTS_KEY = 'room-tour-extra-costs-v1';
const SVG_NS = 'http://www.w3.org/2000/svg';

const DEFAULT_EXTRA_COSTS = [
  { id: 'c-broker',  name: '매매 중개수수료',               range: '100~110만',  amount: 105, enabled: true },
  { id: 'c-reg',     name: '소유권이전 등기비',             range: '45~75만',    amount: 60,  enabled: true },
  { id: 'c-stamp',   name: '매매계약서 인지세',             range: '0~15만',     amount: 7.5, enabled: true },
  { id: 'c-loan',    name: '대출 부대비용',                 range: '15~50만',    amount: 30,  enabled: true },
  { id: 'c-move',    name: '포장이사',                      range: '55~100만',   amount: 75,  enabled: true },
  { id: 'c-ladder',  name: '사다리차·엘리베이터 사용료',    range: '0~30만',     amount: 15,  enabled: true },
  { id: 'c-clean',   name: '입주청소',                      range: '18~30만',    amount: 24,  enabled: true },
  { id: 'c-utility', name: '인터넷·정수기 이전, 폐기물',    range: '0~15만',     amount: 10,  enabled: true },
  { id: 'c-settle',  name: '기존 집 관리비·공과금 정산',    range: '5~30만',     amount: 15,  enabled: true },
  { id: 'c-repair',  name: '도배·장판·실리콘 등 수리',      range: '20~100만+',  amount: 50,  enabled: true }
];

export const BOILER_PRESETS = [
  { id: 0, label: '위쪽 벽(오른쪽)', x: 752, z: 3,  w: 38, d: 25, rot: 0 },
  { id: 1, label: '오른쪽 벽',       x: 772, z: 18, w: 25, d: 38, rot: 90 },
  { id: 2, label: '왼쪽 벽',         x: 673, z: 18, w: 25, d: 38, rot: 270 },
  { id: 3, label: '위쪽 벽(왼쪽)',   x: 682, z: 3,  w: 38, d: 25, rot: 0 }
];

export const FURNITURE_CATALOG = [
  { type: 'bed',       name: '침대',       w: 110, d: 200, h: 0.52, color: '#e9decb', stroke: '#9f8868', icon: '🛏' },
  { type: 'sofa',      name: '소파',       w: 180, d: 85,  h: 0.78, color: '#c8d9d2', stroke: '#4c7266', icon: '🛋' },
  { type: 'desk',      name: '일반 책상',  w: 120, d: 60,  h: 0.74, color: '#ffffff', stroke: '#8c999e', icon: '⬜' },
  { type: 'desk_dual', name: '컴퓨터 책상', w: 140, d: 70, h: 0.74, color: '#ffffff', stroke: '#5d737d', icon: '🖥' },
  { type: 'l_desk',    name: 'ㄱ자 책상',  w: 160, d: 140, h: 0.74, color: '#ffffff', stroke: '#6c8087', icon: '┐' },
  { type: 'chair',         name: '의자',       w: 48,  d: 48,  h: 0.82, color: '#f5f6f7', stroke: '#829096', icon: '🪑' },
  { type: 'office_chair1', name: '컴퓨터의자1', w: 62,  d: 62,  h: 1.05, color: '#f4f7f8', stroke: '#60767f', icon: '💺' },
  { type: 'office_chair2', name: '컴퓨터의자2', w: 66,  d: 66,  h: 1.22, color: '#eef2f5', stroke: '#455c66', icon: '🎮' },
  { type: 'stool1',        name: '원형 스툴',  w: 38,  d: 38,  h: 0.45, color: '#ffffff', stroke: '#8b999e', icon: '⚪' },
  { type: 'stool2',        name: '사각 스툴',  w: 42,  d: 42,  h: 0.45, color: '#ffffff', stroke: '#7a8a90', icon: '◻' },
  { type: 'hanger1',   name: '행거 1',     w: 90,  d: 45,  h: 1.68, color: '#ffffff', stroke: '#7b8c91', icon: '🧥' },
  { type: 'hanger2',   name: '행거 2',     w: 120, d: 45,  h: 1.72, color: '#ffffff', stroke: '#6c8087', icon: '👔' },
  { type: 'vanity1',   name: '화장대 1',   w: 80,  d: 45,  h: 0.76, color: '#ffffff', stroke: '#8f9aa0', icon: '🪞' },
  { type: 'vanity2',   name: '화장대 2',   w: 100, d: 45,  h: 0.76, color: '#ffffff', stroke: '#788991', icon: '💄' },
  { type: 'cabinet1',  name: '수납장 1',   w: 120, d: 40,  h: 0.82, color: '#ffffff', stroke: '#7b8d92', icon: '🗄' },
  { type: 'cabinet2',  name: '수납장 2',   w: 80,  d: 40,  h: 1.80, color: '#ffffff', stroke: '#6c8087', icon: '🗃' },
  { type: 'slim_cab',  name: '틈새수납장', w: 40,  d: 33,  h: 1.80, color: '#ffffff', stroke: '#7b8d92', icon: '▯' },
  { type: 'wash_tower',    name: '세탁기타워', w: 70,  d: 75,  h: 1.89, color: '#f7f9fa', stroke: '#5d737a', icon: '🫧' },
  { type: 'fridge',        name: '냉장고',     w: 60,  d: 66,  h: 1.85, color: '#cfd5d8', stroke: '#576166', icon: '🧊' },
  { type: 'arch_wall',     name: '아치형 가벽', w: 200, d: 10,  h: 2.35, color: '#f3f1eb', stroke: '#4d676e', icon: '⛩' },
  { type: 'tv_set',        name: 'TV다이+TV',  w: 150, d: 40,  h: 0.48, color: '#ffffff', stroke: '#546973', icon: '📺' },
  { type: 'wall_ac',       name: '벽걸이 에어컨', w: 85, d: 24, h: 0.30, color: '#f7fbfc', stroke: '#3c7a89', icon: '❄️' },
  { type: 'wardrobe',  name: '옷장',       w: 120, d: 60,  h: 1.95, color: '#f4f2ec', stroke: '#7f786c', icon: '🚪' },
  { type: 'table',     name: '식탁',       w: 120, d: 75,  h: 0.74, color: '#f7f5f0', stroke: '#8f8472', icon: '🍽' },
  { type: 'dresser',   name: '서랍장',     w: 80,  d: 45,  h: 0.85, color: '#f7f5f0', stroke: '#8c8376', icon: '📦' },
  { type: 'bookshelf', name: '책장',       w: 80,  d: 30,  h: 1.80, color: '#f7f5f0', stroke: '#7b756b', icon: '📚' },
  { type: 'custom',    name: '직접입력',   w: 80,  d: 60,  h: 0.75, color: '#ffffff', stroke: '#526e78', icon: '➕' }
];

// 붙박이 주방 (기본 고정)
const BUILTIN_KITCHEN = [
  { label: '싱크대', x: 740, z: 220, w: 60, d: 160, kind: 'sink' },
  { label: '조리대', x: 620, z: 320, w: 120, d: 60, kind: 'stove' }
];

// 기타 고정 설비 (보일러는 동적으로 추가, 냉장고/세탁기 제외)
const FIXED_FIXTURES = [
  { label: '신발장', x: 440, z: 400, w: 30, d: 55 },
  { label: '세면대', x: 300, z: 458, w: 46, d: 29 },
  { label: '변기',   x: 375, z: 430, w: 36, d: 58 }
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

export function getLDeskDims(item) {
  const w = item.w || 160;
  const d = item.d || 140;
  const topDepth = clamp(Number(item.topDepth) || 60, 30, Math.max(30, d - 20));
  const sideWidth = clamp(Number(item.sideWidth) || 50, 30, Math.max(30, w - 20));
  return { w, d, topDepth, sideWidth };
}

function getItemBoxes(item) {
  if (item.type !== 'l_desk') return [getItemBox(item)];
  // ㄱ자 책상은 위쪽 가로 상판 + 오른쪽(또는 좌우반전 시 왼쪽) 세로 상판 2개 영역으로 분리
  const { w, d, topDepth, sideWidth } = getLDeskDims(item);
  const flip = !!item.flipX;
  const localRects = [
    { x1: -w / 2, z1: -d / 2, x2: w / 2, z2: -d / 2 + topDepth },
    flip
      ? { x1: -w / 2, z1: -d / 2 + topDepth, x2: -w / 2 + sideWidth, z2: d / 2 }
      : { x1: w / 2 - sideWidth, z1: -d / 2 + topDepth, x2: w / 2, z2: d / 2 }
  ];
  const rad = ((item.rotation || 0) * Math.PI) / 180;
  const cos = Math.round(Math.cos(rad));
  const sin = Math.round(Math.sin(rad));
  return localRects.map(r => {
    const pts = [
      [r.x1, r.z1], [r.x2, r.z1], [r.x2, r.z2], [r.x1, r.z2]
    ].map(([lx, lz]) => [item.x + lx * cos - lz * sin, item.z + lx * sin + lz * cos]);
    return {
      x1: Math.min(...pts.map(p => p[0])),
      z1: Math.min(...pts.map(p => p[1])),
      x2: Math.max(...pts.map(p => p[0])),
      z2: Math.max(...pts.map(p => p[1]))
    };
  });
}

function itemBoxesOverlap(aBoxes, bBoxes, tol = 1.5) {
  return aBoxes.some(ab => bBoxes.some(bb => boxesOverlap(ab, bb, tol)));
}

export function getArchDoorRange(item) {
  const w = item.w || 200;
  const aw = clamp(Number(item.archWidth) || 90, 50, Math.max(50, w - 20));
  const margin = Math.min(24, Math.max(8, (w - aw) * 0.22));
  const pos = item.archPos || 'center';
  let cx = 0;
  if (pos === 'left') cx = -w / 2 + margin + aw / 2;
  else if (pos === 'right') cx = w / 2 - margin - aw / 2;
  return { left: cx - aw / 2, right: cx + aw / 2, aw, cx };
}

// 아치형 가벽을 현재 위치에서 가장 가까운 양쪽 벽 사이에 자동으로 딱 맞춤
function fitArchWallToBounds(item) {
  const wallsAll = [...plan.outerWalls, ...plan.innerWalls, ...plan.windows, ...plan.openings];
  const isVertical = (item.rotation % 180) !== 0;
  const halfT = (item.d || 10) / 2;

  if (!isVertical) {
    // 가로 가벽: item.z 선상에서 왼쪽 벽 끝 ~ 오른쪽 벽 시작 탐색
    let leftEdge = -Infinity;
    let rightEdge = Infinity;
    for (const [wx, wz, ww, wd] of wallsAll) {
      if (wz + wd <= item.z - halfT + 1 || wz >= item.z + halfT - 1) continue;
      if (wx + ww <= item.x + 2 && wx + ww > leftEdge) leftEdge = wx + ww;
      if (wx >= item.x - 2 && wx < rightEdge) rightEdge = wx;
    }
    if (Number.isFinite(leftEdge) && Number.isFinite(rightEdge) && rightEdge - leftEdge >= 60) {
      item.w = Math.round(rightEdge - leftEdge);
      item.x = (leftEdge + rightEdge) / 2;
    }
  } else {
    // 세로 가벽: item.x 선상에서 위쪽 벽 끝 ~ 아래쪽 벽 시작 탐색
    let topEdge = -Infinity;
    let bottomEdge = Infinity;
    for (const [wx, wz, ww, wd] of wallsAll) {
      if (wx + ww <= item.x - halfT + 1 || wx >= item.x + halfT - 1) continue;
      if (wz + wd <= item.z + 2 && wz + wd > topEdge) topEdge = wz + wd;
      if (wz >= item.z - 2 && wz < bottomEdge) bottomEdge = wz;
    }
    if (Number.isFinite(topEdge) && Number.isFinite(bottomEdge) && bottomEdge - topEdge >= 60) {
      item.w = Math.round(bottomEdge - topEdge);
      item.z = (topEdge + bottomEdge) / 2;
    }
  }
  item.d = 10;
  item.archWidth = clamp(Number(item.archWidth) || 90, 50, Math.max(50, item.w - 20));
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

function validateAll(items, boilerPreset) {
  const map = new Map();
  const collidedDoors = new Set();
  const wallBoxes = [
    ...plan.outerWalls.map(r => rectToBox(...r)),
    ...plan.innerWalls.map(r => rectToBox(...r)),
    ...plan.windows.map(r => rectToBox(...r))
  ];
  const fixedBoxes = [
    ...BUILTIN_KITCHEN.map(f => ({ name: f.label, box: rectToBox(f.x, f.z, f.w, f.d) })),
    ...FIXED_FIXTURES.map(f => ({ name: f.label, box: rectToBox(f.x, f.z, f.w, f.d) })),
    { name: '보일러', box: rectToBox(boilerPreset.x, boilerPreset.z, boilerPreset.w, boilerPreset.d) }
  ];

  for (const item of items) {
    const warns = [];
    const subBoxes = getItemBoxes(item);

    const outOfBounds = subBoxes.some(box => {
      const cx = (box.x1 + box.x2) / 2, cz = (box.z1 + box.z2) / 2;
      const testPts = [
        [cx, cz],
        [box.x1 + 2, box.z1 + 2],
        [box.x2 - 2, box.z1 + 2],
        [box.x1 + 2, box.z2 - 2],
        [box.x2 - 2, box.z2 - 2]
      ];
      return testPts.some(([x, z]) => !pointInPolygon(x, z, plan.perimeter));
    });
    if (outOfBounds) warns.push('집 도면 바깥으로 벗어남');

    if (item.type !== 'arch_wall' && subBoxes.some(box => wallBoxes.some(wb => boxesOverlap(box, wb, 1.5)))) {
      warns.push('벽과 겹침');
    }

    for (const door of DOOR_SWINGS) {
      if (subBoxes.some(box => boxIntersectsDoorSwing(box, door))) {
        warns.push(`${door.name} 열리는 범위 침범`);
        collidedDoors.add(door.id);
      }
    }
    for (const pass of DOOR_PASSAGES) {
      if (subBoxes.some(box => boxesOverlap(box, rectToBox(pass.x, pass.z, pass.w, pass.d), 1.5))) {
        warns.push(`${pass.name} 막힘`);
      }
    }

    for (const fx of fixedBoxes) {
      if (subBoxes.some(box => boxesOverlap(box, fx.box, 1.5))) {
        warns.push(`${fx.name}와 겹침`);
      }
    }

    for (const other of items) {
      if (other.id === item.id) continue;
      if (itemBoxesOverlap(subBoxes, getItemBoxes(other), 1.5)) {
        warns.push(`'${other.name}'와 겹침`);
      }
    }

    map.set(item.id, [...new Set(warns)]);
  }
  return { map, collidedDoors };
}

export function initInterior({ onChange, onBoilerChange, onGo3D }) {
  const $ = id => document.getElementById(id);
  const svg = $('plan2d-svg');
  const wrap = $('plan2d-wrap');
  const catalogEl = $('furniture-catalog');
  const nameInput = $('furn-name');
  const wInput = $('furn-width');
  const dInput = $('furn-depth');
  const hInput = $('furn-height');
  const priceInput = $('furn-price');
  const placeBtn = $('place-mode-btn');
  const placedListEl = $('placed-list');
  const placedCountEl = $('placed-count');
  const clearAllBtn = $('clear-all-btn');
  const selTitle = $('sel-furn-title');
  const selActions = $('selection-actions');
  const selW = $('sel-w');
  const selD = $('sel-d');
  const selH = $('sel-h');
  const selPrice = $('sel-price');
  const stdSizeControls = $('std-size-controls');
  const lDeskControls = $('l-desk-controls');
  const selLTop = $('sel-l-top');
  const selLSide = $('sel-l-side');
  const archControls = $('arch-controls');
  const selArchW = $('sel-arch-w');
  const snapToggle = $('snap-toggle');
  const banner = $('placement-banner');
  const bannerText = $('placement-banner-text');
  const warningBar = $('warning-bar');
  const warningText = $('warning-text');
  const saveBadge = $('save-badge');
  const boilerDirBtn = $('boiler-dir-btn');
  const undoBtn = $('btn-undo');
  const redoBtn = $('btn-redo');
  const exportPlanBtn = $('export-plan-btn');
  const toggleBudgetBtn = $('toggle-budget-btn');
  const budgetPanel = $('budget-panel');
  const budgetTotalEl = $('budget-total');
  const budgetFurnSubEl = $('budget-furn-sub');
  const budgetExtraSubEl = $('budget-extra-sub');
  const budgetFurnSum2El = $('budget-furn-sum2');
  const budgetFurnListEl = $('budget-furn-list');
  const budgetExtraListEl = $('budget-extra-list');
  const budgetSecFurn = $('budget-sec-furn');
  const budgetSecExtra = $('budget-sec-extra');
  const addExtraCostBtn = $('add-extra-cost-btn');
  const savePlanBtn = $('save-plan-btn');
  const savedPlansListEl = $('saved-plans-list');
  const savedPlansCountEl = $('saved-plans-count');

  let items = loadItems();
  let boilerIdx = loadBoilerIdx();
  let savedPlans = loadSavedPlans();
  let extraCosts = loadExtraCosts();
  let activePlanId = null;
  let historyStack = [];
  let historyIdx = -1;
  const MAX_HISTORY = 60;
  let selectedId = null;
  let activeType = 'bed';
  let placeMode = true;
  let dragState = null;
  let validation = { map: new Map(), collidedDoors: new Set() };

  const defs = svgEl('defs');
  const gridPattern = svgEl('pattern', { id: 'grid50', width: 50, height: 50, patternUnits: 'userSpaceOnUse' });
  gridPattern.append(svgEl('path', { d: 'M 50 0 L 0 0 0 50', fill: 'none', stroke: '#cbd6d8', 'stroke-width': 0.8 }));
  const subGridPattern = svgEl('pattern', { id: 'grid10', width: 10, height: 10, patternUnits: 'userSpaceOnUse' });
  subGridPattern.append(svgEl('path', { d: 'M 10 0 L 0 0 0 10', fill: 'none', stroke: '#e2e9eb', 'stroke-width': 0.5 }));
  defs.append(subGridPattern, gridPattern);
  svg.append(defs);

  const staticLayer = svgEl('g', { id: 'layer-static' });
  const boilerLayer = svgEl('g', { id: 'layer-boiler', 'pointer-events': 'none' });
  const doorSwingLayer = svgEl('g', { id: 'layer-doors', 'pointer-events': 'none' });
  const furnitureLayer = svgEl('g', { id: 'layer-furniture' });
  const previewLayer = svgEl('g', { id: 'layer-preview', 'pointer-events': 'none' });
  svg.append(staticLayer, boilerLayer, doorSwingLayer, furnitureLayer, previewLayer);

  buildStaticPlan(staticLayer);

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

  function loadBoilerIdx() {
    try {
      const raw = Number(localStorage.getItem(BOILER_STORAGE_KEY));
      if (Number.isInteger(raw) && raw >= 0 && raw < BOILER_PRESETS.length) return raw;
    } catch { /* ignore */ }
    return 0;
  }

  function loadExtraCosts() {
    try {
      const raw = localStorage.getItem(EXTRA_COSTS_KEY);
      if (!raw) return DEFAULT_EXTRA_COSTS.map(c => ({ ...c }));
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_EXTRA_COSTS.map(c => ({ ...c }));
    } catch {
      return DEFAULT_EXTRA_COSTS.map(c => ({ ...c }));
    }
  }

  function saveExtraCosts() {
    try {
      localStorage.setItem(EXTRA_COSTS_KEY, JSON.stringify(extraCosts));
    } catch { /* ignore */ }
  }

  function fmtMan(val) {
    const n = Math.round((Number(val) || 0) * 10) / 10;
    return `${n.toLocaleString('ko-KR')}만 원`;
  }

  function renderBudget() {
    if (!budgetTotalEl) return;
    const furnSum = items.reduce((acc, it) => acc + (Number(it.price) || 0), 0);
    const extraSum = extraCosts.reduce((acc, c) => acc + (c.enabled ? (Number(c.amount) || 0) : 0), 0);
    const total = furnSum + extraSum;

    budgetTotalEl.textContent = fmtMan(total);
    budgetFurnSubEl.textContent = `${(Math.round(furnSum * 10) / 10).toLocaleString('ko-KR')}만`;
    budgetExtraSubEl.textContent = `${(Math.round(extraSum * 10) / 10).toLocaleString('ko-KR')}만`;
    if (budgetFurnSum2El) budgetFurnSum2El.textContent = fmtMan(furnSum);

    // 가구 견적 리스트
    if (budgetFurnListEl) {
      if (!items.length) {
        budgetFurnListEl.innerHTML = '<p class="empty-hint">도면에 가구를 놓으면 금액이 여기에 합산돼요.</p>';
      } else {
        budgetFurnListEl.innerHTML = '';
        for (const item of items) {
          const row = document.createElement('div');
          row.className = 'budget-row';
          row.innerHTML = `
            <div class="budget-row-left">
              <span class="budget-name" title="${item.name}">${item.name}</span>
            </div>
            <div class="budget-input-wrap">
              <input type="number" min="0" max="99999" step="0.5" value="${Number(item.price) || 0}" aria-label="${item.name} 금액(만원)">
              <span class="budget-unit">만</span>
            </div>
          `;
          const inp = row.querySelector('input');
          inp.addEventListener('change', () => {
            item.price = Math.max(0, Number(inp.value) || 0);
            if (selectedId === item.id && selPrice) selPrice.value = item.price;
            saveItems();
            renderPlacedList();
            renderBudget();
          });
          budgetFurnListEl.append(row);
        }
      }
    }

    // 이사·등기·도배 등 부대비용 리스트
    if (budgetExtraListEl) {
      budgetExtraListEl.innerHTML = '';
      for (const cost of extraCosts) {
        const row = document.createElement('div');
        row.className = `budget-row${cost.enabled ? '' : ' disabled'}`;
        row.innerHTML = `
          <div class="budget-row-left">
            <input type="checkbox" ${cost.enabled ? 'checked' : ''} aria-label="${cost.name} 포함">
            <div style="min-width:0">
              <span class="budget-name" title="${cost.name}">${cost.name}</span>
              ${cost.range ? `<span class="budget-range">${cost.range}</span>` : ''}
            </div>
          </div>
          <div class="budget-input-wrap">
            <input type="number" min="0" max="99999" step="0.5" value="${Number(cost.amount) || 0}" aria-label="${cost.name} 금액(만원)">
            <span class="budget-unit">만</span>
            ${cost.custom ? '<button type="button" class="budget-del" title="항목 삭제">✕</button>' : ''}
          </div>
        `;
        const chk = row.querySelector('input[type=checkbox]');
        const inp = row.querySelector('input[type=number]');
        const del = row.querySelector('.budget-del');
        chk.addEventListener('change', () => {
          cost.enabled = chk.checked;
          saveExtraCosts();
          renderBudget();
        });
        inp.addEventListener('change', () => {
          cost.amount = Math.max(0, Number(inp.value) || 0);
          saveExtraCosts();
          renderBudget();
        });
        del?.addEventListener('click', () => {
          extraCosts = extraCosts.filter(c => c.id !== cost.id);
          saveExtraCosts();
          renderBudget();
        });
        budgetExtraListEl.append(row);
      }
    }
  }

  function loadSavedPlans() {
    try {
      const raw = localStorage.getItem(SAVED_PLANS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistSavedPlans() {
    try {
      localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify(savedPlans));
    } catch { /* ignore */ }
  }

  function renderSavedPlans() {
    if (!savedPlansListEl || !savedPlansCountEl) return;
    savedPlansCountEl.textContent = String(savedPlans.length);
    if (!savedPlans.length) {
      savedPlansListEl.innerHTML = '<p class="empty-hint">배치를 여러 개 저장해 비교해 보세요.</p>';
      return;
    }
    savedPlansListEl.innerHTML = '';
    for (const sp of savedPlans) {
      const row = document.createElement('div');
      row.className = `placed-row${sp.id === activePlanId ? ' active' : ''}`;
      row.innerHTML = `
        <button type="button" class="placed-select" title="클릭해서 이 배치안 불러오기">
          <span class="placed-name">${sp.name}</span>
          <span class="placed-dim">${sp.items.length}개 · ${sp.savedAt}</span>
        </button>
        <button type="button" class="placed-del" title="배치안 삭제" aria-label="${sp.name} 삭제">✕</button>
      `;
      row.querySelector('.placed-select').addEventListener('click', () => {
        items = JSON.parse(JSON.stringify(sp.items || []));
        boilerIdx = Number.isInteger(sp.boilerIdx) ? sp.boilerIdx : 0;
        if (Array.isArray(sp.extraCosts) && sp.extraCosts.length) {
          extraCosts = JSON.parse(JSON.stringify(sp.extraCosts));
          saveExtraCosts();
        }
        activePlanId = sp.id;
        selectedId = null;
        setPlaceMode(false);
        saveItems();
        pushHistory();
        refreshValidationAndRender();
        renderSavedPlans();
        onChange?.(items);
        onBoilerChange?.(getBoilerPreset());
        saveBadge.textContent = `'${sp.name}' 불러옴`;
      });
      row.querySelector('.placed-del').addEventListener('click', () => {
        if (!confirm(`'${sp.name}' 배치안을 삭제할까요?`)) return;
        savedPlans = savedPlans.filter(p => p.id !== sp.id);
        if (activePlanId === sp.id) activePlanId = null;
        persistSavedPlans();
        renderSavedPlans();
      });
      savedPlansListEl.append(row);
    }
  }

  function exportCleanPlanPNG() {
    // 임시 선택/미리보기 제거한 깔끔한 사본 SVG 생성
    const prevSel = selectedId;
    const prevPreview = previewLayer.innerHTML;
    selectedId = null;
    previewLayer.innerHTML = '';
    renderFurniture();

    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', SVG_NS);
    clone.setAttribute('width', '1980');
    clone.setAttribute('height', '1380');
    clone.setAttribute('style', "font-family:'Malgun Gothic','Segoe UI',sans-serif;background:#ffffff;");
    // 맨 뒤에 깨끗한 흰 배경 사각형 삽입
    const bg = svgEl('rect', { x: -75, y: -75, width: 990, height: 690, fill: '#ffffff' });
    clone.insertBefore(bg, clone.firstChild);

    const svgStr = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1980;
      canvas.height = 1380;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      const now = new Date();
      const pad2 = n => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}_${pad2(now.getHours())}${pad2(now.getMinutes())}`;
      const a = document.createElement('a');
      a.download = `우리집_인테리어_도면_${stamp}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
      saveBadge.textContent = '도면 이미지 저장됨';
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      alert('도면 이미지 저장 중 오류가 발생했습니다.');
    };
    img.src = url;

    // 원래 선택 상태 복구
    selectedId = prevSel;
    previewLayer.innerHTML = prevPreview;
    renderFurniture();
  }

  function getBoilerPreset() {
    return BOILER_PRESETS[boilerIdx] || BOILER_PRESETS[0];
  }

  function saveItems() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      localStorage.setItem(BOILER_STORAGE_KEY, String(boilerIdx));
      saveBadge.textContent = '자동 저장됨';
    } catch {
      saveBadge.textContent = '저장 공간 부족';
    }
  }

  function renderBoiler2D() {
    boilerLayer.innerHTML = '';
    const b = getBoilerPreset();
    const g = svgEl('g');
    g.append(svgEl('rect', {
      x: b.x, y: b.z, width: b.w, height: b.d, rx: 4,
      fill: '#e3eaec', stroke: '#6c878e', 'stroke-width': 1.6
    }));
    const t = svgEl('text', {
      x: b.x + b.w / 2, y: b.z + b.d / 2 + 4,
      'text-anchor': 'middle', 'font-size': 10.5, fill: '#425b63', 'font-weight': 700
    });
    t.textContent = '보일러';
    g.append(t);
    boilerLayer.append(g);
    if (boilerDirBtn) {
      boilerDirBtn.textContent = `보일러: ${b.label}`;
    }
  }

  function refreshValidationAndRender() {
    const b = getBoilerPreset();
    validation = validateAll(items, b);
    renderBoiler2D();
    renderDoorSwings();
    renderFurniture();
    renderPlacedList();
    updateSelectionBar();
    updateWarningBar();
    renderBudget();
  }

  function updateHistoryButtons() {
    if (undoBtn) undoBtn.disabled = historyIdx <= 0;
    if (redoBtn) redoBtn.disabled = historyIdx < 0 || historyIdx >= historyStack.length - 1;
  }

  function pushHistory() {
    const snapStr = JSON.stringify({ items, boilerIdx });
    if (historyIdx >= 0 && historyStack[historyIdx] === snapStr) {
      updateHistoryButtons();
      return;
    }
    historyStack = historyStack.slice(0, historyIdx + 1);
    historyStack.push(snapStr);
    if (historyStack.length > MAX_HISTORY) historyStack.shift();
    historyIdx = historyStack.length - 1;
    updateHistoryButtons();
  }

  function applyHistoryAt(idx) {
    if (idx < 0 || idx >= historyStack.length) return;
    historyIdx = idx;
    const parsed = JSON.parse(historyStack[historyIdx]);
    items = Array.isArray(parsed.items) ? parsed.items : [];
    boilerIdx = Number.isInteger(parsed.boilerIdx) ? parsed.boilerIdx : 0;
    if (selectedId && !items.some(i => i.id === selectedId)) selectedId = null;
    setPlaceMode(false);
    saveItems();
    refreshValidationAndRender();
    onChange?.(items);
    onBoilerChange?.(getBoilerPreset());
    updateHistoryButtons();
  }

  function undo() {
    if (historyIdx <= 0) return;
    applyHistoryAt(historyIdx - 1);
    saveBadge.textContent = '되돌림';
  }

  function redo() {
    if (historyIdx >= historyStack.length - 1) return;
    applyHistoryAt(historyIdx + 1);
    saveBadge.textContent = '다시 실행됨';
  }

  function notify() {
    saveItems();
    pushHistory();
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
    if (hInput) hInput.value = Math.round(preset.h * 100);
    catalogEl.querySelectorAll('.catalog-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.type === type);
    });
    if (enablePlaceMode) setPlaceMode(true);
  }

  function getCurrentSpec() {
    const preset = getPreset(activeType);
    const w = clamp(Math.round(Number(wInput.value) || preset.w), 10, 500);
    const d = clamp(Math.round(Number(dInput.value) || preset.d), 10, 500);
    const hCm = clamp(Math.round(Number(hInput?.value) || Math.round(preset.h * 100)), 10, 235);
    const price = Math.max(0, Number(priceInput?.value) || 0);
    const name = (nameInput.value || '').trim() || preset.name;
    return {
      type: preset.type,
      name,
      w,
      d,
      h: hCm / 100,
      price,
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
      bannerText.textContent = `[${spec.name} ${spec.w}×${spec.d}×${Math.round(spec.h * 100)}cm] 도면의 원하는 자리를 클릭해서 놓아주세요`;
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
      price: Number(spec.price) || 0,
      color: spec.color,
      stroke: spec.stroke,
      x: clamp(snap(x), -10, 810),
      z: clamp(snap(z), -10, 510),
      rotation: 0
    };
    if (item.type === 'arch_wall') {
      item.archPos = 'center';
      item.archWidth = 90;
      fitArchWallToBounds(item);
    } else if (item.type === 'l_desk') {
      item.topDepth = 60;
      item.sideWidth = 50;
    }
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
    if (item.type === 'arch_wall') fitArchWallToBounds(item);
    notify();
  }

  function flipSelectedX() {
    const item = getSelected();
    if (!item) return;
    if (item.type === 'arch_wall') {
      item.archPos = item.archPos === 'left' ? 'right' : (item.archPos === 'right' ? 'left' : 'center');
    } else {
      item.flipX = !item.flipX;
    }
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
    const compassDirs = [
      { label: '서 (큰 창문)', x: 480, y: -46, main: true },
      { label: '동', x: 400, y: 562, main: false },
      { label: '남', x: -48, y: 255, main: false },
      { label: '북', x: 855, y: 200, main: false }
    ];
    for (const c of compassDirs) {
      const g = svgEl('g', { 'pointer-events': 'none' });
      const bw = c.main ? 124 : 44, bh = 28;
      g.append(svgEl('rect', {
        x: c.x - bw / 2, y: c.y - bh / 2, width: bw, height: bh, rx: 14,
        fill: c.main ? '#1f4452' : '#ffffff',
        stroke: c.main ? '#1f4452' : '#a8bcc1',
        'stroke-width': 1.5
      }));
      const txt = svgEl('text', {
        x: c.x, y: c.y + 5, 'text-anchor': 'middle',
        fill: c.main ? '#ffffff' : '#263e47',
        'font-size': 13, 'font-weight': 700
      });
      txt.textContent = c.label;
      g.append(txt);
      layer.append(g);
    }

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

    for (const k of BUILTIN_KITCHEN) {
      const g = svgEl('g');
      g.append(svgEl('rect', {
        x: k.x, y: k.z, width: k.w, height: k.d, rx: 3,
        fill: '#d9e3e1', stroke: '#3f5f5a', 'stroke-width': 2
      }));
      if (k.kind === 'sink') {
        g.append(svgEl('rect', { x: 750, y: 237, width: 40, height: 49, rx: 5, fill: '#b7cac9', stroke: '#567473', 'stroke-width': 1.4 }));
      } else if (k.kind === 'stove') {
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

    for (const [x, z, w, d] of plan.outerWalls) {
      layer.append(svgEl('rect', { x, y: z, width: w, height: d, fill: '#2c4249' }));
    }
    for (const [x, z, w, d] of plan.innerWalls) {
      layer.append(svgEl('rect', { x, y: z, width: w, height: d, fill: '#476168' }));
    }
    for (const [x, z, w, d] of plan.windows) {
      layer.append(svgEl('rect', { x, y: z, width: w, height: d, fill: '#9fd0df', stroke: '#4a7a88', 'stroke-width': 1.5 }));
    }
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

      const dPath = `M ${door.cx} ${door.cz} L ${x1} ${y1} A ${door.r} ${door.r} 0 0 1 ${x2} ${y2} Z`;
      doorSwingLayer.append(svgEl('path', {
        d: dPath,
        fill: hit ? '#e04f4f' : '#4a8f7b',
        'fill-opacity': hit ? 0.22 : 0.08,
        stroke: hit ? '#d13b3b' : '#589483',
        'stroke-width': hit ? 2 : 1.2,
        'stroke-dasharray': '5 4'
      }));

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

      if (item.type === 'arch_wall') {
        // 아치형 가벽: 양쪽 막힌 벽체 + 가운데 뚫린 아치 개구부 표현
        const { left, right, aw } = getArchDoorRange(item);
        const wallColor = hasWarn ? '#d94c4c' : (isSel ? '#206657' : '#4a646b');
        const lw = Math.max(0, left - (-item.w / 2));
        const rw = Math.max(0, item.w / 2 - right);
        if (lw > 0) g.append(svgEl('rect', { x: -item.w / 2, y: -item.d / 2, width: lw, height: item.d, fill: wallColor, rx: 1.5 }));
        if (rw > 0) g.append(svgEl('rect', { x: right, y: -item.d / 2, width: rw, height: item.d, fill: wallColor, rx: 1.5 }));
        // 아치 문 개구부(하얀 점선 통로)
        g.append(svgEl('rect', {
          x: left, y: -item.d / 2, width: aw, height: item.d,
          fill: '#ffffff', 'fill-opacity': 0.85, stroke: isSel ? '#1d6f5f' : '#7b9999', 'stroke-width': 1.5, 'stroke-dasharray': '4 3'
        }));
        // 선택 시 감싸는 테두리
        if (isSel) {
          g.append(svgEl('rect', {
            x: -item.w / 2 - 4, y: -item.d / 2 - 4, width: item.w + 8, height: item.d + 8, rx: 4,
            fill: 'none', stroke: '#24826f', 'stroke-width': 1.8, 'stroke-dasharray': '5 4'
          }));
        }
        const textRot = item.rotation === 180 ? 180 : (item.rotation === 270 ? 90 : (item.rotation === 90 ? -90 : 0));
        const lbl = svgEl('text', {
          x: (left + right) / 2, y: -item.d / 2 - 7,
          'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700,
          fill: hasWarn ? '#9e1f1f' : '#2a4d46',
          transform: `rotate(${textRot} ${(left + right) / 2} ${-item.d / 2 - 7})`,
          'pointer-events': 'none'
        });
        lbl.textContent = `아치문 ${aw}cm`;
        g.append(lbl);
      } else if (item.type === 'l_desk') {
        // ㄱ자 책상 6각형 폴리곤 렌더링 (좌우반전 지원)
        const { w, d, topDepth, sideWidth } = getLDeskDims(item);
        const flip = !!item.flipX;
        const pts = (flip ? [
          `${-w / 2},${-d / 2}`,
          `${w / 2},${-d / 2}`,
          `${w / 2},${-d / 2 + topDepth}`,
          `${-w / 2 + sideWidth},${-d / 2 + topDepth}`,
          `${-w / 2 + sideWidth},${d / 2}`,
          `${-w / 2},${d / 2}`
        ] : [
          `${-w / 2},${-d / 2}`,
          `${w / 2},${-d / 2}`,
          `${w / 2},${d / 2}`,
          `${w / 2 - sideWidth},${d / 2}`,
          `${w / 2 - sideWidth},${-d / 2 + topDepth}`,
          `${-w / 2},${-d / 2 + topDepth}`
        ]).join(' ');
        g.append(svgEl('polygon', {
          points: pts,
          fill: hasWarn ? '#ffe5e5' : (item.color || '#ffffff'),
          stroke: hasWarn ? '#d13434' : (isSel ? '#1d6f5f' : (item.stroke || '#607578')),
          'stroke-width': (isSel || hasWarn) ? 3.2 : 1.8,
          'stroke-linejoin': 'round'
        }));
        const textRot = item.rotation === 180 ? 180 : (item.rotation === 270 ? 90 : (item.rotation === 90 ? -90 : 0));
        const lblX = flip ? sideWidth / 4 : -sideWidth / 4;
        const lbl = svgEl('g', { transform: `translate(${lblX} ${-d / 2 + topDepth / 2}) rotate(${textRot})`, 'pointer-events': 'none' });
        const t1 = svgEl('text', { x: 0, y: -2, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: hasWarn ? '#9e1f1f' : '#22353d' });
        t1.textContent = (hasWarn ? '⚠ ' : '') + item.name;
        const t2 = svgEl('text', { x: 0, y: 11, 'text-anchor': 'middle', 'font-size': 9.5, fill: hasWarn ? '#b83232' : '#4f656e' });
        t2.textContent = `${w}×${d} (깊이${topDepth}/${sideWidth})`;
        lbl.append(t1, t2);
        g.append(lbl);
      } else {
        g.append(svgEl('rect', {
          x: -item.w / 2, y: -item.d / 2, width: item.w, height: item.d, rx: 5,
          fill: hasWarn ? '#ffe5e5' : (item.color || '#ffffff'),
          stroke: hasWarn ? '#d13434' : (isSel ? '#1d6f5f' : (item.stroke || '#607578')),
          'stroke-width': (isSel || hasWarn) ? 3.2 : 1.8
        }));
      }

      // 가구 종류별 2D 심볼 디테일
      if (item.type === 'arch_wall' || item.type === 'l_desk') {
        // 위에서 전용 렌더링 완료
      } else if (item.type === 'bed') {
        g.append(svgEl('rect', { x: -item.w / 2 + 4, y: -item.d / 2 + 4, width: item.w - 8, height: Math.min(26, item.d * 0.18), rx: 4, fill: '#fffdf9', stroke: '#b5a287', 'stroke-width': 1.2 }));
        g.append(svgEl('line', { x1: -item.w / 2, y1: -item.d / 2 + Math.min(48, item.d * 0.3), x2: item.w / 2, y2: -item.d / 2 + Math.min(48, item.d * 0.3), stroke: '#b5a287', 'stroke-width': 1.2, 'stroke-dasharray': '5 3' }));
      } else if (item.type === 'sofa') {
        g.append(svgEl('rect', { x: -item.w / 2 + 3, y: -item.d / 2 + 3, width: item.w - 6, height: Math.min(18, item.d * 0.25), rx: 3, fill: '#9eb8ae', opacity: 0.7 }));
      } else if (item.type === 'chair' || item.type === 'office_chair1' || item.type === 'office_chair2') {
        g.append(svgEl('rect', { x: -item.w / 2 + 4, y: -item.d / 2 + 3, width: item.w - 8, height: Math.max(8, item.d * 0.2), rx: 3, fill: '#6c818a', opacity: 0.6 }));
        if (item.type !== 'chair') {
          g.append(svgEl('rect', { x: -item.w / 2 + 2, y: -item.d * 0.2, width: 6, height: item.d * 0.52, rx: 2, fill: '#7f939b', opacity: 0.55 }));
          g.append(svgEl('rect', { x: item.w / 2 - 8, y: -item.d * 0.2, width: 6, height: item.d * 0.52, rx: 2, fill: '#7f939b', opacity: 0.55 }));
        }
      } else if (item.type === 'stool1') {
        g.append(svgEl('circle', { cx: 0, cy: 0, r: Math.min(item.w, item.d) * 0.36, fill: 'none', stroke: '#8b9ca3', 'stroke-width': 1.5 }));
      } else if (item.type === 'stool2') {
        g.append(svgEl('rect', { x: -item.w * 0.34, y: -item.d * 0.34, width: item.w * 0.68, height: item.d * 0.68, rx: 4, fill: 'none', stroke: '#8b9ca3', 'stroke-width': 1.4 }));
      } else if (item.type === 'desk_dual') {
        // 듀얼 모니터 2대 + 키보드 표시
        const mw = Math.min(34, item.w * 0.28);
        g.append(svgEl('line', { x1: -mw - 4, y1: -item.d / 2 + 12, x2: -4, y2: -item.d / 2 + 14, stroke: '#2c3e45', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
        g.append(svgEl('line', { x1: 4, y1: -item.d / 2 + 14, x2: mw + 4, y2: -item.d / 2 + 12, stroke: '#2c3e45', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
        g.append(svgEl('rect', { x: -16, y: item.d / 2 - 16, width: 32, height: 8, rx: 2, fill: '#d6dfe2', stroke: '#8da0a6', 'stroke-width': 1 }));
      } else if (item.type === 'hanger1') {
        // 행거 1: 가운데 옷걸이 봉
        g.append(svgEl('line', { x1: -item.w / 2 + 6, y1: 0, x2: item.w / 2 - 6, y2: 0, stroke: '#6c8087', 'stroke-width': 2.4, 'stroke-dasharray': '6 3' }));
      } else if (item.type === 'hanger2') {
        // 행거 2: 왼쪽 옷걸이 봉 + 오른쪽 선반 칸
        const splitX = item.w * 0.16;
        g.append(svgEl('line', { x1: -item.w / 2 + 6, y1: 0, x2: splitX - 4, y2: 0, stroke: '#6c8087', 'stroke-width': 2.4, 'stroke-dasharray': '6 3' }));
        g.append(svgEl('rect', { x: splitX, y: -item.d / 2 + 3, width: item.w / 2 - splitX - 3, height: item.d - 6, rx: 2, fill: '#eef3f4', stroke: '#8ea1a8', 'stroke-width': 1.2 }));
      } else if (item.type === 'vanity1' || item.type === 'vanity2') {
        // 거울 라인 표시
        g.append(svgEl('line', { x1: -item.w * 0.3, y1: -item.d / 2 + 6, x2: item.w * 0.3, y2: -item.d / 2 + 6, stroke: '#5fa4ba', 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
        if (item.type === 'vanity2') {
          g.append(svgEl('rect', { x: item.w * 0.22, y: -item.d / 2 + 4, width: item.w * 0.24, height: item.d - 8, rx: 2, fill: '#eef3f4', stroke: '#9ab0b5', 'stroke-width': 1 }));
        }
      } else if (item.type === 'fridge') {
        // 냉장고: 앞면 도어 라인 강조
        g.append(svgEl('line', { x1: -item.w / 2 + 5, y1: item.d / 2 - 5, x2: item.w / 2 - 5, y2: item.d / 2 - 5, stroke: '#454e52', 'stroke-width': 3 }));
      } else if (item.type === 'wash_tower') {
        // 세탁기 타워: 앞면 표시 + 원형 드럼 표시
        g.append(svgEl('circle', { cx: 0, cy: 0, r: Math.min(item.w, item.d) * 0.3, fill: 'none', stroke: '#6e868d', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }));
        g.append(svgEl('line', { x1: -item.w / 2 + 8, y1: item.d / 2 - 5, x2: item.w / 2 - 8, y2: item.d / 2 - 5, stroke: '#3c565e', 'stroke-width': 2.8 }));
      } else if (item.type === 'slim_cab' || item.type === 'cabinet1' || item.type === 'cabinet2' || item.type === 'wardrobe' || item.type === 'dresser' || item.type === 'bookshelf') {
        g.append(svgEl('line', { x1: -item.w / 2 + 6, y1: item.d / 2 - 4, x2: item.w / 2 - 6, y2: item.d / 2 - 4, stroke: item.stroke || '#5a6d72', 'stroke-width': 2.2 }));
      } else if (item.type === 'tvstand' || item.type === 'tv_set') {
        g.append(svgEl('line', { x1: -item.w * 0.38, y1: -3, x2: item.w * 0.38, y2: -3, stroke: '#223137', 'stroke-width': 4.5, 'stroke-linecap': 'round' }));
      } else if (item.type === 'wall_ac') {
        // 벽걸이 에어컨: 앞면 송풍구 라인 + 바람 표시
        g.append(svgEl('line', { x1: -item.w * 0.38, y1: item.d / 2 - 5, x2: item.w * 0.38, y2: item.d / 2 - 5, stroke: '#3c7a89', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
        for (const ox of [-item.w * 0.2, 0, item.w * 0.2]) {
          g.append(svgEl('line', { x1: ox, y1: item.d / 2 - 1, x2: ox, y2: item.d / 2 + 5, stroke: '#5ca4b8', 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
        }
      } else {
        g.append(svgEl('circle', { cx: 0, cy: item.d / 2 - 7, r: 3, fill: item.stroke || '#5a6d72', opacity: 0.65 }));
      }

      if (item.type !== 'arch_wall' && item.type !== 'l_desk') {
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
          'font-size': Math.min(14, Math.max(10, Math.min(item.w, item.d) * 0.22)),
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
      }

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
          <span class="placed-dim">${item.w}×${item.d}×${Math.round((item.h || getPreset(item.type).h) * 100)}cm${item.price ? ` · ${item.price}만` : ''}</span>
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
    const isArch = item.type === 'arch_wall';
    const isLDesk = item.type === 'l_desk';
    selTitle.textContent = isArch
      ? `선택됨: ${item.name} (벽 자동맞춤 ${item.w}cm)`
      : `선택됨: ${item.name} (${item.rotation}°)`;
    if (stdSizeControls) stdSizeControls.hidden = isArch;
    if (lDeskControls) lDeskControls.hidden = !isLDesk;
    if (archControls) archControls.hidden = !isArch;
    if (isArch) {
      const pos = item.archPos || 'center';
      archControls?.querySelectorAll('[data-arch-pos]').forEach(b => {
        b.classList.toggle('active', b.dataset.archPos === pos);
      });
      if (selArchW) selArchW.value = item.archWidth || 90;
    } else {
      selW.value = item.w;
      selD.value = item.d;
      if (selH) selH.value = Math.round((item.h || getPreset(item.type).h) * 100);
      if (isLDesk) {
        const ld = getLDeskDims(item);
        if (selLTop) selLTop.value = ld.topDepth;
        if (selLSide) selLSide.value = ld.sideWidth;
      }
    }
    if (selPrice) selPrice.value = Number(item.price) || 0;
    selActions.hidden = false;
  }

  svg.addEventListener('pointermove', e => {
    const pt = clientToSvg(e.clientX, e.clientY);
    if (dragState) {
      const item = items.find(i => i.id === dragState.id);
      if (!item) return;
      item.x = clamp(snap(pt.x + dragState.offsetX), -10, 810);
      item.z = clamp(snap(pt.z + dragState.offsetZ), -10, 510);
      if (item.type === 'arch_wall') fitArchWallToBounds(item);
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
  $('btn-flip-x')?.addEventListener('click', flipSelectedX);
  $('btn-duplicate').addEventListener('click', duplicateSelected);
  $('btn-delete').addEventListener('click', deleteSelected);
  $('go-3d-btn').addEventListener('click', () => onGo3D?.());

  boilerDirBtn?.addEventListener('click', () => {
    boilerIdx = (boilerIdx + 1) % BOILER_PRESETS.length;
    saveItems();
    pushHistory();
    refreshValidationAndRender();
    onBoilerChange?.(getBoilerPreset());
  });

  undoBtn?.addEventListener('click', undo);
  redoBtn?.addEventListener('click', redo);

  exportPlanBtn?.addEventListener('click', exportCleanPlanPNG);

  toggleBudgetBtn?.addEventListener('click', () => {
    if (!budgetPanel) return;
    budgetPanel.hidden = !budgetPanel.hidden;
    toggleBudgetBtn.setAttribute('aria-pressed', String(!budgetPanel.hidden));
  });

  document.querySelectorAll('.budget-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.btab;
      document.querySelectorAll('.budget-tab').forEach(b => {
        const on = b.dataset.btab === mode;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      if (budgetSecFurn) budgetSecFurn.hidden = mode === 'extra';
      if (budgetSecExtra) budgetSecExtra.hidden = mode === 'furn';
    });
  });

  addExtraCostBtn?.addEventListener('click', () => {
    const name = prompt('추가할 비용 항목 이름을 입력해 주세요:', '기타 비용');
    if (!name || !name.trim()) return;
    const rawAmt = prompt('예상 금액을 만 원 단위로 입력해 주세요 (예: 20):', '10');
    const amount = Math.max(0, Number(rawAmt) || 0);
    extraCosts.push({
      id: `c-${Date.now()}`,
      name: name.trim(),
      range: '직접 추가',
      amount,
      enabled: true,
      custom: true
    });
    saveExtraCosts();
    renderBudget();
  });

  selPrice?.addEventListener('change', () => {
    const item = getSelected();
    if (!item) return;
    item.price = Math.max(0, Number(selPrice.value) || 0);
    notify();
  });

  savePlanBtn?.addEventListener('click', () => {
    const defaultName = `배치안 ${savedPlans.length + 1}`;
    const name = prompt('저장할 배치안 이름을 입력해 주세요:', defaultName);
    if (name === null) return;
    const trimmed = name.trim() || defaultName;
    const now = new Date();
    const pad2 = n => String(n).padStart(2, '0');
    const savedAt = `${pad2(now.getMonth() + 1)}/${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    const entry = {
      id: `plan-${Date.now()}`,
      name: trimmed,
      savedAt,
      boilerIdx,
      items: JSON.parse(JSON.stringify(items)),
      extraCosts: JSON.parse(JSON.stringify(extraCosts))
    };
    savedPlans.unshift(entry);
    activePlanId = entry.id;
    persistSavedPlans();
    renderSavedPlans();
    saveBadge.textContent = `'${trimmed}' 저장됨`;
  });

  selW.addEventListener('change', () => {
    const item = getSelected();
    if (!item) return;
    item.w = clamp(Math.round(Number(selW.value) || item.w), 10, 500);
    notify();
  });
  selD.addEventListener('change', () => {
    const item = getSelected();
    if (!item) return;
    item.d = clamp(Math.round(Number(selD.value) || item.d), 10, 500);
    notify();
  });
  selH?.addEventListener('change', () => {
    const item = getSelected();
    if (!item) return;
    const defCm = Math.round(getPreset(item.type).h * 100);
    const hCm = clamp(Math.round(Number(selH.value) || defCm), 10, 235);
    item.h = hCm / 100;
    notify();
  });

  archControls?.querySelectorAll('[data-arch-pos]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = getSelected();
      if (!item || item.type !== 'arch_wall') return;
      item.archPos = btn.dataset.archPos;
      notify();
    });
  });

  selArchW?.addEventListener('change', () => {
    const item = getSelected();
    if (!item || item.type !== 'arch_wall') return;
    item.archWidth = clamp(Math.round(Number(selArchW.value) || 90), 50, Math.max(50, item.w - 20));
    notify();
  });

  selLTop?.addEventListener('change', () => {
    const item = getSelected();
    if (!item || item.type !== 'l_desk') return;
    item.topDepth = clamp(Math.round(Number(selLTop.value) || 60), 30, Math.max(30, item.d - 20));
    notify();
  });

  selLSide?.addEventListener('change', () => {
    const item = getSelected();
    if (!item || item.type !== 'l_desk') return;
    item.sideWidth = clamp(Math.round(Number(selLSide.value) || 50), 30, Math.max(30, item.w - 20));
    notify();
  });

  for (const inp of [nameInput, wInput, dInput, hInput].filter(Boolean)) {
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
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
      e.preventDefault();
      redo();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      rotateSelected(90);
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      flipSelectedX();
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

  function parseMaybeJson(val) {
    if (typeof val === 'string') {
      try { return JSON.parse(val); } catch { return val; }
    }
    return val;
  }

  function applyImportedData(rawText) {
    let data;
    try {
      data = JSON.parse(String(rawText || '').trim());
    } catch {
      alert('올바른 저장 데이터 형식이 아니에요. 복사한 글자나 파일을 다시 확인해 주세요.');
      return;
    }
    if (!data || typeof data !== 'object') {
      alert('불러올 수 있는 데이터가 없습니다.');
      return;
    }

    const furnRaw = parseMaybeJson(data.furniture ?? data[STORAGE_KEY]);
    const plansRaw = parseMaybeJson(data.savedPlans ?? data[SAVED_PLANS_KEY]);
    const extraRaw = parseMaybeJson(data.extraCosts ?? data[EXTRA_COSTS_KEY]);
    const boilerRaw = data.boilerIdx ?? data.boilerDir ?? data[BOILER_STORAGE_KEY];

    let changed = false;
    if (Array.isArray(furnRaw)) {
      items = furnRaw;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* ignore */ }
      changed = true;
    }
    if (Array.isArray(plansRaw)) {
      savedPlans = plansRaw;
      persistSavedPlans();
      changed = true;
    }
    if (Array.isArray(extraRaw) && extraRaw.length) {
      extraCosts = extraRaw;
      saveExtraCosts();
      changed = true;
    }
    if (boilerRaw !== undefined && boilerRaw !== null) {
      const idx = Number(boilerRaw);
      if (Number.isInteger(idx) && idx >= 0 && idx < BOILER_PRESETS.length) {
        boilerIdx = idx;
        try { localStorage.setItem(BOILER_STORAGE_KEY, String(boilerIdx)); } catch { /* ignore */ }
        changed = true;
      }
    }

    if (!changed) {
      alert('가져올 가구 배치나 금액 내역을 찾지 못했어요.');
      return;
    }

    selectedId = null;
    pushHistory();
    refreshValidationAndRender();
    renderSavedPlans();
    renderBudget();
    onChange?.(items);
    onBoilerChange?.(getBoilerPreset());
    alert('저장 데이터를 성공적으로 불러왔습니다!');
  }

  $('export-data-btn')?.addEventListener('click', () => {
    const payload = JSON.stringify({
      furniture: items,
      boilerIdx,
      savedPlans,
      extraCosts
    }, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `우리집3D_저장데이터_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    navigator.clipboard?.writeText(payload).catch(() => {});
  });

  $('import-file-btn')?.addEventListener('click', () => {
    $('import-file-input')?.click();
  });

  $('import-file-input')?.addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => applyImportedData(reader.result);
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  });

  $('import-text-btn')?.addEventListener('click', () => {
    const pasted = prompt('예전 사이트에서 복사한 저장 데이터 글자를 붙여넣어(Ctrl+V) 주세요.');
    if (pasted && pasted.trim()) applyImportedData(pasted);
  });

  selectCatalogType('bed', true);
  pushHistory();
  refreshValidationAndRender();
  renderSavedPlans();
  onChange?.(items);
  onBoilerChange?.(getBoilerPreset());

  return {
    getItems: () => items,
    getBoilerPreset
  };
}
