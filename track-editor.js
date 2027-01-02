/* Apex Racing: редактор карт. Карты хранятся в этом браузере отдельно для каждого аккаунта.
   Тексты написаны по-русски; английский перевод лежит в localization.js. */
(() => {
'use strict';
const S = window.ApexScenery;
const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const owner = () => String(window.ApexSessionData?.username || (typeof Auth !== 'undefined' && Auth.account?.username) || 'guest').toLowerCase();
const key = () => 'apex_maps_v2:' + owner();
const HORIZONS = { mountains:'Горы', city:'Город из зданий', none:'Пусто' };
const MODES = {
  move:      ['✋','Двигать', 'Тяните точки, флажки и предметы. Пустое место: вращать камеру. Колесо: масштаб, WASD: движение.'],
  point:     ['➕','Точка', 'Нажмите на землю или дорогу, чтобы добавить точку. Потом её можно тянуть.'],
  checkpoint:['🔵','Чекпоинт', 'Нажмите на дорогу, чтобы поставить контрольную точку.'],
  start:     ['🏁','Старт', 'Нажмите на дорогу: там будет старт-финиш.'],
  spawn:     ['🚗','Спавн', 'Нажмите на дорогу: там появится машина.'],
  decor:     ['🌳','Декорации', 'Выберите предмет в списке и нажмите на землю.'],
  props:     ['🚧','Препятствия', 'Ставятся только на дорогу. Выберите предмет и нажмите на трассу.'],
  erase:     ['🗑','Удалить', 'Нажмите на точку, флажок или предмет.']
};

const sample = () => ({ format:'apex-track', version:2, id:'custom_' + Date.now().toString(36), name:'Моя трасса', theme:'forest', road:'asphalt', width:14,
  trees:1, mountains:true, horizon:'mountains', points:[[-90,0,-70],[0,0,-100],[90,0,-65],[105,3,30],[35,5,60],[10,2,15],[-40,0,80],[-110,0,40]],
  startT:0, spawnT:.985, checkpoints:[.25,.5,.75], decorations:[], props:[] });

// Всё, что приходит из файла или хранилища, проверяется
function clean(d) {
  const num = (v,a,b,f) => Number.isFinite(+v) ? clamp(+v,a,b) : f;
  const t = v => num(v,0,.9999,0);
  const arr = (v,n) => (Array.isArray(v) ? v : []).slice(0,n);
  if (!d || d.format !== 'apex-track' || !Array.isArray(d.points) || d.points.length < 4) throw Error('Это не карта Apex или в ней меньше 4 точек');
  const horizon = Object.hasOwn(HORIZONS,d.horizon) ? d.horizon : d.mountains === false ? 'none' : 'mountains';
  return {
    format:'apex-track', version:2,
    id: /^custom_[a-z0-9]{1,24}$/.test(d.id) ? d.id : 'custom_' + Date.now().toString(36),
    name: String(d.name || 'Без названия').replace(/[<>&"'`]/g,'').slice(0,40) || 'Без названия',
    theme: Object.hasOwn(S.THEMES,d.theme) ? d.theme : 'forest',
    road: Object.hasOwn(S.ROADS,d.road) ? d.road : 'asphalt',
    width: num(d.width,8,28,14), trees: num(d.trees,0,2,1), horizon, mountains: horizon === 'mountains',
    points: d.points.slice(0,80).map(p => [num(p?.[0],-450,450,0), num(p?.[1],-12,40,0), num(p?.[2],-450,450,0)]),
    startT: t(d.startT), spawnT: t(d.spawnT ?? .985),
    checkpoints: arr(d.checkpoints,20).map(t),
    decorations: arr(d.decorations,600).filter(o => o && Object.hasOwn(S.DECOR,o.type))
      .map(o => ({ type:o.type, x:num(o.x,-600,600,0), z:num(o.z,-600,600,0), rot:num(o.rot,-7,7,0), scale:num(o.scale,.4,3,1) })),
    props: arr(d.props,120).filter(o => o && Object.hasOwn(S.ROAD_PROPS,o.type))
      .map(o => ({ type:o.type, t:t(o.t), offset:num(o.offset,-14,14,0) }))
  };
}
function list() {
  try { return JSON.parse(localStorage.getItem(key()) || '[]').map(m => { try { return clean(m); } catch (_) { return null; } }).filter(Boolean); }
  catch (_) { return []; }
}
function store(maps) { try { localStorage.setItem(key(), JSON.stringify(maps)); return true; } catch (_) { return false; } }

// Карта → описание трассы, которое понимает игра
const curveFrom = m => new THREE.CatmullRomCurve3(m.points.map(p => new THREE.Vector3(...p)), true, 'catmullrom', .5);
function toTrack(m) {
  const th = S.THEMES[m.theme];
  return { id:m.id, name:m.name, country:'Моя карта', desc:'Собрана в редакторе. Видна только в вашем аккаунте на этом устройстве.',
    local:true, custom:true, roadWidth:m.width, road:m.road, theme:m.theme, lengthLabel:(curveFrom(m).getLength()/1000).toFixed(1) + ' км',
    skyColor:th.sky, fogColor:th.fog, groundColor:parseInt(th.ground.slice(1),16), treeDensity:m.trees, horizon:m.horizon, noMountains:m.horizon !== 'mountains',
    points:m.points, startT:m.startT, spawnT:m.spawnT, checkpointT:m.checkpoints, decorations:m.decorations, props:m.props };
}
let draft = null;
window.ApexMaps = {
  tracks: () => list().map(toTrack),
  track: id => { const m = (draft && draft.id === id) ? draft : list().find(x => x.id === id); return m ? toTrack(m) : null; }
};

// ---------------- состояние редактора ----------------
let map, undo = [], redo = [], mode = 'move', decor = 'skyscraper', prop = 'gap', category = 'Здания';
let sel = null;            // { kind:'point'|'decor'|'prop', i }
let scene, camera, renderer, root, live, marks, ghost, built, running = false, raf = 0, rebuildTimer = 0;
const view = { yaw:0, pitch:1.0, dist:330, target:null };
let press = null;
const pointers = new Map(), thumbs = {};

function remember() { undo.push(JSON.stringify(map)); if (undo.length > 60) undo.shift(); redo = []; }
function history(from, to) { if (!from.length) return; to.push(JSON.stringify(map)); map = JSON.parse(from.pop()); sel = null; syncPanel(); rebuild(); }

const css = `#me{position:fixed;inset:0;z-index:120;display:none;background:#0b1120;color:#e5e7eb;font:14px Inter,Arial,sans-serif}
#me.open{display:grid;grid-template-rows:auto 1fr;grid-template-columns:1fr 320px}
#me-top{grid-column:1/3;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;background:#111827;border-bottom:1px solid #334155}
#me button,#me select,#me input[type=text]{background:#1f2a3d;color:#fff;border:1px solid #475569;border-radius:8px;padding:8px 10px;font:inherit}
#me button{cursor:pointer}#me button.on{background:#ea580c;border-color:#fb923c}#me button.go{background:#16a34a;border-color:#4ade80}
#me-stage{position:relative;min-width:0;min-height:0}#me-view{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
#me-side{overflow:auto;padding:10px 12px;background:#111827;border-left:1px solid #334155;min-height:0}
#me-side label{display:block;margin:10px 0 4px;color:#94a3b8;font-size:12px}#me-side select,#me-side input{width:100%;box-sizing:border-box}
.me-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
#me .me-mode{padding:7px 2px;font-size:11px;display:flex;flex-direction:column;align-items:center;gap:2px}.me-mode i{font-style:normal;font-size:19px}
.me-tabs{display:flex;gap:4px;margin:10px 0 6px}#me .me-tabs button{flex:1;padding:5px;font-size:12px}
#me .me-item{padding:3px;font-size:10px;line-height:1.15;display:flex;flex-direction:column;align-items:center;min-width:0;overflow:hidden}
.me-item img{width:100%;aspect-ratio:1;object-fit:contain}.me-item span{overflow-wrap:anywhere;text-align:center}
#me-sel{margin-top:10px;padding:8px;border:1px solid #f97316;border-radius:10px}#me-sel .me-grid{margin-top:6px}
#me details{margin-top:12px;border-top:1px solid #334155;padding-top:8px}#me summary{cursor:pointer;font-weight:700}
#me-hint{position:absolute;left:10px;bottom:10px;right:10px;font-size:12px;background:rgba(2,6,15,.75);padding:7px 10px;border-radius:8px;pointer-events:none}
#me-status{margin-left:auto;color:#86efac;font-size:12px}
.me-map{display:flex;gap:4px;margin-top:4px}.me-map button:first-child{flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:760px){#me.open{grid-template-columns:1fr;grid-template-rows:auto 1fr 46%}#me-top{grid-column:1}#me-side{border-left:0;border-top:1px solid #334155}}`;

function ui() {
  if ($('me')) return;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'me';
  const opts = o => Object.entries(o).map(([k,v]) => `<option value="${k}">${v.name || v}</option>`).join('');
  el.innerHTML = `<div id="me-top">
    <button id="me-back">← В меню</button>
    <button id="me-undo" title="Отменить">↶</button><button id="me-redo" title="Повторить">↷</button><button id="me-top-view">Вид сверху</button>
    <button id="me-save" class="go">💾 Сохранить</button><button id="me-drive" class="go">▶ Проехать</button><span id="me-status"></span></div>
    <div id="me-stage"><canvas id="me-view"></canvas><div id="me-hint"></div></div>
    <aside id="me-side">
      <div class="me-grid">${Object.entries(MODES).map(([k,m]) => `<button class="me-mode" data-mode="${k}"><i>${m[0]}</i>${m[1]}</button>`).join('')}</div>
      <div id="me-sel"></div>
      <div id="me-palette"></div>
      <details id="me-settings"><summary>Настройки трассы</summary>
        <label>Название</label><input id="me-name" type="text" maxlength="40">
        <label>Местность</label><select id="me-theme">${opts(S.THEMES)}</select>
        <label>Что на горизонте</label><select id="me-horizon">${opts(HORIZONS)}</select>
        <label>Покрытие дороги</label><select id="me-road">${opts(S.ROADS)}</select>
        <label>Ширина дороги: <b id="me-width-v"></b></label><input id="me-width" type="range" min="8" max="28" step="1">
        <label>Деревья по краям: <b id="me-trees-v"></b></label><input id="me-trees" type="range" min="0" max="2" step=".1">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:10px">
          <button id="me-reverse">⇄ Направление</button><button id="me-decorate">✨ Украсить</button>
        </div>
      </details>
      <details open><summary>Мои карты</summary>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:6px">
          <button id="me-new">Новая</button><button id="me-export">⬇ Скачать</button><button id="me-import">⬆ Загрузить</button>
        </div>
        <input id="me-file" type="file" accept=".json,application/json" hidden>
        <label>Видны только вам, на этом устройстве</label><div id="me-maps"></div>
      </details>
    </aside>`;
  document.body.appendChild(el);

  el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  $('me-back').onclick = close;
  $('me-undo').onclick = () => history(undo, redo);
  $('me-redo').onclick = () => history(redo, undo);
  $('me-top-view').onclick = () => { view.yaw = 0; view.pitch = 1.53; frame(); };
  $('me-drive').onclick = drive;
  const change = (id, fn) => $(id).addEventListener('change', e => { remember(); fn(e.target); syncPanel(); rebuild(); });
  change('me-name', t => map.name = t.value.replace(/[<>&"'`]/g,'') || 'Без названия');
  change('me-theme', t => map.theme = t.value);
  change('me-horizon', t => { map.horizon = t.value; map.mountains = t.value === 'mountains'; });
  change('me-road', t => map.road = t.value);
  change('me-width', t => map.width = +t.value);
  change('me-trees', t => map.trees = +t.value);
  // ширина меняется на глазах, пока ползунок двигают
  $('me-width').addEventListener('input', e => { $('me-width-v').textContent = e.target.value + ' м'; preview({ ...map, width:+e.target.value }); });
  $('me-save').onclick = save;
  $('me-new').onclick = () => { remember(); map = sample(); sel = null; syncPanel(); rebuild(); frame(); };
  $('me-export').onclick = exportFile;
  $('me-import').onclick = () => $('me-file').click();
  $('me-file').onchange = importFile;
  $('me-reverse').onclick = () => {
    remember(); const flip = v => +((1 - v) % 1).toFixed(4);
    map.points = [map.points[0], ...map.points.slice(1).reverse()];
    map.startT = flip(map.startT); map.spawnT = flip(map.spawnT); map.checkpoints = map.checkpoints.map(flip);
    map.props.forEach(o => { o.t = flip(o.t); o.offset = -o.offset; }); sel = null; syncPanel(); rebuild();
  };
  $('me-decorate').onclick = decorate;

  const cv = $('me-view');
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { if (ghost) ghost.visible = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); view.dist = clamp(view.dist * (1 + Math.sign(e.deltaY) * .1), 25, 900); }, { passive:false });
  window.addEventListener('keydown', e => {
    if (!running || ['INPUT','SELECT'].includes(e.target.tagName)) return;
    e.stopImmediatePropagation();
    const step = view.dist * .04, s = Math.sin(view.yaw), c = Math.cos(view.yaw);
    const pan = { KeyW:[-s,-c], KeyS:[s,c], KeyA:[-c,s], KeyD:[c,-s] }[e.code];
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); history(undo, redo); }
    else if (pan) { view.target.x += pan[0]*step; view.target.z += pan[1]*step; }
    else if (e.code === 'KeyQ') view.yaw += .1;
    else if (e.code === 'KeyE') view.yaw -= .1;
    else if (e.code === 'KeyR' && sel) act('left');
    else if ((e.code === 'Delete' || e.code === 'Backspace') && sel) act('remove');
    else if (e.code === 'Escape') { sel = null; setMode('move'); }
  }, true);
  window.addEventListener('resize', resize);
}
function setMode(next) { mode = next; sel = null; syncPanel(); ghostFor(); drawMarks(); }

// Картинка предмета для списка: рисуется один раз
function thumb(type) {
  if (thumbs[type]) return thumbs[type];
  const r = thumb.r || (thumb.r = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true }));
  r.setSize(96,96);
  const sc = new THREE.Scene(), g = new THREE.Group(); sc.add(g, new THREE.HemisphereLight(0xffffff,0x475569,1.1));
  const sun = new THREE.DirectionalLight(0xffffff,1); sun.position.set(4,8,6); sc.add(sun);
  if (type.startsWith('road:')) {
    const t = type.slice(5);
    S.roadProps(g, [{ type:t, t:0, offset:0 }], 8, 100, () => ({ p:new THREE.Vector3(), tan:new THREE.Vector3(0,0,1), right:new THREE.Vector3(1,0,0) }));
  } else S.instances(g, type, [{ x:0,y:0,z:0,rot:0,scale:1 }]);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3();
  g.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); });
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), d = Math.max(size.x, size.y, size.z, 1) * 1.75;
  const cam = new THREE.PerspectiveCamera(38,1,.1,600); cam.position.set(c.x + d*.62, c.y + d*(type.startsWith('road:') ? .9 : .42), c.z + d*.7); cam.lookAt(c);
  r.render(sc, cam);
  return (thumbs[type] = r.domElement.toDataURL());
}

function syncPanel() {
  $('me-name').value = map.name; $('me-theme').value = map.theme; $('me-road').value = map.road; $('me-horizon').value = map.horizon;
  $('me-width').value = map.width; $('me-width-v').textContent = map.width + ' м';
  $('me-trees').value = map.trees; $('me-trees-v').textContent = map.trees.toFixed(1);
  document.querySelectorAll('#me [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  $('me-hint').textContent = MODES[mode][2];
  palette(); selection();
  const box = $('me-maps'); box.textContent = '';
  for (const m of list()) {
    const row = document.createElement('div'); row.className = 'me-map';
    const open = document.createElement('button'); open.textContent = m.name; open.onclick = () => { remember(); map = clone(m); sel = null; syncPanel(); rebuild(); frame(); };
    const del = document.createElement('button'); del.textContent = '🗑'; del.onclick = () => { if (confirm('Удалить карту «' + m.name + '»?')) { store(list().filter(x => x.id !== m.id)); syncPanel(); } };
    row.append(open, del); box.append(row);
  }
  if (!box.children.length) box.textContent = 'Пока нет сохранённых карт.';
}
function palette() {
  const box = $('me-palette'), want = mode === 'decor' ? 'decor:' + category + decor : mode === 'props' ? 'props:' + prop : '';
  if (box.dataset.state === want) return;
  box.dataset.state = want; box.textContent = '';
  if (!want) return;
  if (mode === 'decor') {
    const tabs = document.createElement('div'); tabs.className = 'me-tabs';
    for (const name of Object.keys(S.CATEGORIES)) { const b = document.createElement('button'); b.textContent = name; b.className = name === category ? 'on' : ''; b.onclick = () => { category = name; decor = S.CATEGORIES[name][0]; ghostFor(); palette(); }; tabs.append(b); }
    box.append(tabs);
  }
  const grid = document.createElement('div'); grid.className = 'me-grid'; if (mode === 'props') grid.style.marginTop = '10px';
  for (const id of mode === 'decor' ? S.CATEGORIES[category] : Object.keys(S.ROAD_PROPS)) {
    const b = document.createElement('button'); b.className = 'me-item' + (id === (mode === 'decor' ? decor : prop) ? ' on' : ''); b.dataset.item = id;
    const img = document.createElement('img'); img.alt = ''; img.src = thumb(mode === 'decor' ? id : 'road:' + id);
    const name = document.createElement('span'); name.textContent = mode === 'decor' ? S.DECOR[id] : S.ROAD_PROPS[id];
    b.append(img, name); b.onclick = () => { if (mode === 'decor') decor = id; else prop = id; ghostFor(); palette(); }; grid.append(b);
  }
  box.append(grid);
}
// Панель выбранного предмета или точки
function selection() {
  const box = $('me-sel'); box.textContent = '';
  const item = sel && (sel.kind === 'point' ? map.points[sel.i] : sel.kind === 'decor' ? map.decorations[sel.i] : map.props[sel.i]);
  box.style.display = item ? '' : 'none';
  if (!item) return;
  const title = document.createElement('b'), grid = document.createElement('div'); grid.className = 'me-grid';
  title.textContent = sel.kind === 'point' ? 'Точка дороги' : sel.kind === 'decor' ? S.DECOR[item.type] : S.ROAD_PROPS[item.type];
  const buttons = sel.kind === 'point' ? [['lower','▼ Ниже'],['raise','▲ Выше'],['remove','🗑']] : sel.kind === 'decor' ? [['left','↻'],['bigger','＋'],['smaller','－'],['remove','🗑']] : [['toLeft','◀'],['toRight','▶'],['remove','🗑']];
  for (const [a,text] of buttons) { const b = document.createElement('button'); b.textContent = text; b.dataset.act = a; b.onclick = () => act(a); grid.append(b); }
  box.append(title, grid);
  if (sel.kind === 'point') { const h = document.createElement('label'); h.textContent = 'Высота: ' + item[1] + ' м'; box.append(h); }
}
function act(a) {
  if (!sel) return;
  const { kind, i } = sel;
  if (a === 'remove') { sel = null; return remove({ kind, i }); }
  remember();
  if (kind === 'point') map.points[i][1] = clamp(map.points[i][1] + (a === 'raise' ? 2 : -2), -12, 40);
  else if (kind === 'decor') { const o = map.decorations[i]; if (a === 'left') o.rot = (o.rot + Math.PI/8) % (Math.PI*2); else o.scale = clamp(o.scale * (a === 'bigger' ? 1.2 : 1/1.2), .4, 3); }
  else map.props[i].offset = clamp(map.props[i].offset + (a === 'toRight' ? -1.5 : 1.5), -map.width/2 + 1, map.width/2 - 1);
  selection(); rebuild();
}
const status = text => { $('me-status').textContent = text; };

function save() {
  const maps = list().filter(x => x.id !== map.id); maps.unshift(clone(map));
  status(store(maps.slice(0,40)) ? 'Сохранено. Карта появилась в выборе трасс.' : 'Не удалось сохранить: память браузера заполнена. Скачайте файл.');
  syncPanel();
}
function exportFile() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(map, null, 2)], { type:'application/json' })), a = document.createElement('a');
  a.href = url; a.download = (map.name || 'track').replace(/[^a-z0-9а-яё_-]+/gi,'-') + '.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); status('Файл карты скачан');
}
function importFile(e) {
  const file = e.target.files?.[0]; e.target.value = '';
  if (!file) return;
  if (file.size > 500000) return status('Файл слишком большой');
  const reader = new FileReader();
  reader.onload = () => { try { const m = clean(JSON.parse(reader.result)); remember(); map = m; sel = null; syncPanel(); rebuild(); frame(); status('Карта загружена'); } catch (err) { status('Ошибка: ' + err.message); } };
  reader.readAsText(file);
}
function drive() {
  if (typeof Multiplayer !== 'undefined' && Multiplayer.room) return status('Сначала выйдите из сетевой комнаты');
  draft = clone(map); close();
  Save.trackId = map.id; raceCfg.practice = false; raceCfg.laps = 3; raceCfg.diff = 'medium'; raceCfg.weather = 'clear';
  Game.launchRace();
}

// ---------------- сцена ----------------
const wrap01 = t => ((t % 1) + 1) % 1;
const at = t => curveFrom(map).getPointAt(wrap01(t));
const frameAt = (curve, t) => { const u = wrap01(t), tan = curve.getTangentAt(u).normalize(); return { p:curve.getPointAt(u), tan, right:new THREE.Vector3(-tan.z,0,tan.x).normalize() }; };
function nearestT(p) {
  const c = curveFrom(map); let best = 0, d = Infinity;
  for (let i=0;i<600;i++) { const q = c.getPointAt(i/600), k = (q.x-p.x)**2 + (q.z-p.z)**2; if (k < d) { d = k; best = i/600; } }
  const f = frameAt(c, best);
  return { t:best, dist:Math.sqrt(d), offset:(p.x-f.p.x)*f.right.x + (p.z-f.p.z)*f.right.z };
}
function dispose(group) {
  group.traverse(o => { if (o.geometry && !o.isInstancedMesh && !o.isSprite) o.geometry.dispose(); });
  while (group.children.length) group.remove(group.children[0]);
}
function rebuild() {
  clearTimeout(rebuildTimer);
  drawMarks();
  rebuildTimer = setTimeout(() => {
    dispose(root);
    built = buildTrack(toTrack(map), root);
    activeTrack = built;
    dispose(live); live.visible = false; root.visible = true;
    scene.background = new THREE.Color(S.THEMES[map.theme].sky);
    drawMarks();
    status('Длина ' + (built.length/1000).toFixed(2) + ' км, контрольных точек: ' + map.checkpoints.length);
  }, 20);
}
// Быстрый черновик дороги: перерисовывается на каждое движение мыши
function preview(m) {
  clearTimeout(rebuildTimer);
  dispose(live); root.visible = false; live.visible = true;
  const curve = curveFrom(m), th = S.THEMES[m.theme], segs = clamp(Math.round(curve.getLength()/4), 120, 500);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600,1600), new THREE.MeshLambertMaterial({ color:th.ground }));
  ground.rotation.x = -Math.PI/2; ground.position.y = Math.min(0, ...m.points.map(p => p[1])) - 1; live.add(ground);
  const ribbon = (half, lift, material) => {
    const pos = [], uv = [], idx = [];
    for (let i=0;i<=segs;i++) {
      const f = frameAt(curve, i/segs);
      for (const s of [-1,1]) { pos.push(f.p.x + f.right.x*half*s, f.p.y + lift, f.p.z + f.right.z*half*s); uv.push((s+1)/2, i/segs*curve.getLength()/m.width); }
      if (i < segs) { const a = i*2; idx.push(a,a+2,a+1, a+1,a+2,a+3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); g.computeVertexNormals();
    material.side = THREE.DoubleSide; live.add(new THREE.Mesh(g, material));
  };
  ribbon(m.width/2 + 1.2, .02, new THREE.MeshBasicMaterial({ color:0xcbd5e1 }));
  ribbon(m.width/2, .12, new THREE.MeshBasicMaterial({ map:S.roadTexture(m.road) }));
  S.roadProps(live, m.props, m.width, curve.getLength(), t => frameAt(curve, t));
  for (const type of new Set(m.decorations.map(o => o.type))) S.instances(live, type, m.decorations.filter(o => o.type === type).map(o => ({ ...o, y:0 })));
  drawMarks();
}
function label(text, color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = color; g.beginPath(); g.arc(64,64,58,0,7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 62px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text,64,68);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(c), depthTest:false })); s.renderOrder = 10; return s;
}
function drawMarks() {
  if (!marks) return;
  while (marks.children.length) { const s = marks.children[0]; s.material.map?.dispose(); s.material.dispose(); marks.remove(s); }
  const add = (text,color,pos,data,h,small) => { const s = label(text,color); s.position.copy(pos); s.position.y += h; s.userData = { ...data, small }; marks.add(s); };
  const on = (kind,i) => sel?.kind === kind && sel.i === i;
  if (mode === 'move' || mode === 'point' || mode === 'erase') map.points.forEach((p,i) => add(String(i+1), on('point',i) ? '#16a34a' : '#ea580c', new THREE.Vector3(...p), { kind:'point', i }, 2));
  add('🏁', '#dc2626', at(map.startT), { kind:'start' }, 9);
  add('S', '#7c3aed', at(map.spawnT), { kind:'spawn' }, 6);
  map.checkpoints.forEach((t,i) => add('К', '#0284c7', at(t), { kind:'checkpoint', i }, 8));
  if (mode === 'move' || mode === 'props' || mode === 'erase') map.props.forEach((o,i) => { const f = frameAt(curveFrom(map), o.t);
    add('!', on('prop',i) ? '#16a34a' : '#b45309', f.p.clone().addScaledVector(f.right, o.offset), { kind:'prop', i }, 3.5, true); });
  if (mode === 'move' || mode === 'decor' || mode === 'erase') map.decorations.forEach((o,i) => { if (on('decor',i)) add('✓', '#16a34a', new THREE.Vector3(o.x, built?.groundY(o.x,o.z) || 0, o.z), { kind:'decor', i }, 4, true); });
}
// Полупрозрачный предмет под курсором: видно, куда он встанет
function ghostFor() {
  if (!ghost) return;
  dispose(ghost); ghost.visible = false;
  if (mode === 'decor') S.instances(ghost, decor, [{ x:0,y:0,z:0,rot:0,scale:1 }]);
}
function frame() {
  const b = new THREE.Box3().setFromPoints(map.points.map(p => new THREE.Vector3(...p))), size = b.getSize(new THREE.Vector3());
  view.target = b.getCenter(new THREE.Vector3()); view.dist = Math.max(80, Math.max(size.x, size.z) * 1.35);
}
function resize() {
  if (!renderer || !running) return;
  const cv = $('me-view'), w = cv.clientWidth || 600, h = cv.clientHeight || 400;
  renderer.setSize(w,h,false); camera.aspect = w/h; camera.updateProjectionMatrix();
}
function loop() {
  if (!running) return;
  raf = requestAnimationFrame(loop);
  const t = view.target, cp = Math.cos(view.pitch);
  camera.position.set(t.x + Math.sin(view.yaw)*cp*view.dist, t.y + Math.sin(view.pitch)*view.dist, t.z + Math.cos(view.yaw)*cp*view.dist);
  camera.lookAt(t);
  const k = Math.max(3, view.dist * .028);
  marks.children.forEach(s => { const m = s.userData.small ? k*.7 : k; s.scale.set(m,m,1); });
  renderer.render(scene, camera);
}

// ---------------- мышь и касания ----------------
function ray(e) {
  const r = $('me-view').getBoundingClientRect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1, -(e.clientY-r.top)/r.height*2+1), camera); return rc;
}
function groundPoint(e, y=0) { const p = new THREE.Vector3(); return ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0), -y), p) ? p : null; }
// Точка на самой дороге с учётом высоты подъёмов
function roadPoint(e) {
  const r = ray(e).ray, c = curveFrom(map); let best = null, d = Infinity;
  for (let i=0;i<600;i++) { const q = c.getPointAt(i/600), k = r.distanceSqToPoint(q); if (k < d) { d = k; best = q; } }
  return groundPoint(e, best.y);
}
// Метка или предмет под курсором
function pick(e) {
  const r = $('me-view').getBoundingClientRect(), v = new THREE.Vector3();
  const screen = p => { v.copy(p).project(camera); return Math.hypot((v.x+1)/2*r.width - (e.clientX-r.left), (1-v.y)/2*r.height - (e.clientY-r.top)); };
  let best = null, d = 22;
  for (const s of marks.children) { const k = screen(s.position); if (k < d) { d = k; best = s.userData; } }
  if (best) return best;
  d = 26;
  const c = curveFrom(map);
  map.props.forEach((o,i) => { const f = frameAt(c, o.t), k = screen(f.p.addScaledVector(f.right, o.offset)); if (k < d) { d = k; best = { kind:'prop', i }; } });
  map.decorations.forEach((o,i) => { const y = built?.groundY(o.x,o.z) || 0, k = Math.min(screen(new THREE.Vector3(o.x,y,o.z)), screen(new THREE.Vector3(o.x,y+3*o.scale,o.z))); if (k < d) { d = k; best = { kind:'decor', i }; } });
  return best;
}
function remove(hit) {
  if (!hit) return;
  if (hit.kind === 'point' && map.points.length <= 4) return status('В трассе должно быть хотя бы 4 точки');
  if (hit.kind === 'start' || hit.kind === 'spawn') return status('Старт-финиш и спавн не удаляются, их можно только переставить');
  remember();
  if (hit.kind === 'point') keepMarks(() => map.points.splice(hit.i,1));
  else if (hit.kind === 'checkpoint') map.checkpoints.splice(hit.i,1);
  else if (hit.kind === 'decor') map.decorations.splice(hit.i,1);
  else map.props.splice(hit.i,1);
  sel = null; selection(); rebuild();
}
// При изменении числа точек флажки и препятствия остаются на своих местах дороги
function keepMarks(change) {
  const where = [map.startT, map.spawnT, ...map.checkpoints, ...map.props.map(o => o.t)].map(at);
  change();
  const t = where.map(w => nearestT(w).t), c = map.checkpoints.length;
  map.startT = t[0]; map.spawnT = t[1]; map.checkpoints = t.slice(2, 2+c); map.props.forEach((o,i) => o.t = t[2+c+i]);
}
function addPoint(p) {
  if (map.points.length >= 80) { status('Не больше 80 точек'); return null; }
  let best = 0, d = Infinity;
  map.points.forEach((a,i) => {
    const b = map.points[(i+1)%map.points.length], dx = b[0]-a[0], dz = b[2]-a[2];
    const u = clamp(((p.x-a[0])*dx+(p.z-a[2])*dz)/(dx*dx+dz*dz||1), 0, 1);
    const k = Math.hypot(a[0]+dx*u-p.x, a[2]+dz*u-p.z); if (k < d) { d = k; best = i; }
  });
  const y = (map.points[best][1] + map.points[(best+1)%map.points.length][1]) / 2;
  remember();
  keepMarks(() => map.points.splice(best+1, 0, [+clamp(p.x,-450,450).toFixed(1), +y.toFixed(1), +clamp(p.z,-450,450).toFixed(1)]));
  return { kind:'point', i:best+1 };
}
function facesRoad(type) { return ['stand','billboard','tent','barrier','house','skyscraper','office','apartment','shop','garage','tower','neon','fence'].includes(type); }
function place(p) {
  if (mode === 'checkpoint' || mode === 'start' || mode === 'spawn' || mode === 'props') {
    const n = nearestT(p);
    if (n.dist > map.width * .5 + 4) return status('Нажмите на дорогу');
    if (mode === 'checkpoint') { if (map.checkpoints.length >= 20) return status('Не больше 20 контрольных точек'); remember(); map.checkpoints.push(n.t); }
    else if (mode === 'start') { remember(); map.startT = n.t; map.spawnT = wrap01(n.t - 14 / curveFrom(map).getLength()); }
    else if (mode === 'spawn') { remember(); map.spawnT = n.t; }
    else {
      const len = curveFrom(map).getLength(), gap = Math.abs(wrap01(n.t - map.startT + .5) - .5) * len;
      if (gap < 60) return status('Слишком близко к старту: отойдите на 60 метров');
      if (map.props.length >= 120) return status('Не больше 120 препятствий');
      remember();
      const limit = map.width/2 - (prop === 'ramp' ? 3 : 1.2);
      map.props.push({ type:prop, t:+n.t.toFixed(4), offset: prop === 'gap' || prop === 'bump' ? 0 : +clamp(n.offset, -limit, limit).toFixed(1) });
      sel = { kind:'prop', i:map.props.length-1 };
    }
  } else if (mode === 'decor') {
    if (map.decorations.length >= 600) return status('Не больше 600 объектов');
    remember();
    const o = { type:decor, x:+p.x.toFixed(1), z:+p.z.toFixed(1), rot:+(Math.random()*6.28).toFixed(2), scale:1 };
    const n = nearestT(p), q = at(n.t);
    if (decor === 'arch') { const f = frameAt(curveFrom(map), n.t); o.x = +q.x.toFixed(1); o.z = +q.z.toFixed(1); o.rot = +Math.atan2(f.tan.x, f.tan.z).toFixed(2); o.scale = +clamp((map.width/2+2)/12, .6, 1.4).toFixed(2); }
    else if (facesRoad(decor)) o.rot = +Math.atan2(q.x-o.x, q.z-o.z).toFixed(2);
    else if (decor === 'ramp') o.rot = +Math.atan2(frameAt(curveFrom(map), n.t).tan.x, frameAt(curveFrom(map), n.t).tan.z).toFixed(2);
    map.decorations.push(o); sel = { kind:'decor', i:map.decorations.length-1 };
  }
  selection(); rebuild();
}
// Перетаскивание: всё меняется прямо под курсором
function dragTo(e, h) {
  if (h.kind === 'point') {
    const y = map.points[h.i][1], p = groundPoint(e, y); if (!p) return;
    map.points[h.i] = [+clamp(p.x,-450,450).toFixed(1), y, +clamp(p.z,-450,450).toFixed(1)];
  } else if (h.kind === 'decor') {
    const p = groundPoint(e); if (!p) return;
    map.decorations[h.i].x = +clamp(p.x,-600,600).toFixed(1); map.decorations[h.i].z = +clamp(p.z,-600,600).toFixed(1);
  } else {
    const p = roadPoint(e); if (!p) return;
    const n = nearestT(p);
    if (h.kind === 'start') map.startT = n.t;
    else if (h.kind === 'spawn') map.spawnT = n.t;
    else if (h.kind === 'checkpoint') map.checkpoints[h.i] = n.t;
    else { const o = map.props[h.i], limit = map.width/2 - 1.2; o.t = +n.t.toFixed(4); if (o.type !== 'gap' && o.type !== 'bump') o.offset = +clamp(n.offset,-limit,limit).toFixed(1); }
  }
  preview(map);
}
function down(e) {
  $('me-view').setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x:e.clientX, y:e.clientY });
  if (pointers.size > 1) { press = { pinch:true }; return; }
  const hit = e.button === 0 ? pick(e) : null;
  press = { x:e.clientX, y:e.clientY, lx:e.clientX, ly:e.clientY, button:e.button, moved:false, hit };
}
function move(e) {
  if (!pointers.has(e.pointerId)) {                        // мышь без нажатия: показываем призрак
    if (!ghost || mode !== 'decor' || e.pointerType === 'touch') return;
    const p = groundPoint(e); ghost.visible = !!p; if (p) ghost.position.set(p.x, built?.groundY(p.x,p.z) || 0, p.z);
    return;
  }
  if (!press) return;
  const old = pointers.get(e.pointerId);
  if (press.pinch) {
    const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)?.[1];
    if (other) view.dist = clamp(view.dist * (Math.hypot(old.x-other.x,old.y-other.y) / Math.max(1,Math.hypot(e.clientX-other.x,e.clientY-other.y))), 25, 900);
    pointers.set(e.pointerId, { x:e.clientX, y:e.clientY }); return;
  }
  const dx = e.clientX - press.lx, dy = e.clientY - press.ly; press.lx = e.clientX; press.ly = e.clientY;
  if (!press.moved && Math.hypot(e.clientX-press.x, e.clientY-press.y) < 5) return;
  const first = !press.moved; press.moved = true;
  if (press.hit && mode !== 'erase') {
    if (first) { remember(); if (['point','decor','prop'].includes(press.hit.kind)) { sel = { kind:press.hit.kind, i:press.hit.i }; selection(); } }
    dragTo(e, press.hit);
  } else if (press.button === 1 || press.button === 2 || e.shiftKey) {
    if (press.button === 2 && !e.shiftKey) { view.yaw -= dx*.007; view.pitch = clamp(view.pitch + dy*.007, .15, 1.53); return; }
    const k = view.dist * .0016, s = Math.sin(view.yaw), c = Math.cos(view.yaw);
    view.target.x -= (dx*c + dy*s)*k; view.target.z -= (-dx*s + dy*c)*k;
  } else { view.yaw -= dx*.007; view.pitch = clamp(view.pitch + dy*.007, .15, 1.53); }
}
function up(e) {
  pointers.delete(e.pointerId);
  const p = press;
  if (!p) return;
  if (p.pinch) { if (!pointers.size) press = null; return; }
  press = null;
  if (p.moved) { if (p.hit && mode !== 'erase') { selection(); rebuild(); } return; }
  if (e.type === 'pointercancel' || p.button !== 0) return;
  if (mode === 'erase') return remove(p.hit);
  if (p.hit && ['point','decor','prop'].includes(p.hit.kind)) { sel = { kind:p.hit.kind, i:p.hit.i }; selection(); drawMarks(); return; }
  if (mode === 'move') { sel = null; selection(); drawMarks(); return; }
  if (mode === 'point') { const g = groundPoint(e); if (g) { const added = addPoint(g); if (added) { sel = added; selection(); preview(map); rebuild(); } } return; }
  const target = mode === 'decor' ? groundPoint(e) : roadPoint(e);
  if (target) place(target);
}
// Расставляет трибуны, дома, щиты и флаги вдоль трассы
function decorate() {
  remember();
  const c = curveFrom(map), len = c.getLength(), rnd = S.random(Date.now());
  const put = (type, t, side, dist) => {
    const f = frameAt(c, t), x = f.p.x + f.right.x*side*dist, z = f.p.z + f.right.z*side*dist;
    if (nearestT({x,z}).dist < map.width*.5 + Math.max(3, (S.COLLIDE[type] || 0) + 1.5) || map.decorations.length >= 600) return;
    map.decorations.push({ type, x:+x.toFixed(1), z:+z.toFixed(1), rot:+Math.atan2(f.p.x-x, f.p.z-z).toFixed(2), scale:1 });
  };
  const w = map.width*.5, city = map.horizon === 'city' || map.theme === 'night';
  put('stand', map.startT + 25/len, 1, w+13); put('stand', map.startT + 25/len, -1, w+13); put('garage', map.startT - 30/len, 1, w+14);
  for (const s of [-1,1]) for (let i=0;i<4;i++) put('flag', map.startT - (8+i*7)/len, s, w+4);
  for (let d=60; d<len; d+=80) { const t = map.startT + d/len, s = rnd()<.5?-1:1;
    const near = city ? ['neon','shop','billboard','lamp','fountain'] : ['billboard','tires','tent','hay','lamp','rock'];
    put(near[(rnd()*near.length)|0], t, s, w+8+rnd()*4); put(city ? 'office' : 'bush', t + 30/len, -s, w+(city?17:5)+rnd()*5); }
  syncPanel(); rebuild();
}

function init() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, 1, 2500);
  renderer = new THREE.WebGLRenderer({ canvas:$('me-view'), antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, .95));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-80,160,90); scene.add(sun);
  root = new THREE.Group(); live = new THREE.Group(); marks = new THREE.Group(); ghost = new THREE.Group(); ghost.visible = false;
  scene.add(root, live, marks, ghost);
}
function open() {
  ui(); $('me').classList.add('open');
  if (!renderer) init();
  map = map || clone(draft || list()[0] || sample());
  running = true; resize(); syncPanel(); ghostFor(); frame(); rebuild(); cancelAnimationFrame(raf); loop();
}
function close() { running = false; cancelAnimationFrame(raf); $('me')?.classList.remove('open'); }

window.TrackEditor = { open, close };
})();
