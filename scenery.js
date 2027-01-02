/* Apex Racing: темы, покрытия, деревья, горы и декорации. */
window.ApexScenery = (() => {
  const THEMES = {
    forest: { name:'Лес', sky:0x6ba2d9, fog:0x8bb8de, ground:'#3d6b2f', trees:['pine','oak','pine','birch'], rock:'#6f7468', low:'#35582f', snow:.72 },
    autumn: { name:'Осень', sky:0x93b4d1, fog:0xc9b79c, ground:'#7a6a32', trees:['autumn','autumn','pine','birch'], rock:'#7a6d62', low:'#8a5a26', snow:.8 },
    winter: { name:'Зима', sky:0xa9c4dd, fog:0xcfdcea, ground:'#dfe8ef', trees:['snowpine','snowpine','snowpine','dead'], rock:'#7d8898', low:'#c7d3de', snow:.30 },
    desert: { name:'Пустыня', sky:0xf0b56b, fog:0xe9c18b, ground:'#b8945a', trees:['cactus','cactus','dead','palm'], rock:'#a6643c', low:'#c29255', snow:2 },
    sakura: { name:'Сакура', sky:0x9fc6ee, fog:0xe8d4e2, ground:'#5c8a45', trees:['sakura','sakura','oak','pine'], rock:'#707a86', low:'#4d7a48', snow:.6 },
    coast: { name:'Побережье на закате', sky:0xf29e76, fog:0xeec0a6, ground:'#8f9a4e', trees:['palm','palm','oak'], rock:'#8a6a60', low:'#5f7040', snow:2 },
    night: { name:'Ночной город', sky:0x111827, fog:0x334155, ground:'#202b38', trees:['pine','oak'], rock:'#2a3345', low:'#1b2436', snow:.85 }
  };
  const ROADS = {
    asphalt: { name:'Асфальт', grip:1.0, base:'#3a3d42', speck:['#2c2f34','#4a4d53'], lines:'#f1f5f9' },
    concrete:{ name:'Бетон', grip:.96, base:'#8d9096', speck:['#7c7f85','#9ea1a7'], lines:'#facc15', slabs:true },
    gravel:  { name:'Гравий', grip:.80, base:'#857c70', speck:['#5f584f','#b3aa9c'], stones:true },
    dirt:    { name:'Грунт', grip:.74, base:'#7a5534', speck:['#5c3d22','#976f49'], ruts:true },
    sand:    { name:'Песок', grip:.68, base:'#cfa968', speck:['#b98f4f','#e3c184'], ruts:true },
    snow:    { name:'Снег', grip:.58, base:'#e6edf4', speck:['#cbd7e3','#ffffff'], ruts:true },
    ice:     { name:'Лёд', grip:.45, base:'#a9d3ea', speck:['#8cbfdc','#dff2fb'] },
    neon:    { name:'Неон', grip:1.0, base:'#15161f', speck:['#0d0e15','#22242f'], lines:'#22d3ee', glow:true }
  };
  const DECOR = { pine:'Ель', oak:'Дуб', birch:'Берёза', autumn:'Осеннее дерево', sakura:'Сакура', palm:'Пальма', cactus:'Кактус', bush:'Куст',
    rock:'Камень', tires:'Стопка шин', cone:'Конус', barrier:'Бетонный блок', hay:'Тюк сена', flag:'Флаг', lamp:'Фонарь', billboard:'Рекламный щит',
    tent:'Шатёр', stand:'Трибуна', house:'Домик', ramp:'Горка',
    skyscraper:'Небоскрёб', office:'Офисный центр', apartment:'Жилой дом', shop:'Магазин с вывеской', garage:'Боксы', tower:'Башня судей',
    crane:'Стройкран', container:'Контейнеры', arch:'Арка над дорогой', fence:'Забор', fountain:'Фонтан', windmill:'Ветряк', neon:'Неоновая вывеска' };
  const CATEGORIES = {
    'Здания': ['skyscraper','office','apartment','house','shop','garage','tower','stand'],
    'Природа': ['pine','oak','birch','autumn','sakura','palm','cactus','bush','rock'],
    'Разное': ['billboard','neon','arch','fence','lamp','flag','tent','fountain','windmill','crane','container','tires','cone','barrier','hay','ramp']
  };
  // Препятствия и элементы, которые ставятся только на дорогу
  const ROAD_PROPS = { cone:'Конус', tires:'Шины', barrier:'Бетонный блок', hay:'Тюк сена', ramp:'Трамплин', gap:'Прыжок через яму', boost:'Ускоритель', oil:'Масло', bump:'Лежачий полицейский' };

  function random(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const noise = (x, z) => Math.sin(x*1.7+z*.9)*.5 + Math.sin(x*3.9-z*3.1)*.3 + Math.sin(x*8.3+z*7.7)*.2;

  // ---------- склейка частей модели с цветом в вершинах ----------
  function builder() {
    const pos = [], col = [], gpos = [], gcol = [];
    return {
      // светящаяся деталь (окно, вывеска): рисуется без теней
      glow(w,h,l,color,x,y,z,ry=0) {
        const g = new THREE.BoxGeometry(w,h,l).toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z));
        const p = g.attributes.position, c = new THREE.Color(color);
        for (let i=0;i<p.count;i++) { gpos.push(p.getX(i),p.getY(i),p.getZ(i)); gcol.push(c.r,c.g,c.b); }
      },
      add(geo, color, x=0, y=0, z=0, o={}) {
        const g = geo.index ? geo.toNonIndexed() : geo;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x,y,z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx||0,o.ry||0,o.rz||0,'YXZ')), new THREE.Vector3(o.sx||1,o.sy||1,o.sz||1));
        g.applyMatrix4(m);
        const p = g.attributes.position, base = new THREE.Color(color), c = new THREE.Color();
        for (let i=0;i<p.count;i++) {
          if (i%3===0) { c.copy(base); const k = o.vary ?? .07; c.offsetHSL(0,0,noise(p.getX(i)*2.3,p.getZ(i)*2.3+p.getY(i))*k); }
          pos.push(p.getX(i),p.getY(i),p.getZ(i)); col.push(c.r,c.g,c.b);
        }
      },
      geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col,3));
        g.computeVertexNormals();
        if (gpos.length) { const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(gpos,3)); w.setAttribute('color', new THREE.Float32BufferAttribute(gcol,3)); g.userData.glow = w; }
        return g;
      }
    };
  }
  function lumpy(r, detail, amount, seed) {
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position;
    for (let i=0;i<p.count;i++) { const x=p.getX(i), y=p.getY(i), z=p.getZ(i), k = 1 + noise(x*1.3+seed, z*1.3+y*1.7)*amount; p.setXYZ(i,x*k,y*k,z*k); }
    return g;
  }
  const cyl = (a,b,h,s=7) => new THREE.CylinderGeometry(a,b,h,s);
  const bx = (x,y,z) => new THREE.BoxGeometry(x,y,z);

  const cache = {};
  function geometry(type) {
    if (cache[type]) return cache[type];
    const b = builder();
    const crown = (colors) => {
      b.add(cyl(.26,.52,3.6), '#6b4a2f', 0,1.8,0);
      for (const [x,y,z,rz] of [[.7,3.3,.1,-.75],[-.65,3.0,-.2,.7]]) b.add(cyl(.09,.18,1.8,5), '#6b4a2f', x,y,z,{rz});
      [[0,5.4,0,2.1],[1.4,4.5,.3,1.35],[-1.35,4.3,-.2,1.45],[.2,4.4,1.35,1.3],[-.2,4.7,-1.35,1.35],[.3,6.7,.1,1.25]]
        .forEach(([x,y,z,r],i) => b.add(lumpy(r,1,.22,i), colors[i%colors.length], x,y,z,{sy:.85}));
    };
    if (type==='pine' || type==='snowpine') {
      b.add(cyl(.18,.46,2.6), '#5a3d26', 0,1.3,0);
      for (let i=0;i<6;i++) {
        const r = 2.5 - i*.36, y = 2.4 + i*1.05, g = new THREE.ConeGeometry(r, 1.9, 11, 1, true), p = g.attributes.position;
        for (let j=0;j<p.count;j++) if (p.getY(j)<0) { const k = j%2 ? 1.14 : .78; p.setXYZ(j,p.getX(j)*k,p.getY(j)-(j%2?.28:0),p.getZ(j)*k); }
        b.add(g, ['#1f4a2a','#275a31','#2f6a38'][i%3], 0,y,0,{ry:i*.7});
        if (type==='snowpine') b.add(new THREE.ConeGeometry(r*.66,1.05,11,1,true), '#eef5fb', 0,y+.52,0,{ry:i*.7,vary:.02});
      }
    } else if (type==='oak') crown(['#3f7d33','#4c8f39','#34702d']);
    else if (type==='autumn') crown(['#d9731f','#c2411c','#e8a829','#a83a1e']);
    else if (type==='sakura') crown(['#f4a6c6','#f9c4da','#ec8bb4']);
    else if (type==='birch') {
      b.add(cyl(.16,.3,5.2), '#e8e6df', 0,2.6,0,{vary:.02});
      for (let i=0;i<7;i++) b.add(cyl(.27-i*.016,.275-i*.016,.09,7), '#33302c', 0,.6+i*.62,0);
      [[0,5.9,0,1.35],[.6,4.8,.2,1.0],[-.6,4.5,-.2,.95],[0,7.0,0,.85]].forEach(([x,y,z,r],i) => b.add(lumpy(r,1,.25,i+4), ['#8fbf3f','#a4cc4a'][i%2], x,y,z,{sy:1.15}));
    } else if (type==='dead') {
      b.add(cyl(.12,.38,4.2,6), '#6a5a4c', 0,2.1,0);
      [[.7,3.4,0,-.8],[-.6,3.9,.2,.75],[.1,4.6,-.4,.2]].forEach(([x,y,z,rz]) => b.add(cyl(.04,.13,1.8,5), '#6a5a4c', x,y,z,{rz,rx:z}));
    } else if (type==='palm') {
      let x=0;
      for (let i=0;i<7;i++) { b.add(cyl(.22,.3,1.05), i%2?'#8a6a40':'#7a5b36', x,.5+i*.95,0,{rz:-i*.035}); x += i*.06; }
      for (let i=0;i<9;i++) {
        const a = i/9*Math.PI*2;
        for (let s=0;s<4;s++) { const d = .6+s*.85, g = bx(1.0,.07,.85-s*.18);
          b.add(g, s%2?'#3f8f3a':'#358032', x+Math.cos(a)*d, 7.15-s*s*.17+.15, Math.sin(a)*d, {ry:-a, rz:-s*.22}); }
      }
      for (let i=0;i<3;i++) b.add(new THREE.SphereGeometry(.24,7,6), '#6b4423', x+Math.cos(i*2.1)*.35, 6.75, Math.sin(i*2.1)*.35);
    } else if (type==='cactus') {
      const limb = (x,y,h) => { b.add(cyl(.38,.4,h,9), '#3f8f4f', x,y,0); b.add(new THREE.SphereGeometry(.38,9,6), '#4ba05b', x,y+h/2,0); };
      limb(0,2,4); limb(1.15,2.9,1.6); limb(-1.1,3.3,1.3);
      b.add(bx(1.0,.5,.5), '#3f8f4f', .6,2.2,0); b.add(bx(1.0,.5,.5), '#3f8f4f', -.6,2.75,0);
    } else if (type==='bush') {
      [[0,.6,0,.9],[.8,.45,.2,.65],[-.75,.4,-.15,.6]].forEach(([x,y,z,r],i) => b.add(lumpy(r,1,.28,i+9), ['#467a35','#55903f'][i%2], x,y,z));
    } else if (type==='rock') {
      b.add(lumpy(1.5,1,.38,2), '#7c7f83', 0,.7,0,{sy:.7,vary:.12}); b.add(lumpy(.75,1,.4,5), '#6d7075', 1.35,.35,.5,{vary:.12});
    } else if (type==='tires') {
      for (const [x,z,n] of [[0,0,4],[1.15,.15,3],[-1.1,-.1,2]]) for (let i=0;i<n;i++) b.add(new THREE.TorusGeometry(.38,.18,8,16), i===n-1?'#d62828':'#1c1c1f', x,.18+i*.35,z,{rx:Math.PI/2,vary:.02});
    } else if (type==='cone') {
      b.add(bx(.9,.1,.9), '#222226', 0,.05,0); b.add(new THREE.ConeGeometry(.36,1.15,12), '#f97316', 0,.66,0); b.add(cyl(.19,.25,.22,12), '#f8fafc', 0,.62,0);
    } else if (type==='barrier') {
      b.add(bx(3,.45,.9), '#a9adb3', 0,.22,0); b.add(bx(3,.7,.45), '#c2c5ca', 0,.75,0);
      for (let i=-1;i<=1;i++) b.add(bx(.5,.42,.48), '#dc2626', i,.82,0);
    } else if (type==='hay') {
      for (const [x,y] of [[-.85,.6],[.85,.6],[0,1.75]]) { b.add(cyl(.6,.6,1.4,14), '#d8b04a', x,y,0,{rx:Math.PI/2,vary:.12}); b.add(cyl(.62,.62,.12,14), '#a87f2c', x,y,0,{rx:Math.PI/2}); }
    } else if (type==='flag') {
      b.add(cyl(.08,.1,6,8), '#d1d5db', 0,3,0);
      for (let i=0;i<5;i++) for (let j=0;j<3;j++) b.add(bx(.46,.42,.05), (i+j)%2?'#111114':'#f8fafc', .32+i*.46, 5.75-j*.42, Math.sin(i*1.3)*.12, {vary:0});
    } else if (type==='lamp') {
      b.add(cyl(.12,.2,7,8), '#374151', 0,3.5,0); b.add(bx(1.8,.15,.18), '#374151', .8,6.95,0); b.add(bx(.7,.22,.45), '#fff3b0', 1.55,6.8,0,{vary:0});
    } else if (type==='billboard') {
      for (const x of [-2.8,2.8]) b.add(cyl(.16,.16,3.4,8), '#4b5563', x,1.7,0);
      b.add(bx(7.4,2.9,.25), '#111827', 0,4.5,0); b.add(bx(6.9,.75,.32), '#ef4444', 0,5.2,0); b.add(bx(6.9,.35,.32), '#f8fafc', 0,4.45,0); b.add(bx(4.2,.55,.32), '#f97316', -1.1,3.75,0);
    } else if (type==='tent') {
      for (const x of [-2,2]) for (const z of [-2,2]) b.add(cyl(.08,.08,2.6,6), '#d1d5db', x,1.3,z);
      b.add(new THREE.ConeGeometry(3.3,1.6,4), '#2563eb', 0,3.4,0,{ry:Math.PI/4}); b.add(bx(4.4,.4,4.4), '#f8fafc', 0,2.55,0); b.add(bx(2.6,1,.9), '#dc2626', 0,.5,1.4);
    } else if (type==='stand') {
      const rnd = random(77), shirts = ['#ef4444','#3b82f6','#facc15','#22c55e','#f97316','#f8fafc','#a855f7'];
      for (let r=0;r<5;r++) {
        const h = .9+r*.85, z = -r*1.5; b.add(bx(18,h,1.5), r%2?'#6b7280':'#7f8794', 0,h/2,z);
        for (let i=0;i<18;i++) if (rnd()>.22) { const x=-8.5+i+rnd()*.25; b.add(cyl(.2,.28,.65,7), shirts[(rnd()*7)|0], x,h+.33,z); b.add(new THREE.SphereGeometry(.2,7,6), '#f1c27d', x,h+.88,z); }
      }
      for (const x of [-9,0,9]) b.add(cyl(.14,.14,7.6,8), '#d1d5db', x,3.8,-6.8);
      b.add(bx(19,.25,8), '#dc2626', 0,7.6,-3.2,{rx:.06});
    } else if (type==='house') {
      b.add(bx(6,3.6,5), '#e7d8c3', 0,1.8,0); b.add(new THREE.ConeGeometry(4.9,2.6,4), '#a8432f', 0,4.9,0,{ry:Math.PI/4});
      b.add(bx(1.1,2.1,.1), '#6b4226', 0,1.05,2.52); for (const x of [-1.9,1.9]) b.add(bx(1.2,1.1,.1), '#7dd3fc', x,2.1,2.52);
      b.add(bx(.7,1.6,.7), '#8b3a2a', 1.6,5,-.8);
    } else if (type==='skyscraper' || type==='office' || type==='apartment') {
      const [w,h,d,body,floor,cols,lit] = { skyscraper:[10,44,10,'#1f3350',2.6,4,['#bfe3ff','#7dd3fc','#fef3c7','#16263f']],
        office:[16,20,11,'#5b6675',3.2,6,['#fde68a','#fff7d6','#334155','#93c5fd']], apartment:[12,15,9,'#b5654a',2.9,4,['#fde68a','#fbbf24','#3b2a25','#3b2a25']] }[type];
      const rnd = random(type.length*97);
      b.add(bx(w,h,d), body, 0,h/2,0,{vary:.03}); b.add(bx(w+.5,.5,d+.5), '#2b3440', 0,h+.25,0); b.add(bx(w*.35,1.6,d*.35), '#475569', w*.2,h+1.3,0);
      if (type==='skyscraper') { b.add(cyl(.12,.2,7,6), '#9ca3af', -w*.2,h+4,0); b.glow(.5,.5,.5,'#ff3b3b', -w*.2,h+7.6,0); }
      for (let y=2.2; y<h-1; y+=floor) for (let face=0; face<4; face++) {
        const span = face%2 ? d : w, n = face%2 ? Math.max(2, cols-2) : cols, ry = face*Math.PI/2, off = (face%2 ? w : d)/2 + .04;
        for (let i=0;i<n;i++) { const u = (i+.5)/n*span - span/2; b.glow(span/n*.62, floor*.5, .08, lit[(rnd()*lit.length)|0], Math.sin(ry)*off + Math.cos(ry)*u, y, Math.cos(ry)*off - Math.sin(ry)*u, ry); }
      }
    } else if (type==='shop') {
      b.add(bx(11,4.6,7), '#d9d2c3', 0,2.3,0); b.add(bx(11.6,.4,7.6), '#334155', 0,4.8,0); b.add(bx(10.6,.25,1.5), '#dc2626', 0,3.2,4.1,{rx:.2});
      for (const x of [-3.4,0,3.4]) b.glow(2.6,2.1,.1,'#a5e4ff', x,1.6,3.55);
      b.add(bx(7,1.2,.3), '#111827', 0,5.6,2.6); b.glow(6.2,.5,.1,'#ff4fa3', 0,5.6,2.8);
    } else if (type==='garage') {
      b.add(bx(18,4.4,7), '#c3c9d2', 0,2.2,0); b.add(bx(19,.35,8.4), '#1f2937', 0,4.6,.4);
      for (let i=0;i<4;i++) { b.add(bx(3.4,3,.2), '#1f2937', -6.3+i*4.2,1.5,3.5); b.add(bx(3.4,.3,.24), ['#ef4444','#3b82f6','#facc15','#22c55e'][i], -6.3+i*4.2,3.25,3.52); }
    } else if (type==='tower') {
      b.add(cyl(1.5,2.1,11,8), '#d1d5db', 0,5.5,0); b.add(cyl(3.6,2.8,3,8), '#334155', 0,12.4,0); b.add(cyl(4,4,.5,8), '#dc2626', 0,14.2,0); b.add(cyl(.1,.1,3,6), '#9ca3af', 0,15.9,0);
      for (let i=0;i<8;i++) { const a = i*Math.PI/4 + Math.PI/8; b.glow(2.1,1.3,.1,'#bfe3ff', Math.sin(a)*3.15, 12.5, Math.cos(a)*3.15, a); }
    } else if (type==='crane') {
      b.add(bx(1.1,26,1.1), '#f2b705', 0,13,0); b.add(bx(22,1,1), '#f2b705', 7,25.6,0); b.add(bx(3,1.8,2), '#475569', -5,25.2,0);
      b.add(bx(1.8,1.6,1.8), '#334155', 0,24,0); b.add(cyl(.05,.05,11,4), '#111827', 15,19.5,0); b.add(bx(2.4,1.4,1.4), '#b45309', 15,13.6,0); b.add(bx(4,.8,4), '#6b7280', 0,.4,0);
    } else if (type==='container') {
      [[0,1.3,0,'#b91c1c'],[6.3,1.3,.2,'#1d4ed8'],[2.6,3.95,0,'#15803d']].forEach(([x,y,z,c]) => { b.add(bx(6,2.6,2.5), c, x,y,z);
        for (let i=-2;i<=2;i++) b.add(bx(.12,2.3,2.56), c, x+i*1.1,y,z,{vary:.2}); });
    } else if (type==='arch') {
      for (const x of [-12,12]) b.add(bx(1.4,8,1.4), '#e11d48', x,4,0);
      b.add(bx(25.4,1.8,1), '#111827', 0,8.4,0); b.glow(23,.4,1.06,'#facc15', 0,8.9,0); b.glow(23,.4,1.06,'#22d3ee', 0,7.9,0);
    } else if (type==='fence') {
      for (let i=-3;i<=3;i++) b.add(cyl(.09,.09,1.7,5), '#9ca3af', i*1.2,.85,0);
      for (const y of [.5,1.0,1.55]) b.add(bx(7.3,.1,.1), '#cbd5e1', 0,y,0);
    } else if (type==='fountain') {
      b.add(cyl(3.2,3.4,.9,18), '#cbd5e1', 0,.45,0); b.glow(4.4,.08,4.4,'#38bdf8', 0,.92,0,Math.PI/4); b.add(cyl(.4,.6,2.4,10), '#e2e8f0', 0,2,0);
      b.add(cyl(1.4,.5,.4,14), '#cbd5e1', 0,3.3,0); b.add(new THREE.ConeGeometry(.5,1.8,10), '#bae6fd', 0,4.3,0);
    } else if (type==='windmill') {
      b.add(cyl(.5,1.1,20,10), '#e5e7eb', 0,10,0); b.add(bx(1.4,1.4,2.4), '#d1d5db', 0,20.3,.3);
      for (let i=0;i<3;i++) { const a = i*Math.PI*2/3; b.add(bx(.7,9,.15), '#f8fafc', Math.sin(a)*4.6, 20.3+Math.cos(a)*4.6, 1.6, {rz:-a}); }
    } else if (type==='neon') {
      for (const x of [-2.4,2.4]) b.add(cyl(.12,.12,3,6), '#1f2937', x,1.5,0);
      b.add(bx(6,3,.3), '#0b0f1c', 0,4.2,0);
      for (const [w,h,x,y,c] of [[5.4,.18,0,5.45,'#ff2bd6'],[5.4,.18,0,2.95,'#ff2bd6'],[.18,2.6,-2.75,4.2,'#22d3ee'],[.18,2.6,2.75,4.2,'#22d3ee'],[3.6,.45,0,4.6,'#facc15'],[2.4,.35,-.4,3.75,'#4ade80']]) b.glow(w,h,.4,c,x,y,0);
    } else if (type==='ramp') {
      const g = bx(9,.5,9); b.add(g, '#f59e0b', 0,.9,0,{rx:-.2}); for (const x of [-4.4,4.4]) b.add(bx(.3,1.2,8.6), '#475569', x,.5,0,{rx:-.2});
    }
    return (cache[type] = b.geometry());
  }
  let sharedMat, glowMat;
  const material = () => sharedMat || (sharedMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86, metalness:.04, flatShading:true, side:THREE.DoubleSide }));

  // Радиус столкновения объекта (0 — проезжаем насквозь)
  const COLLIDE = { pine:1.1, oak:1.1, birch:.8, autumn:1.1, sakura:1.1, snowpine:1.1, dead:.7, palm:.8, cactus:1.3, bush:0, rock:1.7, tires:1.4, cone:.5, barrier:1.6, hay:1.4, flag:.4, lamp:.5, billboard:1.8, tent:2.8, stand:7, house:3.8, ramp:0, skyscraper:6.5, office:9, apartment:7, shop:6, garage:9, tower:3, crane:1.5, container:3, arch:0, fence:0, fountain:3.4, windmill:1.2, neon:0 };

  // Много одинаковых объектов одним вызовом отрисовки
  function instances(group, type, list) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geometry(type), material(), list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0,1,0);
    list.forEach((o,i) => { q.setFromAxisAngle(up, o.rot||0); const s = o.scale||1; m.compose(new THREE.Vector3(o.x,o.y,o.z), q, new THREE.Vector3(s,s,s)); mesh.setMatrixAt(i,m); });
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh);
    const lights = mesh.geometry.userData.glow;
    if (lights) {
      const w = new THREE.InstancedMesh(lights, glowMat || (glowMat = new THREE.MeshBasicMaterial({ vertexColors:true })), list.length);
      w.instanceMatrix = mesh.instanceMatrix; w.frustumCulled = false; group.add(w);
    }
    return mesh;
  }

  // Горы: хребты с гребнями, скалами и снежными шапками
  function mountains(group, themeId, cx, cz, radius, seed=1) {
    const th = THEMES[themeId] || THEMES.forest, rnd = random(seed), b = { pos:[], col:[] };
    const low = new THREE.Color(th.low), rock = new THREE.Color(th.rock), snow = new THREE.Color('#f1f6fb'), c = new THREE.Color();
    for (let m=0;m<22;m++) {
      const ang = m/22*Math.PI*2 + (rnd()-.5)*.2, dist = radius + rnd()*130, H = 60+rnd()*115, R = 95+rnd()*85;
      const ox = cx+Math.cos(ang)*dist, oz = cz+Math.sin(ang)*dist, ph = rnd()*9, ridges = 3+((rnd()*4)|0);
      const N=40, K=12, v=[];
      for (let k=0;k<=K;k++) { const t=k/K; v.push([]);
        for (let i=0;i<=N;i++) {
          const a = i/N*Math.PI*2, ridge = Math.pow(Math.abs(Math.sin(a*ridges*.5+ph)),.6);
          const rr = R*t*(.8+.28*ridge+.1*noise(a*3+ph,t*2));
          const y = H*Math.pow(1-t,1.35)*(1+(ridge-.6)*.5*t*(1-t)*3) + noise(a*5+ph,t*11)*H*.06*(t>0?1:0) - 8*t*t;
          v[k].push([ox+Math.cos(a)*rr, y-4, oz+Math.sin(a)*rr]);
        }
      }
      const tri = (p,q,r) => {
        const y = (p[1]+q[1]+r[1])/3, h = y/H + noise(p[0]*.07,p[2]*.07)*.09;
        if (h > th.snow) c.copy(snow); else c.copy(low).lerp(rock, Math.min(1,Math.max(0,(h-.12)*2.6)));
        c.offsetHSL(0,0,noise(p[0]*.13,p[2]*.13+y*.1)*.055);
        for (const s of [p,q,r]) { b.pos.push(...s); b.col.push(c.r,c.g,c.b); }
      };
      for (let k=0;k<K;k++) for (let i=0;i<N;i++) { tri(v[k][i],v[k+1][i+1],v[k+1][i]); if (k) tri(v[k][i],v[k][i+1],v[k+1][i+1]); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos,3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col,3)); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.95, flatShading:true, side:THREE.DoubleSide }));
    group.add(mesh); return mesh;
  }

  // Городской горизонт вместо гор
  function city(group, cx, cz, radius, seed=1) {
    const rnd = random(seed), lists = { skyscraper:[], office:[], apartment:[] };
    for (let ring=0; ring<3; ring++) {
      const n = 46 + ring*14;
      for (let i=0;i<n;i++) {
        const a = i/n*Math.PI*2 + rnd()*.08, d = radius - 60 + ring*60 + rnd()*35;
        const type = ring===0 ? (rnd()<.5?'office':'apartment') : rnd()<.75 ? 'skyscraper' : 'office';
        lists[type].push({ x:cx+Math.cos(a)*d, y:-2, z:cz+Math.sin(a)*d, rot:-a-Math.PI/2, scale:1 + rnd()*.6 + ring*.45 });
      }
    }
    for (const [type,list] of Object.entries(lists)) instances(group, type, list);
  }

  // Клин трамплина: низкий край сзади (-z), высокий спереди
  function wedge(group, x, y, z, yaw, w, length, rise) {
    const hw = w/2, hl = length/2;
    const v = [-hw,0,-hl, hw,0,-hl, -hw,0,hl, hw,0,hl, -hw,rise,hl, hw,rise,hl];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v,3));
    g.setIndex([2,4,3,3,4,5, 0,2,4, 1,5,3, 0,4,1, 1,4,5]);
    const body = new THREE.Mesh(g.toNonIndexed(), new THREE.MeshStandardMaterial({ color:0xf97316, roughness:.7, side:THREE.DoubleSide }));
    body.geometry.computeVertexNormals(); body.position.set(x,y,z); body.rotation.y = yaw; body.castShadow = true; group.add(body);
    for (let i=0;i<3;i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(w*.92, .05, .5), new THREE.MeshBasicMaterial({ color:0xffffff }));
      const u = .2 + i*.28; stripe.position.set(0, rise*u+.06, -hl + length*u); stripe.rotation.x = -Math.atan2(rise,length); body.add(stripe);
    }
  }
  function flat(group, x, y, z, yaw, w, l, draw) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; draw(cv.getContext('2d'));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,l), new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 }));
    m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI/2, yaw+Math.PI, 0); m.position.set(x,y+.14,z); m.renderOrder = 2; group.add(m);
  }
  const hazard = (g, y, h) => { for (let i=-1;i<9;i++) { g.fillStyle = i%2 ? '#111' : '#facc15'; g.beginPath(); g.moveTo(i*36,y); g.lineTo(i*36+36,y); g.lineTo(i*36+18,y+h); g.lineTo(i*36-18,y+h); g.fill(); } };

  // Расставляет предметы на дороге. at(t) -> {p, tan, right}. Возвращает всё, что влияет на езду
  function roadProps(group, props, width, length, at) {
    const out = { colliders:[], ramps:[], pits:[], zones:[] }, solid = {};
    for (const o of props || []) {
      const sm = at(o.t), yaw = Math.atan2(sm.tan.x, sm.tan.z), off = Math.max(-width/2, Math.min(width/2, o.offset || 0));
      const x = sm.p.x + sm.right.x*off, y = sm.p.y, z = sm.p.z + sm.right.z*off;
      if (COLLIDE[o.type] && o.type !== 'ramp') {
        (solid[o.type] = solid[o.type] || []).push({ x, y, z, rot:yaw, scale:1 });
        out.colliders.push({ x, z, r:COLLIDE[o.type] });
      } else if (o.type === 'ramp') {
        wedge(group, x,y,z, yaw, 6, 8, 1.6); out.ramps.push({ x, y, z, yaw, halfW:3, halfL:4, rise:1.6, length:8 });
      } else if (o.type === 'gap') {
        const w = width + .6, cx = sm.p.x, cz = sm.p.z, fx = Math.sin(yaw), fz = Math.cos(yaw);
        wedge(group, cx,y,cz, yaw, w, 9, 2); out.ramps.push({ x:cx, y, z:cz, yaw, halfW:w/2, halfL:4.5, rise:2, length:9 });
        const px = cx + fx*10.5, pz = cz + fz*10.5;
        flat(group, px, y, pz, yaw, w, 12, g => { const grd = g.createRadialGradient(128,128,10,128,128,170); grd.addColorStop(0,'#000'); grd.addColorStop(1,'#2a1206');
          g.fillStyle = grd; g.fillRect(0,0,256,256); hazard(g,0,20); hazard(g,236,20); });
        out.pits.push({ x:px, z:pz, yaw, halfW:w/2+1, halfL:6, minSpeed:13, t:o.t });
      } else if (o.type === 'boost') {
        flat(group, x,y,z, yaw, 5, 8, g => { g.fillStyle = 'rgba(8,145,178,.75)'; g.fillRect(0,0,256,256); g.fillStyle = '#a5f3fc';
          for (const v of [20,100,180]) { g.beginPath(); g.moveTo(30,v+55); g.lineTo(128,v); g.lineTo(226,v+55); g.lineTo(226,v+75); g.lineTo(128,v+22); g.lineTo(30,v+75); g.fill(); } });
        out.zones.push({ kind:'boost', x, z, yaw, halfW:2.5, halfL:4 });
      } else if (o.type === 'oil') {
        flat(group, x,y,z, yaw, 6, 6, g => { g.fillStyle = 'rgba(5,5,10,.9)'; for (const [a,b,r] of [[128,128,90],[80,100,50],[180,160,55],[150,70,38],[90,185,34]]) { g.beginPath(); g.arc(a,b,r,0,7); g.fill(); }
          g.fillStyle = 'rgba(120,140,255,.35)'; g.beginPath(); g.ellipse(110,105,40,18,-.5,0,7); g.fill(); });
        out.zones.push({ kind:'oil', x, z, yaw, halfW:2.6, halfL:2.6 });
      } else if (o.type === 'bump') {
        const m = new THREE.Mesh(new THREE.BoxGeometry(width, .22, .8), new THREE.MeshStandardMaterial({ color:0x1f2937 })); m.position.set(sm.p.x, y+.1, sm.p.z); m.rotation.y = yaw; group.add(m);
        flat(group, sm.p.x, y+.1, sm.p.z, yaw, width, .8, g => hazard(g,0,256));
        out.zones.push({ kind:'bump', x:sm.p.x, z:sm.p.z, yaw, halfW:width/2, halfL:.7 });
      }
    }
    for (const [type,list] of Object.entries(solid)) instances(group, type, list);
    return out;
  }
  const inside = (zone, x, z) => { const dx = x-zone.x, dz = z-zone.z, c = Math.cos(zone.yaw), s = Math.sin(zone.yaw); return Math.abs(dx*c - dz*s) <= zone.halfW && Math.abs(dx*s + dz*c) <= zone.halfL; };

  const textures = {};
  function roadTexture(type) {
    if (textures[type]) return textures[type];
    const r = ROADS[type] || ROADS.asphalt, cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d'), rnd = random(type.length*131+7);
    g.fillStyle = r.base; g.fillRect(0,0,512,512);
    for (let i=0;i<(r.stones?2600:5200);i++) { g.fillStyle = r.speck[i%2]; const s = r.stones ? 2+rnd()*7 : 1+rnd()*3; g.beginPath(); g.arc(rnd()*512,rnd()*512,s/2,0,7); g.fill(); }
    if (r.ruts) { g.globalAlpha=.28; g.fillStyle=r.speck[0]; for (const x of [120,176,312,368]) g.fillRect(x,0,26,512); g.globalAlpha=1; }
    if (r.slabs) { g.fillStyle='#6b6e74'; g.fillRect(0,0,512,5); g.fillRect(253,0,5,512); }
    if (r.lines) { if (r.glow) { g.shadowColor=r.lines; g.shadowBlur=18; } g.fillStyle=r.lines; g.fillRect(14,0,9,512); g.fillRect(489,0,9,512); g.fillRect(251,40,10,190); g.fillRect(251,300,10,150); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    return (textures[type] = t);
  }

  return { THEMES, ROADS, DECOR, CATEGORIES, ROAD_PROPS, COLLIDE, random, geometry, material, instances, mountains, city, roadProps, inside, roadTexture };
})();
