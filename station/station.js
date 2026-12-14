/* 詰め所 3D — 介護まるごとAI デモの入口
 * デモ本体（../index.html）の中の iframe として動き、置いてあるものを押すと通常画面へ切り替わる（js/view3d.js）。
 * ホワイトボードやモニターの中身も、親ページの KD（デモの共通データ）から読む。
 * 置物と画面の対応は PLACE、部屋の並びは「部屋」以降。画面を増やしたら PLACE に足す。
 */
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const AREA = {
  facility: { n: '① 施設（現場・ケア）', c: '#1f7a57' },
  pr: { n: '② 広報（家族・地域・採用）', c: '#c9622f' },
  office: { n: '③ バックオフィス（管理）', c: '#2a6db2' },
  mgmt: { n: '④ 経営（法人本部）', c: '#6b4fa0' },
};
/* 画面id → [置物の名前, 部屋での姿, 名札・背表紙の短い名前] */
const PLACE = {
  'facility/record': ['記録用パソコン', '介護記録'],
  'facility/handover': ['ホワイトボード', '申し送り'],
  'facility/patrol': ['懐中電灯と巡視表', '夜間巡視'],
  'facility/health': ['体重計', '体重・褥瘡'],
  'facility/careplan': ['机のファイル', 'ケアプラン'],
  'facility/incident': ['ヒヤリハット報告箱', 'ヒヤリハット'],
  'facility/meds': ['薬の棚', '服薬・受診'],
  'facility/schedule': ['壁のカレンダー', '入浴・行事'],
  'facility/qa': ['新人用タブレット', '新人Q&A'],
  'pr/family-report': ['ご家族への写真立て', '家族への便り'],
  'pr/visit': ['面会受付の名簿', '面会予約'],
  'pr/posts': ['施設だより', '施設だより'],
  'pr/admission': ['机のファイル', '入所申込'],
  'pr/consult-chat': ['電話', '入所相談'],
  'pr/recruit': ['廊下のポスター', '職員募集'],
  'pr/community': ['お花', '地域交流'],
  'office/shift': ['壁の勤務表', 'シフト'],
  'office/attendance': ['タイムレコーダー', '勤怠'],
  'office/occupancy': ['居室ボード', '居室・空床'],
  'office/inventory': ['おむつの段ボール', '在庫・発注'],
  'office/training': ['机のファイル', '研修記録'],
  'office/inspection': ['机のファイル', '運営指導'],
  'office/print': ['コピー機', 'コピー機'],
  'office/bcp': ['防災ヘルメット', 'BCP・防災'],
  'office/cash': ['手提げ金庫', '預り金'],
  'office/maintenance': ['工具箱', '修繕・点検'],
  'mgmt/dashboard': ['施設長のモニター', '法人の数字'],
  'mgmt/pl': ['棚のファイル', '収支比較'],
  'mgmt/alerts': ['棚のファイル', '異常値'],
  'mgmt/kasan': ['棚のファイル', '加算取得'],
  'mgmt/report': ['棚のファイル', '月次報告'],
  'mgmt/expense': ['棚のファイル', '経費精算'],
  'mgmt/import': ['棚のファイル', 'データ取込'],
  'mgmt/receivable': ['棚のファイル', '未収金'],
  'mgmt/budget': ['棚のファイル', '予算実績'],
  'mgmt/subsidy': ['棚のファイル', '補助金'],
  'hq/contracts': ['棚のファイル', '契約期限'],
  'hq/assets': ['棚のファイル', '設備車両'],
  'hq/rules': ['棚のファイル', '規程指針'],
  'hq/audit': ['棚のファイル', '監査対応'],
  'hq/ringi': ['棚のファイル', '稟議'],
  'hq/portal': ['回覧板', '社内ポータル'],
  'hq/staff': ['棚のファイル', '職員台帳'],
  'hq/staffing': ['棚のファイル', '配置基準'],
  'hq/hiring': ['棚のファイル', '採用管理'],
  'hq/shogu': ['棚のファイル', '処遇改善'],
  'hq/evaluation': ['棚のファイル', '人事評価'],
};

/* ============ デモ本体（親ページ）とのつなぎ ============ */
const host = window.parent;
const KD = host.KD;
const pageOf = (id) => KD.pages.find((p) => p.id === id);
const areaOf = (id) => AREA[(pageOf(id) || {}).area || (id.startsWith('hq/') ? 'mgmt' : id.split('/')[0])];
const titleOf = (id) => { const p = pageOf(id); return p ? p.title : PLACE[id][1]; };
let active = true;
/* 勤務表は画面を一度組み立てたときにデータができるので、なければ用意する */
function needShift() { if (!KD.db.list('office_shift').some((x) => x.facilityId === KD.facilityId())) pageOf('office/shift').render(host.document.createElement('div'), {}); }
function syncFac() { const sel = $('fac'); sel.innerHTML = KD.db.list('facilities').map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join(''); sel.value = KD.facilityId(); needShift(); }
syncFac();
KD.pages.forEach((p) => { if (p.id !== 'home' && !PLACE[p.id]) console.warn('詰め所に置き場所がない画面:', p.id); });
KD.listen('data', () => { dirty = true; });
$('fac').onchange = (e) => { KD.setFacility(e.target.value); host.document.getElementById('facSel').value = e.target.value; needShift(); redrawAll(); };
/* 親ページから：表示したとき／隠したとき */
window.stationShow = () => { active = true; syncFac(); clock.getDelta(); fit(); redrawAll(); };
window.stationHide = () => { active = false; setHover(null); $('list').classList.remove('on'); };

/* ============ 土台 ============ */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const CAM = new THREE.Vector3(13.7, 10.6, 14.3), TGT = new THREE.Vector3(0, 1.5, -0.2);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minAzimuthAngle = Math.PI / 4 - 0.5; controls.maxAzimuthAngle = Math.PI / 4 + 0.5;
controls.minPolarAngle = 0.72; controls.maxPolarAngle = 1.25;
controls.minZoom = 0.9; controls.maxZoom = 4;
controls.screenSpacePanning = true; controls.zoomToCursor = true;

const X0 = -5, X1 = 5, Z0 = -5, Z1 = 4.4, WH = 5.1;
let closeView = innerWidth < 760; // スマホは棚に寄った表示から始める
function shiftView(dx, dy) {
  const r = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), u = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const o = r.multiplyScalar(dx).add(u.multiplyScalar(dy));
  camera.position.add(o); controls.target.add(o);
}
function fit() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h, false);
  camera.position.copy(CAM); controls.target.copy(TGT); camera.lookAt(TGT); camera.zoom = 1; camera.updateMatrixWorld();
  const inv = camera.matrixWorld.clone().invert(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  [[X0 - .3, Z0 - .3], [X1 + .2, Z0 - .3], [X0 - .3, Z1 + .2], [X1 + .2, Z1 + .2]].forEach(([x, z], i) => [-0.55, i === 3 ? -0.55 : WH].forEach((y) => {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(inv);
    x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }));
  const pt = 56 / h, pb = 44 / h;
  const H = Math.max((y1 - y0) / 2 / (1 - pt - pb), (x1 - x0) / 2 * 1.02 / a) * (a > 1.2 ? .87 : 1);
  camera.left = -H * a; camera.right = H * a; camera.top = H; camera.bottom = -H;
  shiftView((x0 + x1) / 2, (y0 + y1) / 2 + (pt - pb) * H + (a > 1.2 ? .12 : 0));
  if (closeView) {
    camera.zoom = a < .9 ? 2.1 : 1.7; camera.updateMatrixWorld();
    const f = new THREE.Vector3(-3.6, 2.1, -3).applyMatrix4(camera.matrixWorldInverse);
    shiftView(f.x, f.y);
  }
  camera.updateProjectionMatrix(); controls.update();
}
addEventListener('resize', () => { if (innerWidth && innerHeight) fit(); });

const M = (color, r = 0.8, x = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, ...x });
function put(geo, mat, x, y, z, p = scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
const Bx = (w, h, d, mat, x, y, z, p) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
const Rb = (w, h, d, mat, x, y, z, p, r = 0.04) => put(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.002)), mat, x, y, z, p);
const Cy = (a, b, h, mat, x, y, z, p, s = 24) => put(new THREE.CylinderGeometry(a, b, h, s), mat, x, y, z, p);
const Sp = (r, mat, x, y, z, p) => put(new THREE.SphereGeometry(r, 28, 18), mat, x, y, z, p);
const grp = (x = 0, y = 0, z = 0, p = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const F = '"Yu Gothic UI","Yu Gothic","Hiragino Sans","Noto Sans JP",sans-serif';
const texes = [];
function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.redraw = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; try { draw(g, w, h); } catch (e) { console.error(e); } t.needsUpdate = true; };
  t.redraw(); texes.push(t); return t;
}
let dirty = false;
function redrawAll() { texes.forEach((t) => t.redraw()); dirty = false; alarm = !!KD && KD.residents().some((r) => r.watch); }
let alarm = false;
const rr = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const tx = (g, s, x, y, px, c = '#3b342b', wt = 700, al = 'left', max) => { g.font = `${wt} ${px}px ${F}`; g.fillStyle = c; g.textAlign = al; g.fillText(s, x, y, max); };
function wrap(g, s, x, y, w, lh, n) {
  let line = '', k = 0;
  for (const ch of s) {
    if (g.measureText(line + ch).width > w) { if (++k === n) { g.fillText(line.slice(0, -1) + '…', x, y); return; } g.fillText(line, x, y); y += lh; line = ''; }
    line += ch;
  }
  g.fillText(line, x, y);
}

/* ============ 触れるもの ============ */
const hits = [];
function reg(obj, id, dir, dist, stand, tag) {
  const e = { obj, id, dir: new THREE.Vector3(...dir), dist, stand, t: 0, pulse: 0, busy: false, base: obj.position.clone(), mats: new Set() };
  obj.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(obj);
  e.center = box.getCenter(new THREE.Vector3());
  obj.traverse((m) => {
    if (!m.isMesh) return; m.userData.hit = e;
    (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { if (x.emissive && !x.userData.glow) { x.emissive.set('#ff9d3c'); x.emissiveIntensity = 0; e.mats.add(x); } });
  });
  if (tag) {
    const b = document.createElement('button');
    b.textContent = PLACE[id][1]; b.style.setProperty('--c', areaOf(id).c);
    b.onmouseenter = (ev) => setHover(e, ev.clientX, ev.clientY); b.onmouseleave = () => setHover(null);
    b.onclick = () => activate(e);
    $('labels').appendChild(b); e.tag = b;
    e.anchor = !Array.isArray(tag) ? new THREE.Vector3(e.center.x, box.max.y + (tag === 'up' ? .28 : .04), e.center.z) : new THREE.Vector3(...tag);
  }
  hits.push(e); return e;
}

/* ============ 部屋 ============ */
const wood = '#d8ad74', woodD = '#b98a52';
const floorTex = ctex(1024, 1024, (g, w, h) => {
  const R = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) {
    const y = (j * h / 4 + (i * 37 % 4) * h / 11);
    g.fillStyle = `hsl(${33 + R() * 4},${42 + R() * 8}%,${73 + R() * 6}%)`;
    [y, y - h].forEach((yy) => { g.fillRect(i * w / 14, yy, w / 14 - 2, h / 4 - 2); });
  }
});
const XW = X1 - X0, ZW = Z1 - Z0, ZC = (Z0 + Z1) / 2;
Rb(XW + .7, .5, ZW + .7, M('#c9a06c'), 0, -.255, ZC, scene, .1);
{
  g0();
  function g0() {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(XW, ZW), M('#fff', .55, { map: floorTex })); f.rotation.x = -Math.PI / 2; f.position.set(0, .004, ZC); f.receiveShadow = true; scene.add(f);
    /* 廊下は床の色を変える */
    const c = new THREE.Mesh(new THREE.PlaneGeometry(XW, 1.5), M('#e6dcc8', .5)); c.rotation.x = -Math.PI / 2; c.position.set(0, .008, Z1 - .75); c.receiveShadow = true; scene.add(c);
  }
}
const wallM = M('#f6eedf', .95), wallL = M('#efe5d3', .95), trim = M(woodD, .6);
Bx(XW + .6, WH, .3, wallM, 0, WH / 2, Z0 - .15);
Bx(.3, WH, ZW + .3, wallL, X0 - .15, WH / 2, ZC);
Bx(XW, .16, .05, trim, 0, .08, Z0 + .025); Bx(.05, .16, ZW, trim, X0 + .025, .08, ZC);
Bx(XW + .62, .1, .34, trim, 0, WH + .05, Z0 - .15); Bx(.34, .1, ZW + .3, trim, X0 - .15, WH + .05, ZC);

/* 窓（左の壁、棚の上） */
const sky = (n) => ctex(512, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); (n ? ['#131d3c', '#3a4a78'] : ['#a9d8f2', '#eef8f6']).forEach((c, i) => gr.addColorStop(i, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (n) { g.fillStyle = '#fff7cf'; g.beginPath(); g.arc(390, 70, 24, 0, 7); g.fill(); for (let i = 0; i < 40; i++) g.fillRect(i * 97 % w, i * 53 % 150, 2, 2); }
  g.fillStyle = n ? '#18263a' : '#9dcb92'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 66, h + 12 - (i % 3) * 12, 56, 0, 7); g.fill(); }
});
const skyD = sky(false), skyN = sky(true), glass = new THREE.MeshBasicMaterial({ map: skyD });
const WZ = -1.9;
{
  const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.35), glass); p.rotation.y = Math.PI / 2; p.position.set(X0 + .02, 4.12, WZ); scene.add(p);
  [-1.8, 0, 1.8].forEach((d) => Bx(.08, 1.45, .08, trim, X0 + .05, 4.12, WZ + d)); [3.42, 4.82].forEach((y) => Bx(.1, .08, 3.7, trim, X0 + .05, y, WZ));
  const cur = M('#cfe3cf', .95); [-2.15, 2.15].forEach((d) => { for (let i = 0; i < 4; i++) Cy(.085, .085, 1.55, cur, X0 + .12, 4.1, WZ + d - .22 + i * .14, scene, 10); });
}

/* ============ 棚とファイル ============ */
const SZ0 = -4.9, SZ1 = 1.0, SL = SZ1 - SZ0, SC = (SZ0 + SZ1) / 2, shelfM = M(wood, .6);
Bx(.05, 3, SL, M('#e9d3ae', .9), X0 + .04, 1.5, SC);
[SZ0 + .04, SZ1 - .04].forEach((z) => Bx(.85, 3, .08, shelfM, X0 + .43, 1.5, z));
[.09, 1.53, 2.99].forEach((y, i) => Bx(i === 2 ? .92 : .85, i ? .08 : .18, SL, shelfM, X0 + .44, y, SC));

const tint = (c, l) => '#' + new THREE.Color(c).offsetHSL(0, 0, l).getHexString();
function spine(label, color, W, H) {
  return ctex(W, H, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = tint(color, .1); g.fillRect(w * .06, 0, w * .08, h);
    rr(g, w * .1, h * .05, w * .8, h * .75, 8, '#fffdf6');
    g.fillStyle = tint(color, -.1); g.beginPath(); g.arc(w / 2, h * .9, w * .15, 0, 7); g.fill(); g.fillStyle = '#f3efe4'; g.beginPath(); g.arc(w / 2, h * .9, w * .085, 0, 7); g.fill();
    const ch = [...label], top = h * .07, av = h * .71, fs = Math.min(w * .68, av / ch.length / 1.04);
    g.font = `900 ${fs}px ${F}`; g.fillStyle = '#2d2a26'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const y0 = top + (av - fs * 1.04 * ch.length) / 2 + fs * .53;
    ch.forEach((c, i) => { const y = y0 + i * fs * 1.04; if (c === 'ー') { g.save(); g.translate(w / 2, y); g.rotate(Math.PI / 2); g.fillText(c, 0, 0); g.restore(); } else g.fillText(c, w / 2, y); });
  });
}
function binder(id, color, th, h, face) {
  const s = M('#fff', .7, { map: spine(PLACE[id][1], color, Math.round(th * 320), Math.round(h * 320)) }), c = M(color, .7), p = M('#f4efe2', .95), d = .62;
  const m = new THREE.Mesh(face === 'x' ? new THREE.BoxGeometry(d, h, th) : new THREE.BoxGeometry(th, h, d), face === 'x' ? [s, c, p, c, c, c] : [c, c, p, c, s, c]);
  m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
function row(ids, y, z) {
  ids.forEach(([id, col], i) => {
    const th = .47, h = 1.14 + (i * 7 % 3) * .03, m = binder(id, col, th, h, 'x'); m.position.set(X0 + .5, y + h / 2, z + th / 2);
    reg(m, id, [1, 0, 0], .32, [-3.65, z + th / 2]); z += th + .02;
  }); return z;
}
const cNum = '#3f8f78', cSou = '#d19a45', cJin = '#b9677a';
row(['mgmt/pl', 'mgmt/budget', 'mgmt/report', 'mgmt/alerts', 'mgmt/kasan', 'mgmt/receivable', 'mgmt/expense', 'mgmt/import', 'mgmt/subsidy'].map((i) => [i, cNum]), 1.57, -4.35);
row([...['hq/contracts', 'hq/assets', 'hq/rules', 'hq/audit', 'hq/ringi'].map((i) => [i, cSou]), ...['hq/staff', 'hq/staffing', 'hq/hiring', 'hq/shogu', 'hq/evaluation'].map((i) => [i, cJin])], .18, -4.35);
[[1.57, '#e7dcc6'], [.18, '#dfe3d6']].forEach(([y, c]) => Rb(.6, 1.0, .4, M(c, .9), X0 + .48, y + .5, -4.6)); // 薬の棚に隠れる端は書類箱

/* 棚の上：在庫・防災・工具・植物、棚の中：金庫 */
const up = [0, 1, 0];
{
  const g = grp(X0 + .5, 3.03, -4.2), b = M('#cfa676', .9);
  const tex = M('#fff', .9, { map: ctex(256, 160, (c, w, h) => { c.fillStyle = '#cfa676'; c.fillRect(0, 0, w, h); rr(c, 24, 26, w - 48, h - 52, 6, '#fffdf6'); tx(c, '紙おむつ M', w / 2, 92, 38, '#2a6db2', 900, 'center'); }) });
  [[0, .28, 0, .9], [0, .28, .95, .9], [0, .78, .4, .8]].forEach(([x, y, z, w]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.7, .5, w), [tex, b, b, b, b, b]); m.position.set(x, y - .02, z); m.castShadow = true; g.add(m); });
  reg(g, 'office/inventory', up, .12, [-3.65, -3.9], true);
}
{
  const g = grp(X0 + .5, 3.03, -1.9), y = M('#f2c230', .4), red = M('#c8473a', .85);
  const d = put(new THREE.SphereGeometry(.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), y, 0, .04, -.2, g); d.scale.set(1.1, .95, .9); Cy(.42, .42, .04, y, 0, .04, -.2, g); Bx(.1, .04, .1, M('#1f7a57'), .36, .2, -.2, g);
  Rb(.42, .6, .55, red, 0, .3, .45, g, .12); Rb(.14, .26, .38, M('#a83a2f', .85), .24, .2, .45, g, .05); Bx(.02, .05, .2, M('#fff'), .32, .26, .45, g);
  reg(g, 'office/bcp', up, .12, [-3.65, -1.8], true);
}
{
  const g = grp(X0 + .5, 3.03, -.35), b = M('#3d78b8', .5); Rb(.5, .34, .85, b, 0, .17, 0, g); Rb(.52, .08, .87, M('#2d5c90', .5), 0, .37, 0, g, .02);
  const h = put(new THREE.TorusGeometry(.17, .03, 10, 20, Math.PI), M('#444', .5), 0, .4, 0, g); h.rotation.y = Math.PI / 2; Bx(.03, .1, .14, M('#ddd', .3), .26, .3, 0, g);
  reg(g, 'office/maintenance', up, .12, [-3.65, -.35], true);
}
function plant(x, y, z, s = 1, p = scene) {
  const g = grp(x, y, z, p), l = M('#6aa55e', .8), l2 = M('#86bd74', .8); g.scale.setScalar(s); Cy(.2, .15, .34, M('#f7f3ea', .6), 0, .17, 0, g);
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = .1 + (i % 3) * .07, m = Sp(.15, i % 2 ? l : l2, Math.cos(a) * r, .46 + (i % 4) * .12, Math.sin(a) * r, g); m.scale.set(.75, 1.35, .4); m.rotation.set(Math.sin(a) * .6, -a, Math.cos(a) * -.6); } return g;
}
plant(X0 + .5, 3.03, .6, .95);
{
  const g = grp(X0 + .5, 1.57, .53), b = M('#6f7b86', .4, { metalness: .3 }); Rb(.6, .5, .8, b, 0, .25, 0, g); Rb(.62, .06, .83, M('#56616b', .4), 0, .48, 0, g, .02);
  const k = Cy(.08, .08, .05, M('#ddd', .3), .32, .26, .12, g); k.rotation.z = Math.PI / 2; const h = put(new THREE.TorusGeometry(.14, .025, 10, 20, Math.PI), M('#333'), 0, .5, 0, g); h.rotation.y = Math.PI / 2;
  reg(g, 'office/cash', [1, 0, 0], .2, [-3.65, .5], true);
}

/* ============ うしろの壁 ============ */
const front = [0, 0, 1];
/* 壁にかかる板（枠＋絵） */
function board(id, x, y, w, h, tex, frame, stand, tag = true) {
  const g = grp(x, y, Z0 + .05); Rb(w + .12, h + .12, .07, M(frame, .5), 0, 0, 0, g, .03);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M('#fff', .7, { map: tex })); m.position.z = .04; m.receiveShadow = true; g.add(m);
  reg(g, id, front, .12, stand, tag); return g;
}
/* 薬の棚 */
{
  const g = grp(-3.3, 0, Z0 + .42), w = M('#eef0ee', .5), gl = M('#cfe6ea', .1, { transparent: true, opacity: .35 });
  Bx(1.3, 2.5, .06, w, 0, 1.25, -.35, g); [-.65, .65].forEach((x) => Bx(.06, 2.5, .75, w, x, 1.25, 0, g)); [.04, .95, 1.45, 1.95, 2.5].forEach((y) => Bx(1.3, .06, .75, w, 0, y, 0, g));
  Bx(1.24, .88, .05, M('#dfe3e0', .5), 0, .5, .36, g); Bx(.02, .88, .06, M('#b8c0bc'), 0, .5, .365, g);
  const cs = ['#e58f6b', '#f4f1e8', '#7fb3d5', '#8cc29a', '#e9c765'];
  [.98, 1.48, 1.98].forEach((y, r) => { for (let i = 0; i < 6; i++) { const c = cs[(i + r * 2) % 5]; if ((i + r) % 3) { Cy(.065, .065, .22, M(c, .4), -.47 + i * .19, y + .12, .12, g, 14); Cy(.05, .05, .05, M('#fff'), -.47 + i * .19, y + .25, .12, g, 14); } else Bx(.14, .26, .2, M(c, .8), -.47 + i * .19, y + .14, .1, g); } });
  [-.31, .31].forEach((x) => { const d = Bx(.6, 1.48, .02, gl, x, 1.73, .37, g); d.castShadow = false; }); [-.6, -.02, .02, .6].forEach((x) => Bx(.04, 1.5, .04, w, x, 1.73, .38, g));
  Rb(.1, .14, .05, M('#d8a93a', .3, { metalness: .5 }), .06, 1.6, .42, g);
  const cr = M('#1f7a57'); Bx(.26, .08, .02, cr, 0, 2.38, .4, g);
  reg(g, 'facility/meds', front, .14, [-3.2, -3.4], true);
}
/* 掛け時計 */
const clockTex = ctex(256, 256, (g, w) => {
  const d = new Date(), c = w / 2; g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  for (let i = 0; i < 12; i++) { g.save(); g.translate(c, c); g.rotate(i * Math.PI / 6); g.fillStyle = '#5b5044'; g.fillRect(-3, -112, 6, i % 3 ? 10 : 20); g.restore(); }
  const hand = (a, l, t) => { g.save(); g.translate(c, c); g.rotate(a); rr(g, -t / 2, -l, t, l + 12, t / 2, '#3b342b'); g.restore(); };
  const m = d.getMinutes(); hand((d.getHours() % 12 + m / 60) * Math.PI / 6, 60, 11); hand(m * Math.PI / 30, 92, 7);
});
{ const r = Cy(.43, .43, .08, M(woodD, .5), -3.3, 3.85, Z0 + .05, scene, 40); r.rotation.x = Math.PI / 2; const f = new THREE.Mesh(new THREE.CircleGeometry(.37, 40), M('#fff', .7, { map: clockTex })); f.position.set(-3.3, 3.85, Z0 + .1); scene.add(f); }

/* 申し送り（ホワイトボード） */
const PRI = { 至急: '#c9413d', 重要: '#e08a2e', 通常: '#6b8f7d' };
board('facility/handover', -1.05, 3.4, 2.95, 1.75, ctex(1180, 700, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); tx(g, '申し送り', 36, 72, 54, '#1f7a57', 900);
  if (!KD) return;
  tx(g, KD.md(KD.today), w - 36, 70, 40, '#5b5044', 700, 'right'); g.fillStyle = '#1f7a57'; g.fillRect(36, 92, w - 72, 5);
  KD.db.list('handovers', (x) => x.facilityId === KD.facilityId()).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 4).forEach((x, i) => {
    const y = 116 + i * 145, r = x.rid && KD.resident(x.rid);
    rr(g, 36, y, 110, 50, 8, PRI[x.priority] || '#6b8f7d'); tx(g, x.priority, 91, y + 36, 32, '#fff', 900, 'center');
    tx(g, r ? r.name + ' 様' : 'ユニット全体', 166, y + 38, 36, '#2d2a26', 900); tx(g, x.date === KD.ymd(KD.today) ? x.shift : '昨日 ' + x.shift, w - 36, y + 36, 27, '#6d6355', 500, 'right');
    g.font = `500 31px ${F}`; g.fillStyle = '#2d2a26'; g.textAlign = 'left'; wrap(g, x.text, 36, y + 86, w - 72, 37, 2);
  });
}), '#c3c9c6', [-1.0, -2.2], [-2.2, 4.4, Z0 + .1]);

/* 居室ボード（ナースコール） */
board('office/occupancy', 1.55, 3.4, 1.75, 1.75, ctex(760, 760, (g, w, h) => {
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, w, h); rr(g, 0, 0, w, 100, 0, '#2a6db2'); tx(g, '居室ボード', 28, 68, 48, '#fff', 900);
  if (!KD) return;
  const f = KD.facilityId(); tx(g, '稼働 ' + KD.latest(f).occupancy + '%', w - 28, 66, 38, '#fff', 700, 'right');
  const cells = KD.residents().map((r) => ({ no: r.room, n: r.name.split(' ')[0], w: r.watch })).concat(KD.db.list('office_rooms', (r) => r.facilityId === f).map((r) => ({ no: r.no, v: { v: '空床', c: '清掃', p: '予定' }[r.status] || '空床' }))).sort((a, b) => a.no - b.no).slice(0, 20);
  cells.forEach((c, i) => {
    const x = 22 + (i % 4) * 181, y = 118 + Math.floor(i / 4) * 126;
    rr(g, x, y, 172, 116, 12, c.v ? '#e2ded2' : c.w ? '#ffe3c9' : '#fff'); tx(g, String(c.no), x + 14, y + 42, 30, '#6d6355', 700);
    g.fillStyle = c.v ? '#b9b3a5' : c.w ? '#e0492f' : '#4ba77d'; g.beginPath(); g.arc(x + 146, y + 30, 13, 0, 7); g.fill();
    tx(g, c.v || c.n, x + 86, y + 94, 42, c.v ? '#7d7565' : '#2d2a26', 900, 'center');
  });
}), '#8fa3b5', [2.0, -3.1]);
const lampM = M('#ff5a3c', .3, { emissive: '#ff3a1c', emissiveIntensity: 0 }); lampM.userData.glow = 1; Sp(.07, lampM, 2.25, 4.45, Z0 + .12);

/* 勤務表 */
const SC2 = { 早: ['#fff0c4', '#8a6510'], 日: ['#fff', '#3b342b'], 遅: ['#d6e6f7', '#2a6db2'], 夜: ['#3d4275', '#fff'], 明: ['#d3d8ee', '#3d4275'], 休: ['#e8ebe9', '#8a958f'] };
board('office/shift', 3.45, 3.4, 1.65, 1.75, ctex(760, 806, (g, w, h) => {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h); if (!KD) { tx(g, '勤務表', 24, 62, 46, '#2a6db2', 900); return; }
  const f = KD.facilityId(), sh = KD.db.list('office_shift').find((x) => x.facilityId === f);
  tx(g, (sh ? +sh.ym.split('-')[1] + '月 ' : '') + '勤務表', 24, 62, 46, '#2a6db2', 900); if (!sh) return;
  const st = KD.staff(f).slice(0, 13);
  for (let d = 0; d < 10; d++) tx(g, d + 1, 222 + d * 53, 108, 26, '#6d6355', 700, 'center');
  st.forEach((s, i) => { const y = 120 + i * 52; tx(g, s.name.split(' ')[0], 24, y + 36, 33, '#2d2a26', 700); for (let d = 0; d < 10; d++) { const k = (sh.cells[s.id] || [])[d] || '休', c = SC2[k] || SC2.休; rr(g, 197 + d * 53, y, 50, 48, 5, c[0]); tx(g, k, 222 + d * 53, y + 36, 32, c[1], 900, 'center'); } });
}), '#b98a52', [3.4, -3.3]);

/* カレンダー（廊下側の右はし・勤務表の下） */
board('facility/schedule', 4.4, 1.85, .86, 1.0, ctex(430, 500, (g, w, h) => {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth(); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); rr(g, 0, 0, w, 96, 0, '#1f7a57'); tx(g, m + 1 + '月', w / 2, 72, 62, '#fff', 900, 'center');
  const ev = KD ? KD.db.list('hq_events', (e) => e.fid === 'all' || e.fid === KD.facilityId()).map((e) => e.date) : [], s = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
  for (let i = 1; i <= n; i++) { const k = s + i - 1, x = 38 + (k % 7) * 59, yy = 144 + Math.floor(k / 7) * 66; if (i === d.getDate()) { g.fillStyle = '#ffd9b8'; g.beginPath(); g.arc(x, yy - 11, 27, 0, 7); g.fill(); } tx(g, i, x, yy, 32, k % 7 === 0 ? '#c9413d' : k % 7 === 6 ? '#2a6db2' : '#3b342b', 700, 'center'); if (ev.includes(`${y}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`)) { g.fillStyle = '#e08a2e'; g.fillRect(x - 15, yy + 8, 30, 8); } }
}), '#e7ddc8', [4.2, -3.6]);
/* タイムレコーダー */
{
  const g = grp(2.75, 1.75, Z0 + .18); Rb(.55, .7, .3, M('#e9ebe8', .5), 0, 0, 0, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(.4, .2), new THREE.MeshBasicMaterial({ map: ctex(200, 100, (c) => { c.fillStyle = '#20382f'; c.fillRect(0, 0, 200, 100); const d = new Date(); tx(c, d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'), 100, 70, 58, '#a8f0c8', 700, 'center'); }) })); s.position.set(0, .17, .155); g.add(s);
  Bx(.36, .03, .02, M('#444'), 0, -.04, .155, g); Bx(.28, .3, .02, M('#f8e3b0'), 0, -.2, .16, g);
  const r = grp(.52, 0, -.05, g); Bx(.3, .7, .06, M(wood), 0, 0, 0, r); for (let i = 0; i < 5; i++) Bx(.24, .1, .04, M(['#fff6dc', '#dcebdc'][i % 2]), 0, -.26 + i * .13, .05, r);
  reg(g, 'office/attendance', front, .12, [2.9, -3.5], true);
}
/* 右奥の低い棚 */
Rb(.95, .95, .7, shelfM, 4.45, .475, Z0 + .38); Bx(.8, .75, .02, M('#e6c692', .6), 4.45, .48, Z0 + .74); Bx(.2, .03, .04, trim, 4.45, .75, Z0 + .77);
/* コピー機（床置きの複合機） */
let copyE = null; const copyPaper = new THREE.Group();
{
  const g = grp(3.22, 0, Z0 + .55), w = M('#f3f4f2', .45), gy = M('#c4cccb', .5), dk = M('#39424a', .45), line = M('#9aa5a3', .6);
  [-.48, .48].forEach((x) => [-.3, .3].forEach((z) => Cy(.05, .05, .06, dk, x, .03, z, g, 12)));
  Rb(1.2, .74, .84, w, 0, .43, 0, g, .03);                                    // 給紙カセット
  [.2, .43, .66].forEach((y) => { Bx(1.1, .012, .01, line, 0, y + .1, .422, g); Rb(.34, .045, .03, gy, 0, y + .035, .425, g, .012); });
  Bx(.14, .05, .01, M('#e08a2e', .6), -.46, .7, .426, g);
  Rb(1.2, .06, .84, gy, 0, .83, 0, g, .02); Bx(.16, .34, .84, w, -.52, 1.0, 0, g); Bx(1.2, .34, .12, w, 0, 1.0, -.36, g); Bx(.1, .34, .3, w, .55, 1.0, -.2, g); // 排紙口
  Rb(1.2, .16, .84, w, 0, 1.24, 0, g, .03); Bx(1.2, .015, .85, line, 0, 1.325, 0, g);
  Rb(1.12, .13, .7, gy, -.02, 1.395, -.05, g, .04);                           // 原稿カバー
  const tr = Rb(.5, .025, .5, w, -.22, 1.52, -.05, g, .01); tr.rotation.z = .22; const src = Bx(.42, .012, .34, M('#fffef9', .9), -.2, 1.545, -.05, g); src.rotation.z = .22;
  const op = grp(.36, 1.4, .5, g); op.rotation.x = -.75; Rb(.46, .3, .04, dk, 0, 0, 0, op, .015);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(.3, .23), new THREE.MeshBasicMaterial({ map: ctex(300, 230, (c, W2, H2) => { c.fillStyle = '#e6f3ec'; c.fillRect(0, 0, W2, H2); rr(c, 0, 0, W2, 56, 0, '#1f7a57'); tx(c, '印刷できます', 150, 40, 32, '#fff', 900, 'center'); [['申し送り', 12, 70], ['勤務表', 154, 70], ['介護記録', 12, 148], ['巡視表', 154, 148]].forEach(([s2, x, y]) => { rr(c, x, y, 134, 70, 8, '#fff'); tx(c, s2, x + 67, y + 46, 30, '#1f5f45', 900, 'center'); }); }) })); sc.position.set(-.06, 0, .022); op.add(sc);
  Cy(.035, .035, .015, M('#4fc487', .4), .165, -.06, .025, op, 18).rotation.x = Math.PI / 2; Bx(.05, .012, .01, gy, .165, .05, .022, op); Bx(.05, .012, .01, gy, .165, .08, .022, op);
  const ptex = ctex(220, 300, (c, W2, H2) => { c.fillStyle = '#fffef9'; c.fillRect(0, 0, W2, H2); tx(c, '申し送り書', W2 / 2, 42, 30, '#2d2a26', 900, 'center'); for (let i = 0; i < 8; i++) rr(c, 20, 66 + i * 26, i % 3 === 2 ? 120 : 180, 9, 4, '#b9c4be'); });
  for (let i = 0; i < 4; i++) Bx(.5, .008, .58, M('#fffef9', .9), .02, .868 + i * .009, .02, g);
  const pp = new THREE.Mesh(new THREE.PlaneGeometry(.46, .6), M('#fff', .9, { map: ptex })); pp.rotation.x = -Math.PI / 2; pp.position.y = .908; pp.receiveShadow = true; copyPaper.add(pp); copyPaper.position.set(.02, 0, .04); g.add(copyPaper);
  copyE = reg(g, 'office/print', front, .03, [3.2, -3.3], true);
}

/* ============ 壁ぎわの机 ============ */
const DY = 1.08;
Rb(4.75, .08, 1.15, shelfM, -.15, DY - .04, Z0 + .6); [-2.45, 2.15].forEach((x) => Bx(.08, 1, 1.05, trim, x, .5, Z0 + .6)); Bx(4.5, .5, .04, M('#e6c692'), -.15, .75, Z0 + .1);
Rb(.85, .9, .95, M('#eceeea', .5), 1.6, .47, Z0 + .6); [.2, .47, .74].forEach((y) => Bx(.3, .03, .04, M('#9aa39e'), 1.6, y + .06, Z0 + 1.09));
function monitor(id, x, tex, stand) {
  const g = grp(x, DY, Z0 + .5), d = M('#3c4247', .5); Cy(.2, .22, .03, d, 0, .015, 0, g); Bx(.08, .25, .06, d, 0, .14, -.02, g); Rb(1.22, .78, .06, d, 0, .64, 0, g);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.14, .7), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); s.position.set(0, .64, .034); g.add(s);
  const k = M('#e9ebe8', .6); Rb(.75, .03, .24, k, 0, .02, .42, g, .012); Rb(.1, .04, .15, k, .52, .02, .42, g, .018);
  reg(g, id, front, .12, stand, true);
}
monitor('facility/record', -1.6, ctex(798, 490, (g, w, h) => {
  g.fillStyle = '#f7faf7'; g.fillRect(0, 0, w, h); rr(g, 0, 0, w, 78, 0, '#1f7a57'); tx(g, '今日の介護記録', 28, 55, 42, '#fff', 900); if (!KD) return;
  const rs = KD.db.list('records', (r) => r.facilityId === KD.facilityId()), t = KD.ymd(KD.today), a = rs.filter((r) => r.date === t); tx(g, a.length + '名', w - 28, 55, 40, '#fff', 700, 'right');
  const av = (l) => Math.round(KD.avg(l.map(KD.mealAvg)));
  [['食事量', av(a) + '%'], ['水分', Math.round(KD.avg(a.map((r) => r.water))) + 'ml'], ['入浴', a.filter((r) => r.bath).length + '名']].forEach(([l, v], i) => { rr(g, 26 + i * 252, 98, 240, 130, 12, '#e3f0e8'); tx(g, l, 44 + i * 252, 138, 28, '#4c6a5c', 700); tx(g, v, 44 + i * 252, 206, 56, '#1f5f45', 900); });
  tx(g, '食事量（7日間）', 28, 268, 25, '#4c6a5c', 700);
  for (let i = 0; i < 7; i++) { const v = av(rs.filter((r) => r.date === KD.daysFromToday(i - 6))), bh = v * 1.45; rr(g, 40 + i * 106, 450 - bh, 78, bh, 6, i === 6 ? '#1f7a57' : '#a9cfbb'); tx(g, v, 79 + i * 106, 478, 24, '#4c6a5c', 700, 'center'); }
}), [-.5, -2.5]);
monitor('mgmt/dashboard', -.1, ctex(798, 490, (g, w, h) => {
  g.fillStyle = '#faf8fd'; g.fillRect(0, 0, w, h); rr(g, 0, 0, w, 78, 0, '#6b4fa0'); tx(g, '法人ダッシュボード', 28, 55, 42, '#fff', 900); if (!KD) return;
  KD.db.list('facilities').forEach((f, i) => { const l = KD.latest(f.id), y = 112 + i * 122; tx(g, f.name, 28, y + 30, 32, '#3b342b', 700); tx(g, l.occupancy.toFixed(1) + '%', w - 28, y + 34, 44, l.occupancy < 88 ? '#c9413d' : '#3b342b', 900, 'right'); rr(g, 28, y + 50, w - 56, 32, 8, '#e6e0f0'); rr(g, 28, y + 50, (w - 56) * l.occupancy / 100, 32, 8, f.color); }); tx(g, '稼働率（今月）', 28, 476, 24, '#6d6355', 700);
}), [.55, -3.2]);
[['facility/careplan', '#1f7a57'], ['pr/admission', '#dd7d4c'], ['office/training', '#4a86c5'], ['office/inspection', '#4a86c5']].forEach(([id, c], i) => { const m = binder(id, c, .34, .95, 'z'); m.position.set(.83 + i * .355, DY + .475, Z0 + .5); reg(m, id, front, .24, [1.4, -3.2]); });
/* いす */
function chair(x, z, r) { const g = grp(x, 0, z), b = M('#7fa8c4', .9), d = M('#8a9298', .5); g.rotation.y = r; Cy(.26, .28, .04, d, 0, .04, 0, g); Cy(.04, .04, .42, d, 0, .25, 0, g); Rb(.62, .1, .58, b, 0, .5, 0, g); Rb(.56, .55, .08, b, 0, .95, -.28, g); return g; }
chair(-1.6, -3.0, Math.PI);

/* ============ 中央の作業テーブル ============ */
const TX = -.9, TZ = -.55, TY = .82;
Rb(2.9, .08, 1.25, shelfM, TX, TY - .04, TZ); [[-1.3, -.5], [1.3, -.5], [-1.3, .5], [1.3, .5]].forEach(([x, z]) => Cy(.045, .045, TY - .06, trim, TX + x, TY / 2 - .03, TZ + z, scene, 12));
/* 巡視表と懐中電灯 */
{
  const g = grp(TX - 1.0, TY, TZ); const p = new THREE.Mesh(new THREE.PlaneGeometry(.5, .68), M('#fff', .9, { map: ctex(250, 340, (c, w, h) => { c.fillStyle = '#fffef9'; c.fillRect(0, 0, w, h); tx(c, '夜間巡視表', w / 2, 46, 34, '#2d2a26', 900, 'center'); for (let i = 0; i < 6; i++) { tx(c, ['21', '23', '1', '3', '5', '6'][i] + '時', 18, 94 + i * 42, 26, '#6d6355'); for (let j = 0; j < 4; j++) { c.strokeStyle = '#c9c2b2'; c.lineWidth = 2; c.strokeRect(86 + j * 38, 68 + i * 42, 34, 34); if (i < 5) tx(c, '✓', 103 + j * 38, 95 + i * 42, 26, '#1f7a57', 900, 'center'); } } }) })); p.rotation.x = -Math.PI / 2; p.position.y = .045; p.receiveShadow = true;
  Rb(.58, .03, .8, M('#a9794a'), 0, .02, 0, g, .012); g.add(p); Bx(.2, .03, .06, M('#b8bfbb', .3), 0, .05, -.37, g);
  const f = grp(.48, .085, .05, g); f.rotation.y = .5; const k = M('#3d4650', .4), c1 = Cy(.055, .055, .4, k, 0, 0, 0, f); c1.rotation.x = Math.PI / 2; const c2 = Cy(.09, .06, .14, M('#e0a52d', .4), 0, .01, .26, f); c2.rotation.x = Math.PI / 2; const c3 = Cy(.075, .075, .01, M('#fff7d0', .2), 0, .01, .335, f); c3.rotation.x = Math.PI / 2;
  reg(g, 'facility/patrol', up, .14, [-2.0, .55], true);
}
/* 新人用タブレット */
{
  const g = grp(TX + .15, TY, TZ - .1), t = grp(0, .3, 0, g); t.rotation.x = -.3; Rb(.78, .56, .04, M('#f5f5f2', .4), 0, 0, 0, t, .03); const s = new THREE.Mesh(new THREE.PlaneGeometry(.7, .48), new THREE.MeshBasicMaterial({ map: ctex(490, 336, (c, w, h) => { c.fillStyle = '#eef6f1'; c.fillRect(0, 0, w, h); rr(c, 20, 22, 330, 84, 20, '#fff'); tx(c, 'とろみの濃さは？', 40, 76, 36, '#3b342b'); rr(c, 110, 124, 360, 190, 20, '#1f7a57'); tx(c, 'AIが手順書から', 134, 178, 38, '#fff', 900); tx(c, 'お答えします', 134, 228, 38, '#fff', 900); tx(c, '新人Q&A', 134, 286, 32, '#bfe3cf'); }) })); s.position.z = .024; t.add(s); Bx(.3, .04, .3, M('#c9cfcb'), 0, .02, -.06, g);
  reg(g, 'facility/qa', up, .14, [-.6, .55], true);
}
/* 回覧板 */
{
  const g = grp(TX + 1.0, TY, TZ + .05); g.rotation.y = -.15; Rb(.62, .04, .82, M('#4f9b7c', .6), 0, .02, 0, g, .015); const p = new THREE.Mesh(new THREE.PlaneGeometry(.52, .7), M('#fff', .9, { map: ctex(260, 350, (c, w, h) => { c.fillStyle = '#fffef9'; c.fillRect(0, 0, w, h); tx(c, '回覧', w / 2, 72, 62, '#c9413d', 900, 'center'); for (let i = 0; i < 5; i++) rr(c, 24, 104 + i * 30, i % 2 ? 160 : 210, 10, 5, '#cfc8b8'); for (let i = 0; i < 4; i++) { c.strokeStyle = '#8d8474'; c.lineWidth = 2; c.strokeRect(22 + i * 55, 270, 50, 56); if (i < 3) { c.strokeStyle = '#c9413d'; c.lineWidth = 4; c.beginPath(); c.arc(47 + i * 55, 298, 18, 0, 7); c.stroke(); } } }) })); p.rotation.x = -Math.PI / 2; p.position.y = .043; g.add(p);
  reg(g, 'hq/portal', up, .14, [.2, .55], true);
}
/* 体重計（車いすのまま量れる台） */
{
  const g = grp(2.75, 0, -2.0), w = M('#dfe5e6', .5); Rb(1.15, .08, 1.0, w, 0, .05, 0, g, .03); Rb(1.0, .02, .85, M('#8fb4c4', .9), 0, .1, 0, g, .01); Cy(.035, .035, 1.15, M('#a8b0b3', .3), .5, .62, -.42, g); const h = Rb(.42, .3, .08, w, .5, 1.25, -.42, g); h.rotation.x = -.35;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(.32, .16), new THREE.MeshBasicMaterial({ map: ctex(160, 80, (c) => { c.fillStyle = '#22352e'; c.fillRect(0, 0, 160, 80); tx(c, '48.6kg', 80, 54, 38, '#b4f3cf', 700, 'center'); }) })); s.position.set(.5, 1.265, -.372); s.rotation.x = -.35; g.add(s);
  reg(g, 'facility/health', up, .1, [1.8, -1.6], true);
}

/* ============ カウンター ============ */
const CZ = 2.5, CY = 1.0, CX0 = X0 + .05, CX1 = 2.3, CW = CX1 - CX0, CC = (CX0 + CX1) / 2;
Bx(CW, CY - .08, .55, M('#e0b981', .6), CC, (CY - .08) / 2, CZ); Rb(CW + .12, .09, .88, shelfM, CC + .03, CY - .04, CZ, scene, .035); Bx(CW, .12, .57, trim, CC, .06, CZ);
{
  const t = ctex(1600, 230, (g, w, h) => { tx(g, 'スタッフステーション', w / 2, 130, 112, '#5a3d1f', 900, 'center'); tx(g, KD ? KD.facility().name : '', w / 2, 205, 50, '#7a5a35', 700, 'center'); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .66), M('#fff', .7, { map: t, transparent: true })); m.position.set(CC, .52, CZ + .281); scene.add(m);
}
const inC = (x) => [x, 1.55];
{ // 面会名簿
  const g = grp(-4.2, CY, CZ + .05); Rb(.62, .04, .46, M('#c9622f', .7), 0, .02, 0, g, .015); [-.15, .15].forEach((x) => Bx(.28, .03, .4, M('#fffef9'), x, .05, 0, g)); for (let i = 0; i < 5; i++) Bx(.22, .004, .012, M('#bdb5a4'), .15, .068, -.12 + i * .06, g);
  const p = Cy(.015, .015, .34, M('#2a6db2'), -.12, .085, .05, g, 8); p.rotation.z = Math.PI / 2; p.rotation.y = .4;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(.6, .26), M('#fff', .7, { map: ctex(300, 130, (c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); tx(c, '面会受付', w / 2, 86, 62, '#c9622f', 900, 'center'); }) })); s.position.set(0, .22, -.26); g.add(s); Bx(.62, .28, .02, M(wood), 0, .22, -.275, g);
  reg(g, 'pr/visit', up, .12, inC(-4.1), 'up');
}
{ // 電話
  const g = grp(-3.05, CY, CZ), w = M('#f4f3ee', .4); const b = Rb(.5, .12, .46, w, 0, .07, 0, g); b.rotation.x = .12; Rb(.15, .09, .5, M('#e6e4dc', .4), -.16, .18, 0, g, .04); for (let i = 0; i < 9; i++) Bx(.06, .02, .05, M('#8b938f'), .02 + (i % 3) * .08, .15 - Math.floor(i / 3) * .008, -.06 + Math.floor(i / 3) * .08, g); Bx(.22, .02, .08, M('#b8d4c4'), .1, .15, -.15, g);
  reg(g, 'pr/consult-chat', up, .12, inC(-3.05), true);
}
{ // 写真立て
  const g = grp(-2.0, CY, CZ), f = grp(0, .3, 0, g); f.rotation.x = -.16; Rb(.62, .52, .05, M('#c48a4e', .5), 0, 0, 0, f); const p = new THREE.Mesh(new THREE.PlaneGeometry(.5, .4), M('#fff', .7, { map: ctex(300, 240, (c, w, h) => { c.fillStyle = '#cfe8d6'; c.fillRect(0, 0, w, h); [[105, '#e9e4dc', '#e9a98a'], [198, '#5a4334', '#7fb18f']].forEach(([x, hair, b]) => { c.fillStyle = b; c.beginPath(); c.ellipse(x, 235, 58, 62, 0, 0, 7); c.fill(); c.fillStyle = hair; c.beginPath(); c.arc(x, 112, 47, 0, 7); c.fill(); c.fillStyle = '#f6d3b5'; c.beginPath(); c.arc(x, 126, 37, 0, 7); c.fill(); c.strokeStyle = '#6a4a3a'; c.lineWidth = 4; [-14, 14].forEach((d) => { c.beginPath(); c.arc(x + d, 124, 6, Math.PI, 0); c.stroke(); }); c.beginPath(); c.arc(x, 134, 13, .3, Math.PI - .3); c.stroke(); }); }) })); p.position.z = .028; f.add(p);
  const e = Rb(.4, .02, .28, M('#fff3e2'), .05, .015, .3, g, .008); e.rotation.y = .15; Sp(.03, M('#c9413d'), .06, .03, .3, g).scale.y = .4; reg(g, 'pr/family-report', up, .12, inC(-2.0), 'up');
}
{ // 施設だより
  const g = grp(-.95, CY, CZ), s = grp(0, .33, 0, g); s.rotation.x = -.18; const p = new THREE.Mesh(new THREE.PlaneGeometry(.46, .62), M('#fff', .8, { map: ctex(230, 310, (c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); rr(c, 0, 0, w, 74, 0, '#e08a5a'); tx(c, '施設だより', w / 2, 51, 40, '#fff', 900, 'center'); rr(c, 18, 90, 194, 104, 8, '#cfe4c8'); c.fillStyle = '#f2a7b5'; [[60, 140], [115, 128], [168, 146]].forEach(([x, y]) => { for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.257) * 13, y + Math.sin(i * 1.257) * 13, 11, 0, 7); c.fill(); } }); for (let i = 0; i < 4; i++) rr(c, 18, 212 + i * 23, i === 3 ? 120 : 194, 9, 4, '#cfc8b8'); }) })); p.position.z = .03; s.add(p); Bx(.5, .66, .03, M('#e8d6b4'), 0, 0, 0, s); Bx(.5, .12, .2, M(wood), 0, .06, .05, g); reg(g, 'pr/posts', up, .12, inC(-.95), true);
}
{ // お花（地域ボランティアの活け花）
  const g = grp(.15, CY, CZ); Cy(.11, .14, .3, M('#8fb8cf', .3), 0, .15, 0, g); const c = ['#f3a6b4', '#fff1c2', '#f0b06a', '#c9a7dc']; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .07 + (i % 3) * .07, h = .5 + (i % 4) * .07, x = Math.cos(a) * r, z = Math.sin(a) * r; Cy(.01, .01, .3, M('#6aa55e'), x * .7, h - .15, z * .7, g, 6); Sp(.085, M(c[i % 4]), x, h, z, g).scale.y = .75; Sp(.03, M('#f2c230'), x, h + .055, z, g); }
  reg(g, 'pr/community', up, .12, inC(.15), 'up');
}
{ // ヒヤリハット報告箱
  const g = grp(1.3, CY, CZ), r = M('#d9574a', .5); const ft = M('#fff', .5, { map: ctex(280, 220, (c, w, h) => { c.fillStyle = '#d9574a'; c.fillRect(0, 0, w, h); rr(c, 22, 62, 236, 132, 10, '#fffdf6'); tx(c, 'ヒヤリ', w / 2, 120, 56, '#c9413d', 900, 'center'); const n = KD ? KD.db.list('incidents', (i) => i.facilityId === KD.facilityId() && KD.diffDays(i.date) > -30).length : 0; tx(c, '30日で ' + n + '件', w / 2, 174, 36, '#3b342b', 700, 'center'); rr(c, 60, 24, 160, 16, 8, '#7c2b23'); }) });
  const b = new THREE.Mesh(new THREE.BoxGeometry(.62, .48, .4), [r, r, r, r, ft, r]); b.position.y = .24; b.castShadow = true; g.add(b); const s = Rb(.3, .02, .26, M('#fff'), .52, .015, .05, g, .008); s.rotation.y = .2; reg(g, 'facility/incident', up, .12, inC(1.3), true);
}
{ const g = grp(.72, CY, CZ + .1); Cy(.09, .09, .26, M('#d5ecf3', .2), 0, .13, 0, g); Cy(.04, .04, .08, M('#fff'), 0, .3, 0, g); Bx(.05, .03, .16, M('#fff'), 0, .35, .05, g); }

/* ============ 廊下 ============ */
{
  const g = grp(X0 + .04, 2.75, 3.65); Bx(.05, 1.5, 1.1, M('#fff'), 0, 0, 0, g); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.44), M('#fff', .7, { map: ctex(520, 720, (c, w, h) => { c.fillStyle = '#fdebd9'; c.fillRect(0, 0, w, h); tx(c, '職員募集', w / 2, 126, 100, '#c9622f', 900, 'center'); tx(c, 'いっしょに働きませんか', w / 2, 190, 38, '#5a4334', 700, 'center'); [[170, '#e9a98a'], [350, '#7fb18f']].forEach(([x, b]) => { c.fillStyle = b; c.beginPath(); c.ellipse(x, 560, 88, 130, 0, Math.PI, 0); c.fill(); c.fillStyle = '#5a4334'; c.beginPath(); c.arc(x, 360, 74, 0, 7); c.fill(); c.fillStyle = '#f6d3b5'; c.beginPath(); c.arc(x, 382, 60, 0, 7); c.fill(); c.strokeStyle = '#6a4a3a'; c.lineWidth = 6; [-22, 22].forEach((d) => { c.beginPath(); c.arc(x + d, 380, 9, Math.PI, 0); c.stroke(); }); c.beginPath(); c.arc(x, 396, 20, .3, Math.PI - .3); c.stroke(); }); rr(c, 0, 560, w, 160, 0, '#c9622f'); tx(c, '見学できます', w / 2, 660, 62, '#fff', 900, 'center'); }) })); p.rotation.y = Math.PI / 2; p.position.x = .03; g.add(p); reg(g, 'pr/recruit', [1, 0, 0], .12, [-4.0, 3.65], true);
  const r = Cy(.045, .045, 1.4, trim, X0 + .16, 1.0, 3.65); r.rotation.x = Math.PI / 2; [3.15, 4.15].forEach((z) => Bx(.16, .05, .05, trim, X0 + .08, .97, z));
}
plant(4.5, 0, 3.8, 1.25);

/* ============ クマ ============ */
function bear({ fur = '#d99a52', shirt = '#a9d3ac', collar = '#7fb58a', cap = false, seated = false, grey = false }) {
  const root = new THREE.Group(); scene.add(root);
  const f = M(fur, .9), cr = M('#fbeedb', .9), dk = M('#3a2414', .35), sh = M(shirt, .9), co = M(collar, .9), ln = new THREE.MeshBasicMaterial({ color: '#5a3a20', side: THREE.BackSide });
  const ol = (m, k = 1.05) => { const o = new THREE.Mesh(m.geometry, ln); o.scale.setScalar(k); m.add(o); return m; };
  const HIP = .36, legs = [], arms = [], eyes = [];
  [-1, 1].forEach((s) => { const p = grp(s * .2, HIP, 0, root); ol(put(new THREE.CapsuleGeometry(.14, .12, 6, 14), f, 0, -.17, .02, p), 1.1); if (seated) p.rotation.x = -1.35; legs.push(p); });
  const up2 = grp(0, HIP, 0, root), b = ol(Sp(.46, sh, 0, .42, 0, up2)); b.scale.set(1, 1.04, .9);
  const c = put(new THREE.TorusGeometry(.27, .06, 12, 28), co, 0, .84, .02, up2); c.rotation.x = Math.PI / 2; Bx(.04, .3, .02, co, 0, .62, .39, up2).rotation.x = -.35;
  const nt = Rb(.17, .11, .02, M('#fff'), .2, .58, .38, up2, .008); nt.rotation.set(-.25, .4, 0); Bx(.12, .025, .012, M('#1f7a57'), .203, .585, .392, up2).rotation.set(-.25, .4, 0);
  const hd = grp(0, 1.28, 0, up2), h = ol(Sp(.58, f, 0, 0, 0, hd), 1.04); h.scale.set(1.1, .95, .95);
  [-1, 1].forEach((s) => { ol(Sp(.2, f, s * .43, .42, -.06, hd), 1.1).scale.z = .62; Sp(.12, cr, s * .43, .41, .03, hd).scale.z = .4; });
  Sp(.17, cr, 0, -.14, .47, hd).scale.set(1.25, .85, .6); Sp(.055, dk, 0, -.07, .56, hd).scale.set(1.45, .9, .7); Sp(.07, M('#8a3a2a', .5), 0, -.21, .53, hd).scale.set(1.1, .6, .35);
  [-1, 1].forEach((s) => { const e = Sp(.075, dk, s * .22, .05, .5, hd); e.scale.set(.85, 1.05, .55); eyes.push(e); Sp(.1, M('#ee9a72', .9), s * .36, -.12, .43, hd).scale.set(1, .8, .3); });
  if (cap) { const w = M('#fff', .7); Rb(.5, .2, .3, w, 0, .56, 0, hd, .06); Bx(.12, .035, .01, M('#d9574a'), 0, .57, .155, hd); Bx(.035, .12, .01, M('#d9574a'), 0, .57, .155, hd); }
  if (grey) { const w = M('#f3f0ea', .95); for (let i = 0; i < 7; i++) Sp(.15, w, -.33 + i * .11, .47 + Math.sin(i / 6 * Math.PI) * .12, .06, hd); const gl = M('#7a5a35', .3); [-1, 1].forEach((s) => put(new THREE.TorusGeometry(.12, .014, 8, 24), gl, s * .22, .05, .56, hd)); }
  [-1, 1].forEach((s) => { const p = grp(s * .43, .66, 0, up2); ol(put(new THREE.CapsuleGeometry(.115, .2, 6, 14), sh, 0, -.15, 0, p), 1.08); Sp(.115, f, 0, -.32, 0, p); p.rotation.z = s * .35; arms.push(p); });
  return { root, upper: up2, head: hd, legs, arms, eyes, HIP, blink: 2 + Math.random() * 3, wave: 0 };
}
const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
const living = (b, lines, hgt) => { const api = { poke() { b.wave = 1.6; say(b.root, pick1(typeof lines === 'function' ? lines() : lines), hgt); } }; b.root.traverse((m) => { if (m.isMesh) m.userData.living = api; }); };
function common(b, dt, t) { b.blink -= dt; const k = b.blink < .12 ? .15 : 1.05; b.eyes.forEach((e) => { e.scale.y = k; }); if (b.blink < 0) b.blink = 2.5 + Math.random() * 3; b.upper.scale.y = 1 + Math.sin(t * 2.2 + b.root.position.x) * .01; if (b.wave > 0) b.wave -= dt; }

const staff = bear({}); staff.root.position.set(1.4, 0, 1.5); staff.root.rotation.y = .7;
const nurse = bear({ fur: '#c98a5e', shirt: '#fffaf2', collar: '#f0b6bb', cap: true, seated: true }); nurse.root.scale.setScalar(.86); nurse.root.position.set(-1.6, .2, -3.05); nurse.root.rotation.y = Math.PI;
/* 車いすと、廊下でひなたぼっこする入居者 */
const WC = { x: 4.0, z: 1.9 };
{
  const g = grp(WC.x, 0, WC.z), s = M('#4a6f93', .8), m = M('#b4bcc0', .3, { metalness: .4 }), k = M('#3f4448', .7); g.rotation.y = .75; g.scale.setScalar(1.12);
  Rb(.72, .08, .62, s, 0, .5, 0, g); Rb(.72, .7, .07, s, 0, .88, -.32, g);
  [-1, 1].forEach((d) => { const w = put(new THREE.TorusGeometry(.36, .035, 10, 32), k, d * .46, .37, -.1, g); w.rotation.y = Math.PI / 2; for (let i = 0; i < 4; i++) { const p = Cy(.008, .008, .7, m, d * .46, .37, -.1, g, 6); p.rotation.x = i * Math.PI / 4; } const c = put(new THREE.TorusGeometry(.09, .03, 8, 18), k, d * .36, .12, .42, g); c.rotation.y = Math.PI / 2; Bx(.05, .05, .5, k, d * .42, .76, 0, g); Cy(.02, .02, .3, m, d * .42, .62, .22, g, 8); const h = Cy(.025, .025, .2, k, d * .34, 1.22, -.4, g, 8); h.rotation.x = Math.PI / 2; Bx(.2, .03, .18, k, d * .2, .14, .62, g); });
}
const oba = bear({ fur: '#e3c49c', shirt: '#c9a7c4', collar: '#f3e2ec', seated: true, grey: true }); oba.root.scale.setScalar(.82); oba.root.position.set(WC.x, .42, WC.z); oba.root.rotation.y = .75;
living(staff, () => [night ? '夜勤、がんばります' : 'おはようございます！', '何を開きますか？', '申し送り、見ましたか？', '水分補給の時間です'], 2.5);
living(nurse, ['記録、入力中です', 'バイタル、確認しました', 'お薬の確認もお願いします'], 2.4);
living(oba, () => night ? ['なんだか眠れなくてね', '夜もご苦労さま'] : ['いいお天気ね', '今日のお昼はなにかしら', 'いつもありがとうね'], 2.2);

/* ふきだし */
const bub = $('bubble'); let bubFor = null, bubT = 0;
function say(obj, text, h) { bub.textContent = text; bubFor = { obj, h }; bubT = 2.2; bub.classList.add('on'); }

/* 歩ける場所 */
const OB = [[-6, -4.05, -6, 1.1], [-4, -2.55, -6, -4.2], [-2.6, 2.3, -6, -3.8], [2.35, 3.9, -6, -3.95], [3.9, 5, -6, -4.2], [TX - 1.5, TX + 1.5, TZ - .65, TZ + .65], [-5, 2.4, 2.05, 3.0], [2.15, 3.35, -2.55, -1.5], [-2.0, -1.2, -3.5, -2.55], [WC.x - .6, WC.x + .6, WC.z - .6, WC.z + .6], [4.1, 5, 3.4, 4.4]];
const RAD = .3, blocked = (x, z) => x < -4.65 || x > 4.7 || z < -4.65 || z > 4.15 || OB.some((o) => x > o[0] - RAD && x < o[1] + RAD && z > o[2] - RAD && z < o[3] + RAD);
const CE = .2, NX = 50, NZ = 47, cw = (i, j) => ({ x: X0 + (i + .5) * CE, z: Z0 + (j + .5) * CE });
const free = Array.from({ length: NX }, (_, i) => Array.from({ length: NZ }, (_, j) => { const c = cw(i, j); return !blocked(c.x, c.z); }));
function near(x, z) { let b = [0, 0], d = 1e9; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) if (free[i][j]) { const c = cw(i, j), e = Math.hypot(c.x - x, c.z - z); if (e < d) { d = e; b = [i, j]; } } return b; }
function path(sx, sz, tx2, tz) {
  const [si, sj] = near(sx, sz), [ti, tj] = near(tx2, tz), K = (i, j) => i * NZ + j, from = new Int32Array(NX * NZ).fill(-1), g = new Float32Array(NX * NZ).fill(1e9), done = new Uint8Array(NX * NZ), open = [[0, si, sj]]; g[K(si, sj)] = 0;
  while (open.length) {
    let b = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[b][0]) b = k;
    const [, i, j] = open.splice(b, 1)[0], k0 = K(i, j); if (done[k0]) continue; done[k0] = 1; if (i === ti && j === tj) break;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const ni = i + a, nj = j + c; if ((!a && !c) || !free[ni]?.[nj] || (a && c && (!free[ni][j] || !free[i][nj]))) continue; const n = g[k0] + (a && c ? 1.414 : 1), k = K(ni, nj); if (n < g[k]) { g[k] = n; from[k] = k0; open.push([n + Math.hypot(ni - ti, nj - tj), ni, nj]); } }
  }
  let k = K(ti, tj); const cells = []; while (k >= 0) { cells.unshift(cw(Math.floor(k / NZ), k % NZ)); k = from[k]; }
  const pts = [{ x: sx, z: sz }, ...cells], out = []; let a = 0;
  const clear = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / .08); for (let t = 1; t < n; t++) if (blocked(p.x + (q.x - p.x) * t / n, p.z + (q.z - p.z) * t / n)) return false; return true; };
  while (a < pts.length - 1) { let b = pts.length - 1; while (b > a + 1 && !clear(pts[a], pts[b])) b--; out.push(pts[b]); a = b; } return out;
}
const ang = (c, t) => { let d = (t - c) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const W = { path: [], sp: 1.5, cb: null, face: null, wait: 0, reach: 0, to: 0, armA: -1.5, ph: 0, wk: 0, idle: 3, cancel: null };
function goTo(x, z, face, cb, sp) {
  if (W.cancel) W.cancel(); W.cancel = null;
  const p = staff.root.position; W.path = path(p.x, p.z, x, z); let l = 0, q = p; W.path.forEach((n) => { l += Math.hypot(n.x - q.x, n.z - q.z); q = n; });
  W.sp = sp || Math.max(3.2, l / 1.5); W.face = face; W.cb = cb; W.wait = 0; W.to = 0;
}
function staffUpdate(dt, t) {
  const b = staff, p = b.root.position;
  if (W.path.length) {
    const q = W.path[0], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), s = W.sp * dt;
    if (d <= s) { p.x = q.x; p.z = q.z; W.path.shift(); if (!W.path.length) W.wait = .2; } else { p.x += dx / d * s; p.z += dz / d * s; }
    if (d > .01) b.root.rotation.y += ang(b.root.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 14);
  } else {
    if (W.face) b.root.rotation.y += ang(b.root.rotation.y, Math.atan2(W.face.x - p.x, W.face.z - p.z)) * Math.min(1, dt * 11);
    if (W.wait > 0) { W.wait -= dt; if (W.wait <= 0 && W.cb) { const cb = W.cb; W.cb = null; W.cancel = null; W.to = 1; setTimeout(cb, 240); setTimeout(() => { W.to = 0; }, 900); } }
    else if (!W.cb && (W.idle -= dt) < 0 && !reduce) {
      W.idle = 5 + Math.random() * 7; const e = pick1(hits); goTo(e.stand[0], e.stand[1], e.center, null, 1.4);
    }
  }
  const mv = W.path.length > 0; W.wk += ((mv ? 1 : 0) - W.wk) * Math.min(1, dt * 10); if (mv) W.ph += dt * W.sp * 3.3; W.reach += (W.to - W.reach) * Math.min(1, dt * 9);
  const sw = Math.sin(W.ph) * W.wk; b.legs[0].rotation.x = sw * .65; b.legs[1].rotation.x = -sw * .65;
  b.arms[0].rotation.x = THREE.MathUtils.lerp(-sw * .55, W.armA, W.reach); b.arms[1].rotation.x = sw * .55;
  b.upper.position.y = b.HIP + Math.abs(Math.sin(W.ph)) * .06 * W.wk; b.upper.rotation.z = Math.sin(W.ph) * .07 * W.wk;
  b.head.rotation.y = Math.sin(t * .6) * .15 * (1 - W.wk);
  const w = b.wave > 0 ? Math.min(1, b.wave * 3, (1.6 - b.wave) * 6) : 0; b.arms[1].rotation.z = .35 + w * (2.2 + Math.sin(t * 14) * .35);
}

/* ============ あかり ============ */
const hemi = new THREE.HemisphereLight('#fffaf0', '#d8c4a4', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3dc', 1); sun.position.set(5, 12, 8); sun.target.position.set(-.5, 0, -1); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 5; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
const fill = new THREE.DirectionalLight('#fff', .5); fill.position.set(9, 4, 3); scene.add(fill);
const desk = new THREE.PointLight('#ffd9a0', 0, 7, 1.6); desk.position.set(-.8, 3.2, -2.9); scene.add(desk);
const cnt = new THREE.PointLight('#ffd9a0', 0, 7, 1.6); cnt.position.set(-1.2, 2.9, 3.4); scene.add(cnt);
const shl = new THREE.PointLight('#ffd9a0', 0, 7, 1.5); shl.position.set(-2.6, 2.6, -1.4); scene.add(shl);
const store = { get(k, d) { try { return localStorage.getItem('kd-st-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kd-st-' + k, v); } catch { /* 保存できなくても動く */ } } };
let night = store.get('night', '0') === '1', nt = night ? 1 : 0, walkOn = store.get('walk', '1') === '1', tags = store.get('tags', innerWidth < 760 ? '0' : '1') === '1';
const L = (a, b, t) => a + (b - a) * t;
const hd = new THREE.Color('#fffaf0'), hn = new THREE.Color('#7f92c4');
function light(t) { hemi.intensity = L(2.0, .75, t); hemi.color.copy(hd).lerp(hn, t); sun.intensity = L(1.75, .25, t); fill.intensity = L(.55, .12, t); desk.intensity = L(0, 13, t); cnt.intensity = L(0, 15, t); shl.intensity = L(0, 13, t); glass.map = t > .5 ? skyN : skyD; }

/* ============ 画面の部品 ============ */
function ui() {
  document.body.classList.toggle('night', night); $('nightBtn').textContent = night ? '日勤にする' : '夜勤にする'; $('walkBtn').textContent = walkOn ? 'すぐ開く' : '歩いて開く';
  $('tagBtn').textContent = tags ? '名札を隠す' : '名札を出す'; $('labels').classList.toggle('off', !tags); $('viewBtn').textContent = closeView ? '全体を見る' : '棚に寄る';
}
$('nightBtn').onclick = () => { night = !night; store.set('night', +night); ui(); };
$('walkBtn').onclick = () => { walkOn = !walkOn; store.set('walk', +walkOn); ui(); };
$('tagBtn').onclick = () => { tags = !tags; store.set('tags', +tags); ui(); };
$('viewBtn').onclick = () => { closeView = !closeView; fit(); ui(); };

const tip = $('tip'); let hov = null;
function setHover(e, x, y) {
  if (hov?.tag) hov.tag.classList.remove('on'); hov = e; canvas.style.cursor = e ? 'pointer' : ''; tip.classList.toggle('on', !!e); if (!e) return;
  e.tag?.classList.add('on'); const p = pageOf(e.id), a = areaOf(e.id);
  tip.children[0].textContent = titleOf(e.id); tip.children[1].textContent = a.n + (p?.ai ? '・AIつき' : ''); tip.children[1].style.background = a.c; tip.children[2].textContent = p?.desc || ''; place(x, y);
}
function place(x, y) { if (x == null) return; const r = tip.getBoundingClientRect(); let a = x + 18, b = y + 20; if (a + r.width > innerWidth - 8) a = x - r.width - 16; if (b + r.height > innerHeight - 8) b = y - r.height - 16; tip.style.left = Math.max(8, a) + 'px'; tip.style.top = Math.max(8, b) + 'px'; }
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const hitAt = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); return ray.intersectObjects(scene.children, true)[0]; };
let down = null, drag = false;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; drag = false; });
canvas.addEventListener('pointermove', (e) => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) drag = true; if (e.pointerType === 'touch') return; if (drag && down) { setHover(null); return; }
  const h = hitAt(e.clientX, e.clientY), u = h?.object.userData || {}; if ((u.hit || null) !== hov) setHover(u.hit || null, e.clientX, e.clientY); else if (hov) place(e.clientX, e.clientY); if (u.living) canvas.style.cursor = 'pointer';
});
canvas.addEventListener('pointerleave', () => setHover(null));
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('pointerup', (e) => {
  const w = down; down = null; if (!w || drag) return; const h = hitAt(e.clientX, e.clientY), u = h?.object.userData || {};
  if (u.living) { setHover(null); u.living.poke(); } else if (u.hit) activate(u.hit); else if (h && h.point.y < .05) { W.idle = 8; goTo(h.point.x, h.point.z, null, null, 3); }
});
function activate(e) {
  setHover(null); $('list').classList.remove('on'); W.idle = 8;
  const go = () => { e.busy = false; e.pulse = 1; setTimeout(() => openPanel(e.id), 220); };
  if (!walkOn || reduce) { go(); return; }
  W.armA = -THREE.MathUtils.clamp(Math.PI / 2 + Math.atan2(e.center.y - 1.02, .75), .5, 2.9);
  goTo(e.stand[0], e.stand[1], e.center, () => { say(staff.root, PLACE[e.id][1] + 'ですね', 2.5); go(); });
  e.busy = true; W.cancel = () => { e.busy = false; };
}
/* 画面を開く＝通常画面へ切り替える */
function openPanel(id) { if (active) host.KD3D.hide(id); }
$('flatBtn').onclick = () => host.KD3D.hide();
addEventListener('keydown', (e) => { if (e.key === 'Escape') $('list').classList.remove('on'); });
/* 一覧 */
function buildList() {
  const l = $('list'); let h = '<div class="lh"><h3>置いてあるもの</h3><button class="btn" id="lClose">閉じる</button></div>';
  Object.keys(AREA).forEach((k) => { h += `<h4 style="--c:${AREA[k].c}">${AREA[k].n}</h4>`; KD.pages.filter((p) => p.area === k && PLACE[p.id]).forEach((p) => { h += `<button class="it" data-id="${p.id}">${esc(p.nav || p.title)}<small>${esc(PLACE[p.id][0])}${p.ai ? '・AIつき' : ''}</small></button>`; }); });
  l.innerHTML = h; $('lClose').onclick = () => l.classList.remove('on');
  l.querySelectorAll('.it').forEach((b) => { const e = hits.find((x) => x.id === b.dataset.id); b.onmouseenter = () => { hov = e; }; b.onmouseleave = () => { hov = null; }; b.onclick = () => activate(e); });
}
$('listBtn').onclick = () => $('list').classList.toggle('on');

/* ============ 毎フレーム ============ */
const clock = new THREE.Clock(), v = new THREE.Vector3(), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame() {
  requestAnimationFrame(frame);
  if (!active) return; // 通常画面を見ているあいだは描かない
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime, k = 1 - Math.exp(-dt * 12);
  nt += ((night ? 1 : 0) - nt) * (1 - Math.exp(-dt * 4)); light(nt);
  hits.forEach((e) => { e.t += ((e === hov || e.busy ? 1 : 0) - e.t) * k; e.pulse = Math.max(0, e.pulse - dt * 2.2); e.obj.position.copy(e.base).addScaledVector(e.dir, e.dist * (e.t + 1.2 * Math.sin(e.pulse * Math.PI))); e.mats.forEach((m) => { m.emissiveIntensity = .28 * e.t; }); });
  copyPaper.position.z = .04 + .26 * copyE.t; // 触れると用紙が出てくる
  lampM.emissiveIntensity = alarm ? (reduce ? 1.2 : 1 + Math.sin(t * 4)) : 0;
  const g = controls.target; g.x = THREE.MathUtils.clamp(g.x, -6, 6); g.y = THREE.MathUtils.clamp(g.y, -3, 6); g.z = THREE.MathUtils.clamp(g.z, -6, 5); controls.update();
  staffUpdate(dt, t); [staff, nurse, oba].forEach((b) => common(b, dt, t));
  nurse.arms.forEach((a, i) => { a.rotation.x = -1.15 + Math.sin(t * 9 + i * 2) * .07; a.rotation.z = (i ? 1 : -1) * -.1; }); nurse.head.rotation.x = .12 + Math.sin(t * .8) * .04;
  oba.arms.forEach((a, i) => { a.rotation.x = -.8; a.rotation.z = (i ? 1 : -1) * -.25; }); if (oba.wave > 0) { oba.arms[1].rotation.x = -.2; oba.arms[1].rotation.z = 2.4 + Math.sin(t * 12) * .3; } oba.head.rotation.y = Math.sin(t * .5) * .2;
  if (dirty) redrawAll();
  camera.updateMatrixWorld();
  const pos = (p) => { v.copy(p).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  if (tags) hits.forEach((e) => { if (!e.tag) return; const [x, y] = pos(e.anchor); e.tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; });
  if (bubFor) { bubT -= dt; v.copy(bubFor.obj.position); v.y += bubFor.h; const [x, y] = pos(v.clone()); bub.style.left = x + 'px'; bub.style.top = y + 'px'; if (bubT <= 0) { bub.classList.remove('on'); bubFor = null; } }
  renderer.render(scene, camera);
}
setInterval(() => { if (!document.hidden && active) redrawAll(); }, 30000);
fit(); ui(); $('loading').remove(); frame();
buildList(); redrawAll();
