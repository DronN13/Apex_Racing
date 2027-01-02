/* Apex Racing: редактор карт. Карты хранятся в этом браузере отдельно для каждого аккаунта. */
(() => {
'use strict';
const S = window.ApexScenery;
const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const owner = () => String(window.ApexSessionData?.username || (typeof Auth !== 'undefined' && Auth.account?.username) || 'guest').toLowerCase();
const key = () => 'apex_maps_v2:' + owner();

const sample = () => ({ format:'apex-track', version:2, id:'custom_' + Date.now().toString(36), name:'Моя трасса', theme:'forest', road:'asphalt', width:14,
  trees:1, mountains:true, points:[[-90,0,-70],[0,0,-100],[90,0,-65],[105,3,30],[35,5,60],[10,2,15],[-40,0,80],[-110,0,40]],
  startT:0, spawnT:.985, checkpoints:[.25,.5,.75], decorations:[] });

// Всё, что приходит из файла или хранилища, проверяется
function clean(d) {
  const num = (v,a,b,f) => Number.isFinite(+v) ? Math.max(a,Math.min(b,+v)) : f;
  const t = v => num(v,0,.9999,0);
  if (!d || d.format !== 'apex-track' || !Array.isArray(d.points) || d.points.length < 4) throw Error('Это не карта Apex или в ней меньше 4 точек');
  return {
    format:'apex-track', version:2,
    id: /^custom_[a-z0-9]{1,24}$/.test(d.id) ? d.id : 'custom_' + Date.now().toString(36),
    name: String(d.name || 'Без названия').replace(/[<>&"'`]/g,'').slice(0,40) || 'Без названия',
    theme: Object.hasOwn(S.THEMES,d.theme) ? d.theme : 'forest',
    road: Object.hasOwn(S.ROADS,d.road) ? d.road : 'asphalt',
    width: num(d.width,8,28,14), trees: num(d.trees,0,2,1), mountains: d.mountains !== false,
    points: d.points.slice(0,80).map(p => [num(p?.[0],-450,450,0), num(p?.[1],-12,40,0), num(p?.[2],-450,450,0)]),
    startT: t(d.startT), spawnT: t(d.spawnT ?? .985),
    checkpoints: (Array.isArray(d.checkpoints) ? d.checkpoints : []).slice(0,20).map(t),
    decorations: (Array.isArray(d.decorations) ? d.decorations : []).slice(0,600).filter(o => o && Object.hasOwn(S.DECOR,o.type))
      .map(o => ({ type:o.type, x:num(o.x,-600,600,0), z:num(o.z,-600,600,0), rot:num(o.rot,-7,7,0), scale:num(o.scale,.4,3,1) }))
  };
}
function list() {
  try { return JSON.parse(localStorage.getItem(key()) || '[]').map(m => { try { return clean(m); } catch (_) { return null; } }).filter(Boolean); }
  catch (_) { return []; }
}
function store(maps) { try { localStorage.setItem(key(), JSON.stringify(maps)); return true; } catch (_) { return false; } }

// Карта → описание трассы, которое понимает игра
function toTrack(m) {
  const th = S.THEMES[m.theme];
  const curve = new THREE.CatmullRomCurve3(m.points.map(p => new THREE.Vector3(...p)), true, 'catmullrom', .5);
  return { id:m.id, name:m.name, country:'Моя карта', desc:'Собрана в редакторе. Видна только в вашем аккаунте на этом устройстве.',
    local:true, custom:true, roadWidth:m.width, road:m.road, theme:m.theme, lengthLabel:(curve.getLength()/1000).toFixed(1) + ' км',
    skyColor:th.sky, fogColor:th.fog, groundColor:parseInt(th.ground.slice(1),16), treeDensity:m.trees, noMountains:!m.mountains,
    points:m.points, startT:m.startT, spawnT:m.spawnT, checkpointT:m.checkpoints, decorations:m.decorations };
}
let draft = null;
window.ApexMaps = {
  tracks: () => list().map(toTrack),
  track: id => { const m = (draft && draft.id === id) ? draft : list().find(x => x.id === id); return m ? toTrack(m) : null; }
};

// ---------------- состояние редактора ----------------
let map, undo = [], redo = [], tool = 'road', decor = 'pine', selected = -1;
let scene, camera, renderer, root, marks, ground, built, running = false, raf = 0;
const view = { yaw:0, pitch:1.0, dist:330, target:null };
let press = null, longTimer = 0, rebuildTimer = 0;
const pointers = new Map();

function remember() { undo.push(JSON.stringify(map)); if (undo.length > 60) undo.shift(); redo = []; }
function history(from, to) { if (!from.length) return; to.push(JSON.stringify(map)); map = JSON.parse(from.pop()); selected = -1; syncPanel(); rebuild(); }

const css = `#me{position:fixed;inset:0;z-index:120;display:none;background:#0b1120;color:#e5e7eb;font:14px Inter,Arial,sans-serif}
#me.open{display:grid;grid-template-rows:auto 1fr;grid-template-columns:1fr 300px}
#me-top{grid-column:1/3;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;background:#111827;border-bottom:1px solid #334155}
#me button,#me select,#me input[type=text]{background:#1f2a3d;color:#fff;border:1px solid #475569;border-radius:8px;padding:8px 10px;font:inherit}
#me button{cursor:pointer}#me button.on{background:#ea580c;border-color:#fb923c}#me button.go{background:#16a34a;border-color:#4ade80}
#me-stage{position:relative;min-width:0;min-height:0}#me-view{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
#me-side{overflow:auto;padding:10px 12px;background:#111827;border-left:1px solid #334155}
#me-side label{display:block;margin:10px 0 4px;color:#94a3b8;font-size:12px}#me-side select,#me-side input{width:100%;box-sizing:border-box}
#me-hint{position:absolute;left:10px;bottom:10px;right:10px;font-size:12px;background:rgba(2,6,15,.72);padding:7px 10px;border-radius:8px;pointer-events:none}
#me-status{margin-left:auto;color:#86efac;font-size:12px}
#me-menu{position:fixed;z-index:130;display:none;flex-direction:column;gap:4px;padding:6px;background:#0f172a;border:1px solid #64748b;border-radius:10px;box-shadow:0 10px 30px #0009}
.me-map{display:flex;gap:4px;margin-top:4px}.me-map button:first-child{flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:760px){#me.open{grid-template-columns:1fr;grid-template-rows:auto 1fr 42%}#me-top{grid-column:1}#me-side{border-left:0;border-top:1px solid #334155}}`;

function ui() {
  if ($('me')) return;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'me';
  const opts = o => Object.entries(o).map(([k,v]) => `<option value="${k}">${v.name || v}</option>`).join('');
  el.innerHTML = `<div id="me-top">
    <button id="me-back">← В меню</button>
    <button data-tool="road">🛣️ Дорога</button><button data-tool="decor">🌲 Декорации</button><button data-tool="erase">🧽 Ластик</button>
    <button id="me-undo" title="Отменить">↶</button><button id="me-redo" title="Повторить">↷</button><button id="me-top-view">Вид сверху</button>
    <button id="me-drive" class="go">▶ Проехать</button><span id="me-status"></span></div>
    <div id="me-stage"><canvas id="me-view"></canvas><div id="me-hint"></div></div>
    <aside id="me-side">
      <label>Название</label><input id="me-name" type="text" maxlength="40">
      <label>Местность</label><select id="me-theme">${opts(S.THEMES)}</select>
      <label>Покрытие дороги</label><select id="me-road">${opts(S.ROADS)}</select>
      <label>Ширина дороги: <b id="me-width-v"></b></label><input id="me-width" type="range" min="8" max="28" step="1">
      <label>Деревья по краям: <b id="me-trees-v"></b></label><input id="me-trees" type="range" min="0" max="2" step=".1">
      <label><input id="me-mountains" type="checkbox" style="width:auto"> Горы на горизонте</label>
      <div id="me-point"><label>Высота выбранной точки: <b id="me-height-v"></b></label><input id="me-height" type="range" min="-12" max="40" step=".5"></div>
      <div id="me-decor"><label>Что ставить</label><select id="me-decor-type">${opts(S.DECOR)}</select></div>
      <label>Карта</label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
        <button id="me-save" class="go">💾 В игру</button><button id="me-new">Новая</button>
        <button id="me-export">⬇ На компьютер</button><button id="me-import">⬆ Загрузить</button>
        <button id="me-reverse">⇄ Направление</button><button id="me-decorate">✨ Украсить</button>
      </div>
      <input id="me-file" type="file" accept=".json,application/json" hidden>
      <label>Мои карты (видны только вам, на этом устройстве)</label><div id="me-maps"></div>
    </aside><div id="me-menu"></div>`;
  document.body.appendChild(el);

  el.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; selected = -1; syncPanel(); drawMarks(); });
  $('me-back').onclick = close;
  $('me-undo').onclick = () => history(undo, redo);
  $('me-redo').onclick = () => history(redo, undo);
  $('me-top-view').onclick = () => { view.yaw = 0; view.pitch = 1.53; frame(); };
  $('me-drive').onclick = drive;
  const change = (id, ev, fn) => $(id).addEventListener(ev, e => fn(e.target));
  change('me-name','change', t => { remember(); map.name = t.value.replace(/[<>&"'`]/g,'') || 'Без названия'; });
  change('me-theme','change', t => { remember(); map.theme = t.value; rebuild(); });
  change('me-road','change', t => { remember(); map.road = t.value; rebuild(); });
  change('me-width','change', t => { remember(); map.width = +t.value; syncPanel(); rebuild(); });
  change('me-trees','change', t => { remember(); map.trees = +t.value; syncPanel(); rebuild(); });
  change('me-mountains','change', t => { remember(); map.mountains = t.checked; rebuild(); });
  change('me-height','change', t => { if (selected < 0) return; remember(); map.points[selected][1] = +t.value; syncPanel(); rebuild(); });
  change('me-decor-type','change', t => { decor = t.value; });
  $('me-save').onclick = save;
  $('me-new').onclick = () => { remember(); map = sample(); selected = -1; syncPanel(); rebuild(); frame(); };
  $('me-export').onclick = exportFile;
  $('me-import').onclick = () => $('me-file').click();
  $('me-file').onchange = importFile;
  $('me-reverse').onclick = () => {
    remember(); const flip = v => +((1 - v) % 1).toFixed(4);
    map.points = [map.points[0], ...map.points.slice(1).reverse()];
    map.startT = flip(map.startT); map.spawnT = flip(map.spawnT); map.checkpoints = map.checkpoints.map(flip); selected = -1; rebuild();
  };
  $('me-decorate').onclick = decorate;

  const cv = $('me-view');
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); view.dist = Math.max(25, Math.min(900, view.dist * (1 + Math.sign(e.deltaY) * .1))); }, { passive:false });
  window.addEventListener('keydown', e => {
    if (!running || ['INPUT','SELECT'].includes(e.target.tagName)) return;
    e.stopImmediatePropagation();
    const step = view.dist * .04, s = Math.sin(view.yaw), c = Math.cos(view.yaw);
    const pan = { KeyW:[-s,-c], KeyS:[s,c], KeyA:[-c,s], KeyD:[c,-s] }[e.code];
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); history(undo, redo); }
    else if (pan) { view.target.x += pan[0]*step; view.target.z += pan[1]*step; }
    else if (e.code === 'KeyQ') view.yaw += .1;
    else if (e.code === 'KeyE') view.yaw -= .1;
    else if ((e.code === 'Delete' || e.code === 'Backspace') && selected >= 0) removePoint(selected);
    else if (e.code === 'Escape') hideMenu();
  }, true);
  window.addEventListener('resize', resize);
}

function syncPanel() {
  $('me-name').value = map.name; $('me-theme').value = map.theme; $('me-road').value = map.road;
  $('me-width').value = map.width; $('me-width-v').textContent = map.width + ' м';
  $('me-trees').value = map.trees; $('me-trees-v').textContent = map.trees.toFixed(1);
  $('me-mountains').checked = map.mountains;
  $('me-point').style.display = selected >= 0 ? '' : 'none';
  if (selected >= 0) { $('me-height').value = map.points[selected][1]; $('me-height-v').textContent = map.points[selected][1] + ' м'; }
  $('me-decor').style.display = tool === 'decor' ? '' : 'none';
  document.querySelectorAll('#me [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
  $('me-hint').textContent = {
    road:'ЛКМ: добавить или перетащить точку дороги. ПКМ по трассе (или долгое нажатие): старт-финиш, контрольная точка, спавн. Тяните ПКМ — вращение, колесо — масштаб, WASD — движение.',
    decor:'ЛКМ по земле: поставить выбранный объект. ПКМ по объекту: повернуть, увеличить, удалить.',
    erase:'Нажмите на точку, метку или объект, чтобы удалить.'
  }[tool];
  const box = $('me-maps'); box.textContent = '';
  for (const m of list()) {
    const row = document.createElement('div'); row.className = 'me-map';
    const open = document.createElement('button'); open.textContent = m.name; open.onclick = () => { remember(); map = clone(m); selected = -1; syncPanel(); rebuild(); frame(); };
    const del = document.createElement('button'); del.textContent = '🗑'; del.onclick = () => { if (confirm('Удалить карту «' + m.name + '»?')) { store(list().filter(x => x.id !== m.id)); syncPanel(); } };
    row.append(open, del); box.append(row);
  }
  if (!box.children.length) box.textContent = 'Пока нет сохранённых карт.';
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
  reader.onload = () => { try { const m = clean(JSON.parse(reader.result)); remember(); map = m; selected = -1; syncPanel(); rebuild(); frame(); status('Карта загружена'); } catch (err) { status('Ошибка: ' + err.message); } };
  reader.readAsText(file);
}
function drive() {
  if (typeof Multiplayer !== 'undefined' && Multiplayer.room) return status('Сначала выйдите из сетевой комнаты');
  draft = clone(map); close();
  Save.trackId = map.id; raceCfg.practice = false; raceCfg.laps = 3; raceCfg.diff = 'medium'; raceCfg.weather = 'clear';
  Game.launchRace();
}

// ---------------- сцена ----------------
const curveOf = () => new THREE.CatmullRomCurve3(map.points.map(p => new THREE.Vector3(...p)), true, 'catmullrom', .5);
const at = t => curveOf().getPointAt(((t % 1) + 1) % 1);
function nearestT(p) {
  const c = curveOf(); let best = 0, d = Infinity;
  for (let i=0;i<600;i++) { const q = c.getPointAt(i/600), k = (q.x-p.x)**2 + (q.z-p.z)**2; if (k < d) { d = k; best = i/600; } }
  return { t:best, dist:Math.sqrt(d) };
}
function rebuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    root.traverse(o => { if (o.geometry && !o.isInstancedMesh && !o.isSprite) o.geometry.dispose(); });
    while (root.children.length) root.remove(root.children[0]);
    built = buildTrack(toTrack(map), root);
    activeTrack = built;
    const th = S.THEMES[map.theme];
    scene.background = new THREE.Color(th.sky);
    drawMarks();
    status('Длина ' + (built.length/1000).toFixed(2) + ' км, контрольных точек: ' + map.checkpoints.length);
  }, 30);
}
function label(text, color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = color; g.beginPath(); g.arc(64,64,58,0,7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 62px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text,64,68);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(c), depthTest:false })); s.renderOrder = 10; return s;
}
function drawMarks() {
  if (!marks) return;
  while (marks.children.length) marks.remove(marks.children[0]);
  const add = (text,color,pos,data,h) => { const s = label(text,color); s.position.copy(pos); s.position.y += h; s.userData = data; marks.add(s); };
  if (tool !== 'decor') map.points.forEach((p,i) => add(String(i+1), i === selected ? '#16a34a' : '#ea580c', new THREE.Vector3(...p), { kind:'point', i }, 2));
  add('🏁', '#dc2626', at(map.startT), { kind:'start' }, 9);
  add('S', '#7c3aed', at(map.spawnT), { kind:'spawn' }, 6);
  map.checkpoints.forEach((t,i) => add('К', '#0284c7', at(t), { kind:'checkpoint', i }, 8));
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
  marks.children.forEach(s => s.scale.set(k,k,1));
  renderer.render(scene, camera);
}

// ---------------- мышь и касания ----------------
function ray(e) {
  const r = $('me-view').getBoundingClientRect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1, -(e.clientY-r.top)/r.height*2+1), camera); return rc;
}
function groundPoint(e, y=0) { const p = new THREE.Vector3(); return ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0), -y), p) ? p : null; }
// Метка или объект под курсором
function pick(e) {
  const r = $('me-view').getBoundingClientRect(), v = new THREE.Vector3();
  const screen = p => { v.copy(p).project(camera); return Math.hypot((v.x+1)/2*r.width - (e.clientX-r.left), (1-v.y)/2*r.height - (e.clientY-r.top)); };
  let best = null, d = 20;
  for (const s of marks.children) { const k = screen(s.position); if (k < d) { d = k; best = s.userData; } }
  if (best) return best;
  d = 24;
  map.decorations.forEach((o,i) => { const k = screen(new THREE.Vector3(o.x, built.groundY(o.x,o.z)+1.5, o.z)); if (k < d) { d = k; best = { kind:'decor', i }; } });
  return best;
}
function removePoint(i) {
  if (map.points.length <= 4) return status('В трассе должно быть хотя бы 4 точки');
  remember(); map.points.splice(i,1); selected = -1; syncPanel(); rebuild();
}
function erase(hit) {
  if (!hit) return;
  if (hit.kind === 'point') return removePoint(hit.i);
  if (hit.kind === 'checkpoint') { remember(); map.checkpoints.splice(hit.i,1); }
  else if (hit.kind === 'decor') { remember(); map.decorations.splice(hit.i,1); }
  else return status('Старт-финиш и спавн не удаляются, их можно только переставить');
  rebuild();
}
function addPoint(p) {
  if (map.points.length >= 80) return status('Не больше 80 точек');
  // Вставляем в тот участок, который ближе всего к нажатию
  let best = 0, d = Infinity;
  map.points.forEach((a,i) => {
    const b = map.points[(i+1)%map.points.length], dx = b[0]-a[0], dz = b[2]-a[2];
    const u = Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[2])*dz)/(dx*dx+dz*dz||1)));
    const k = Math.hypot(a[0]+dx*u-p.x, a[2]+dz*u-p.z); if (k < d) { d = k; best = i; }
  });
  const y = (map.points[best][1] + map.points[(best+1)%map.points.length][1]) / 2;
  remember();
  // Метки остаются на своих местах дороги
  const where = [map.startT, map.spawnT, ...map.checkpoints].map(at);
  map.points.splice(best+1, 0, [+p.x.toFixed(1), +y.toFixed(1), +p.z.toFixed(1)]);
  const t = where.map(w => nearestT(w).t);
  map.startT = t[0]; map.spawnT = t[1]; map.checkpoints = t.slice(2);
  selected = best+1; syncPanel(); rebuild();
}
const hideMenu = () => { const m = $('me-menu'); if (m) m.style.display = 'none'; };
function menu(e) {
  const hit = pick(e), p = groundPoint(e), items = [];
  const on = p ? nearestT(p) : null;
  if (hit?.kind === 'decor') {
    const o = map.decorations[hit.i];
    items.push(['↻ Повернуть', () => o.rot = (o.rot + Math.PI/8) % (Math.PI*2)], ['＋ Больше', () => o.scale = Math.min(3, o.scale*1.25)],
      ['－ Меньше', () => o.scale = Math.max(.4, o.scale/1.25)], ['🗑 Удалить', () => map.decorations.splice(hit.i,1)]);
  } else if (hit?.kind === 'checkpoint') items.push(['🗑 Убрать контрольную точку', () => map.checkpoints.splice(hit.i,1)]);
  else if (hit?.kind === 'point') items.push(['🗑 Удалить точку дороги', () => { if (map.points.length > 4) { map.points.splice(hit.i,1); selected = -1; } }]);
  if (on && on.dist < map.width * 1.2) items.push(
    ['🚩 Контрольная точка', () => { if (map.checkpoints.length < 20) map.checkpoints.push(on.t); }],
    ['🏁 Старт-финиш', () => { map.startT = on.t; map.spawnT = (on.t + .985) % 1; }],
    ['🚗 Спавн здесь', () => map.spawnT = on.t]);
  if (!items.length) return hideMenu();
  const m = $('me-menu'); m.textContent = '';
  for (const [text, fn] of items) { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { remember(); fn(); hideMenu(); syncPanel(); rebuild(); }; m.append(b); }
  m.style.display = 'flex';
  m.style.left = Math.min(e.clientX, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = Math.min(e.clientY, innerHeight - m.offsetHeight - 8) + 'px';
}
function down(e) {
  hideMenu(); $('me-view').setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x:e.clientX, y:e.clientY });
  clearTimeout(longTimer);
  if (pointers.size > 1) { press = { pinch:true }; return; }
  press = { x:e.clientX, y:e.clientY, lx:e.clientX, ly:e.clientY, button:e.button, moved:false, hit:pick(e) };
  if (e.pointerType === 'touch') longTimer = setTimeout(() => { if (press && !press.moved) { press.done = true; menu(e); } }, 550);
}
function move(e) {
  const old = pointers.get(e.pointerId);
  if (!old || !press) return;
  if (press.pinch) {
    const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)?.[1];
    if (other) view.dist = Math.max(25, Math.min(900, view.dist * (Math.hypot(old.x-other.x,old.y-other.y) / Math.max(1,Math.hypot(e.clientX-other.x,e.clientY-other.y)))));
    pointers.set(e.pointerId, { x:e.clientX, y:e.clientY }); return;
  }
  const dx = e.clientX - press.lx, dy = e.clientY - press.ly; press.lx = e.clientX; press.ly = e.clientY;
  if (!press.moved && Math.hypot(e.clientX-press.x, e.clientY-press.y) < 6) return;
  const first = !press.moved; press.moved = true; clearTimeout(longTimer);
  if (press.button === 0 && tool === 'road' && press.hit && press.hit.kind !== 'decor') {
    const h = press.hit, y = h.kind === 'point' ? map.points[h.i][1] : 0, p = groundPoint(e, y);
    if (!p) return;
    if (first) remember();
    if (h.kind === 'point') { map.points[h.i] = [+Math.max(-450,Math.min(450,p.x)).toFixed(1), y, +Math.max(-450,Math.min(450,p.z)).toFixed(1)]; selected = h.i; }
    else if (h.kind === 'start') map.startT = nearestT(p).t;
    else if (h.kind === 'spawn') map.spawnT = nearestT(p).t;
    else map.checkpoints[h.i] = nearestT(p).t;
    drawMarks();
  } else {
    if (press.button === 1 || e.shiftKey) {
      const k = view.dist * .0016, s = Math.sin(view.yaw), c = Math.cos(view.yaw);
      view.target.x -= (dx*c + dy*s)*k; view.target.z -= (-dx*s + dy*c)*k;
    } else { view.yaw -= dx*.007; view.pitch = Math.max(.15, Math.min(1.53, view.pitch + dy*.007)); }
  }
}
function up(e) {
  pointers.delete(e.pointerId); clearTimeout(longTimer);
  const p = press;
  if (!p) return;
  if (p.pinch) { if (!pointers.size) press = null; return; }
  press = null;
  if (e.type === 'pointercancel' || p.done) return;
  if (p.moved) { if (p.button === 0 && p.hit && tool === 'road') { syncPanel(); rebuild(); } return; }
  if (p.button === 2) return menu(e);
  if (p.button !== 0) return;
  if (tool === 'erase') return erase(p.hit);
  const g = groundPoint(e);
  if (tool === 'road') {
    if (p.hit?.kind === 'point') { selected = p.hit.i; syncPanel(); drawMarks(); }
    else if (!p.hit && g) addPoint(g);
  } else if (g) {
    if (map.decorations.length >= 600) return status('Не больше 600 объектов');
    remember(); map.decorations.push({ type:decor, x:+g.x.toFixed(1), z:+g.z.toFixed(1), rot:+(Math.random()*6.28).toFixed(2), scale:1 });
    if (['stand','billboard','tent','ramp','barrier','house'].includes(decor)) { const n = nearestT(g), q = at(n.t); map.decorations.at(-1).rot = Math.atan2(q.x-g.x, q.z-g.z); }
    rebuild();
  }
}
// Расставляет трибуны, щиты, флаги и шины вдоль трассы
function decorate() {
  remember();
  const c = curveOf(), len = c.getLength(), rnd = S.random(Date.now());
  const place = (type, t, side, dist) => {
    const u = ((t % 1) + 1) % 1, p = c.getPointAt(u), tan = c.getTangentAt(u);
    const x = p.x - tan.z*side*dist, z = p.z + tan.x*side*dist;
    if (nearestT({x,z}).dist < map.width*.5 + 3 || map.decorations.length >= 600) return;
    map.decorations.push({ type, x:+x.toFixed(1), z:+z.toFixed(1), rot:+Math.atan2(p.x-x, p.z-z).toFixed(2), scale:1 });
  };
  const w = map.width*.5;
  place('stand', map.startT + 25/len, 1, w+13); place('stand', map.startT + 25/len, -1, w+13);
  for (const s of [-1,1]) for (let i=0;i<4;i++) place('flag', map.startT - (8+i*7)/len, s, w+4);
  for (let d=60; d<len; d+=90) { const t = map.startT + d/len, s = rnd()<.5?-1:1;
    place(['billboard','tires','tent','hay','lamp','rock'][(rnd()*6)|0], t, s, w+6+rnd()*4); place('bush', t + 30/len, -s, w+5+rnd()*5); }
  rebuild();
}

function init() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, 1, 2500);
  renderer = new THREE.WebGLRenderer({ canvas:$('me-view'), antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, .95));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-80,160,90); scene.add(sun);
  root = new THREE.Group(); marks = new THREE.Group(); scene.add(root, marks);
}
function open() {
  ui(); $('me').classList.add('open');
  if (!renderer) init();
  map = map || clone(draft || list()[0] || sample());
  running = true; resize(); syncPanel(); frame(); rebuild(); cancelAnimationFrame(raf); loop();
}
function close() { running = false; cancelAnimationFrame(raf); hideMenu(); $('me')?.classList.remove('open'); }

window.TrackEditor = { open, close };
})();
