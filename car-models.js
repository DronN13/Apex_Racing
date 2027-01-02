/* Apex Racing: модели кузовов, дисков и выхлопов. Оси: x — вбок, y — вверх, z — вперёд. */
window.ApexModels = (() => {
  // Добавить новый диск или трубу: строка здесь + ветка в wheel() / exhaust().
  const RIMS = { '5spoke':'5-спицевые', multi:'Многоспицевые', dish:'Глубокие', twin:'Двойные спицы', y:'Y-спицы', turbine:'Турбина',
    mesh:'Сетка', aero:'Аэродиск', offroad:'Внедорожные', six:'6 широких спиц', split:'10 тонких пар', blade:'3 лопасти', star:'Звезда', rings:'Кольца' };
  const EXHAUSTS = { dual:'Двойной', quad:'Четверной', center:'Центральный', oval:'Овальный', cannon:'Одна большая', stacked:'Вертикальный',
    triple:'Тройной', side:'Боковой', six:'Шесть труб', square:'Квадратный', high:'Верхний', slit:'Щелевой' };
  const STOCK_RIMS = ['5spoke','multi','dish'], STOCK_EXHAUSTS = ['dual','quad','center'];
  const TAU = Math.PI * 2;
  const V = (x,y,z) => new THREE.Vector3(x,y,z);

  // Монотонная кубическая интерполяция
  function curve(xs, ys) {
    const n = xs.length, d = [], m = [];
    for (let i=0;i<n-1;i++) d.push((ys[i+1]-ys[i])/(xs[i+1]-xs[i]));
    m[0]=d[0]; m[n-1]=d[n-2];
    for (let i=1;i<n-1;i++) {
      if (d[i-1]*d[i]<=0) m[i]=0;
      else { const a=xs[i]-xs[i-1], b=xs[i+1]-xs[i], w1=2*b+a, w2=b+2*a; m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i]); }
    }
    return x => {
      if (x<=xs[0]) return ys[0]; if (x>=xs[n-1]) return ys[n-1];
      let i=0; while (x>xs[i+1]) i++;
      const h=xs[i+1]-xs[i], t=(x-xs[i])/h, t2=t*t, t3=t2*t;
      return ys[i]*(2*t3-3*t2+1)+h*m[i]*(t3-2*t2+t)+ys[i+1]*(-2*t3+3*t2)+h*m[i+1]*(t3-t2);
    };
  }
  const linear = (xs,ys) => x => { if (x<=xs[0]) return ys[0]; for (let i=1;i<xs.length;i++) if (x<=xs[i]) return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]); return ys[ys.length-1]; };

  function add(g, geo, mat, x=0, y=0, z=0) { const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); g.add(m); return m; }
  const box = (g,mat,w,h,l,x,y,z) => add(g, new THREE.BoxGeometry(w,h,l), mat, x,y,z);
  function bar(g, mat, a, b, r, seg=8) {
    const dir = b.clone().sub(a), m = add(g, new THREE.CylinderGeometry(r,r,dir.length(),seg), mat);
    m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0,1,0), dir.normalize()); return m;
  }
  function grid(g, mat, rows) {
    const n=rows.length, k=rows[0].length, pos=[], idx=[];
    rows.forEach(r => r.forEach(p => pos.push(p[0],p[1],p[2])));
    for (let i=0;i<n-1;i++) for (let j=0;j<k-1;j++) { const a=i*k+j, c=a+k; idx.push(a,a+1,c+1, a,c+1,c); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals();
    return add(g, geo, mat);
  }
  const range = (a,b,n) => Array.from({length:n}, (_,i) => a+(b-a)*i/(n-1));

  // Склеивает все меши группы по материалам, чтобы не тормозить на каждой спице
  function bake(group) {
    const byMat = new Map();
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert();
    const meshes = []; group.traverse(o => { if (o.isMesh) meshes.push(o); });
    meshes.forEach(o => {
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push(geo);
    });
    while (group.children.length) group.remove(group.children[0]);
    byMat.forEach((list, mat) => {
      const out = new THREE.BufferGeometry();
      for (const name of ['position','normal']) {
        const arr = new Float32Array(list.reduce((s,g)=>s+g.attributes[name].array.length,0));
        let off=0; list.forEach(g => { arr.set(g.attributes[name].array, off); off+=g.attributes[name].array.length; });
        out.setAttribute(name, new THREE.BufferAttribute(arr,3));
      }
      const mesh = add(group, out, mat); mesh.castShadow = true; mesh.receiveShadow = true;
    });
    return group;
  }

  // nose, hood, shoulder, tail — высоты над землёй; nw — ширина носа
  const S = {
    apex_gt:         {h:[.52,.76,.84,.80], nw:.62, cab:'coupe', lamp:'strip', x:''},
    apex_raptor_suv: {h:[.88,1.08,1.14,1.10], nw:.80, cab:'suv', lamp:'slit', x:'rails'},
    apex_trailhawk:  {h:[1.02,1.14,1.18,1.14], nw:.90, cab:'box', lamp:'round', x:'rails spare rack'},
    apex_cyclone:    {h:[.38,.62,.80,.82], nw:.55, cab:'fast', lamp:'slit', x:'intake diff'},
    apex_rallycross: {h:[.76,.94,1.02,1.00], nw:.76, cab:'hatch', lamp:'quad', x:'wing scoop flaps'},
    valkyrie_rs:     {h:[.34,.56,.82,.72], nw:.42, cab:'dome', lamp:'slit', x:'intake fin diff'},
    street_86:       {h:[.54,.74,.80,.82], nw:.64, cab:'coupe', lamp:'round', x:'lip stripes'},
    muscle_r:        {h:[.80,.90,.92,.92], nw:.84, cab:'muscle', lamp:'quad', x:'scoop stripes lip'},
    euro_gt:         {h:[.52,.78,.86,.80], nw:.60, cab:'gt', lamp:'slit', x:'lip'},
    apex_omega:      {h:[.30,.54,.80,.74], nw:.46, cab:'dome', lamp:'strip', x:'wing fin diff intake'},
    // Четыре переделанные машины
    titan_proto:     {h:[.46,.64,.86,.52], nw:.72, cab:'dome', lamp:'quad', x:'twinfin diff longtail'},
    rally_x:         {h:[.84,.92,.96,1.02], nw:.92, cab:'box', lamp:'round', x:'lampbar flaps wing stripes squarearch'},
    apex_sprint:     {h:[.58,.70,.80,.64], nw:.50, cab:'open', lamp:'round', x:'roadster chrome'},
    track_monster:   {h:[.26,.50,.74,.96], nw:.96, cab:'wedge', lamp:'strip', x:'wing diff intake facet'}
  };
  const CABS = {
    coupe:[[-.34,-.22,-.10,.04,.13,.27],[0,.62,.96,1,.88,0]], fast:[[-.36,-.22,-.08,.04,.14,.28],[0,.48,.88,1,.86,0]],
    dome:[[-.24,-.14,-.03,.08,.17,.30],[0,.55,.95,1,.82,0]], gt:[[-.36,-.24,-.12,0,.07,.20],[0,.58,.94,1,.90,0]],
    muscle:[[-.30,-.21,-.14,0,.05,.15],[0,.70,.98,1,.92,0]], hatch:[[-.47,-.43,-.32,0,.10,.24],[0,.74,.98,1,.90,0]],
    suv:[[-.48,-.44,-.34,0,.11,.23],[0,.78,.98,1,.90,0]], box:[[-.46,-.44,-.40,.06,.11,.18],[0,.90,1,1,.92,0]],
    wedge:[[-.20,-.12,-.04,.04,.12,.34],[0,.80,1,.96,.70,0]], open:[[.02,.05,.08,.11,.14,.18],[0,.30,.55,.62,.45,0]]
  };
  const wheelRadius = carDef => ['suv','jeep','crossover'].includes(carDef.bodyStyle) ? .44 : .36;

  function body(group, carDef, cfg, mats) {
    const st = S[carDef.id] || S.apex_gt, has = k => st.x.split(' ').includes(k);
    const { paint, trim, chrome, glass, head, tail } = mats;
    paint.side = THREE.DoubleSide;
    glass.opacity = Math.max(glass.opacity, .8); glass.depthWrite = true; glass.side = THREE.DoubleSide;
    const white = new THREE.MeshStandardMaterial({ color:0xf8fafc, roughness:.45 });
    const g = new THREE.Group();
    const L = carDef.length, W = carDef.width, WB = carDef.wheelBase, hw = W/2, h = L/2, Y = .56;
    const tall = ['suv','box','hatch'].includes(st.cab), R = wheelRadius(carDef), AR = R+.07, wy = R-Y;
    const base = (tall ? .34 : .18) - Y;
    const [nose, hood, sh, tl] = st.h.map(v => v-Y);
    const make = has('facet') ? linear : curve;
    const u = [-1,-.88,-.60,-.30,0,.30,.60,.85,1], uz = u.map(v => v*h);
    const Wf = make(uz, [hw*.84,hw*.97,hw*1.02,hw*.95,hw*.93,hw*.95,hw,hw*.90,hw*st.nw]);
    const top = wy+AR;
    const Sf = make(uz, [tl*.95+(has('longtail')?-.06:0),tl,Math.max(sh,top+.04),(sh+hood)/2+.03,(sh+hood)/2,hood,Math.max(hood,top+.03),(hood+nose)/2+.04,nose-.04]);
    const Df = make(uz, [tl-.02,tl+.01,sh-.03,hood+.02,hood,hood-.01,hood-.05,(hood+nose)/2,nose]);
    const arch = z => {
      let b = base + Math.max(0, Math.abs(z/h)-.86)*.8;
      for (const a of [-WB/2, WB/2]) {
        const dz = Math.abs(z-a);
        if (dz<AR) b = Math.max(b, has('squarearch') ? wy+Math.min(AR, (AR-dz)*3) : wy+Math.sqrt(AR*AR-dz*dz));
      }
      return b;
    };
    let zs = range(-h,h,70);
    for (const a of [-WB/2,WB/2]) zs = zs.concat(range(a-AR,a+AR,18));
    zs = [...new Set(zs.filter(z => z>=-h && z<=h))].sort((a,b)=>a-b);
    const section = z => {
      const w = Wf(z), b = arch(z), s = Math.max(Sf(z), b+.05), d = Math.max(Df(z), b+.07);
      const p = [[w*.94,b],[w*.995,b+(s-b)*.35],[w,b+(s-b)*.7],[w*.94,s],[w*.80,s+.022],[w*.6,(s+d)/2+.01],[w*.33,d],[0,d+.012]];
      const k = p.map((_,i)=>i/7), fx = make(k,p.map(q=>q[0])), fy = make(k,p.map(q=>q[1]));
      return range(0,1,has('facet')?8:18).map(t => [fx(t), fy(t), z]);
    };
    const rings = zs.map(z => { const r = section(z); return r.concat(r.slice(0,-1).reverse().map(p => [-p[0],p[1],p[2]])); });
    grid(g, paint, rings);
    // Торцы кузова: двусторонние, чтобы корму и нос никогда не было видно насквозь
    const closed = m => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
    const cap = (mat, ring) => {
      const mid = [0,1,2].map(k => k ? ring.reduce((s,p)=>s+p[k],0)/ring.length : 0), loop = ring.concat([ring[0]]);
      grid(g, mat, [loop, loop.map(()=>mid)]);
    };
    cap(closed(paint), rings[0]);
    cap(closed(trim), rings[rings.length-1]);
    // Поверхность кузова в точке (x,z) — для фар, полос и наклеек
    const surfY = (x,z) => {
      const p = section(Math.max(-h,Math.min(h,z))), ax = Math.abs(x);
      let best = p[p.length-1][1];
      for (let i=0;i<p.length-1;i++) { const a=p[i], b=p[i+1]; if ((a[0]-ax)*(b[0]-ax)<=0 && a[0]!==b[0]) best = a[1]+(b[1]-a[1])*(ax-a[0])/(b[0]-a[0]); }
      return best;
    };

    // Кабина
    const [cu, cf] = CABS[st.cab], cz = cu.map(v => v*L), F = make(cz, cf);
    const roof = .34 + carDef.roofH*.88, wide = hw*(tall ? .80 : .66);
    const cp = (z,a,lift=0) => {
      const b = Df(z)-.04, f = Math.max(F(z),0), t = b+(roof-b)*f, wd = wide*(.75+.25*Math.min(f*1.5,1));
      const cs = Math.cos(a), e = st.cab==='box' ? .45 : .65;
      return [Math.sign(cs)*Math.pow(Math.abs(cs),e+.05)*(wd+lift), b+(t-b+lift)*Math.pow(Math.max(Math.sin(a),0),e), z];
    };
    const patch = (mat,z0,z1,a0,a1,lift,nz,na) => grid(g, mat, range(z0,z1,nz).map(z => range(a0,a1,na).map(a => cp(z,a,lift))));
    const P = Math.PI, first = cz[0], last = cz[cz.length-1];
    if (st.cab !== 'open') {
      // Салон: тёмный пол и сиденья, чтобы через стёкла не было пустоты
      grid(g, trim, range(first+.04,last-.04,18).map(z => [-1,-.5,0,.5,1].map(k => { const x=k*wide*.82; return [x, surfY(x,z)+.006, z]; })));
      for (const s of [-1,1]) {
        const x = s*wide*.42, z = (cz[2]+cz[3])/2 - .18, b = Df(z), tall2 = Math.max(.12, Math.min(.34, (roof-b)*.6));
        box(g,trim, .34,.08,.40, x, b+.03, z); box(g,trim, .34,tall2,.09, x, b+tall2/2, z-.22);
      }
      patch(glass, first,last, 0,P, 0, 40,26);
      // Передний и задний торцы кабины, если крыша не сходится в ноль (универсалы, внедорожники)
      for (const [z,dir] of [[first,-1],[last,1]]) {
        if (F(z) < .06) continue;
        const ring = range(0,P,27).map(a => cp(z,a));
        cap(closed(paint), ring);
        const c = [0, ring.reduce((s,p)=>s+p[1],0)/ring.length, z];
        cap(closed(trim), ring.map(p => [p[0]*.78, c[1]+(p[1]-c[1])*.70+.03, z+dir*.012]));
      }
      patch(paint, cz[2], cz[3]+.04*L, P*.30,P*.70, .008, 18,14);
      for (const a of [.27,.70]) patch(tall?paint:trim, first+.05,last-.03, P*a,P*(a+.03), .012, 30,4);
      if (tall) for (const z of [(cz[2]+cz[3])/2, cz[2]]) for (const a of [0,.70]) patch(paint, z-.045,z+.045, P*a,P*(a+.30), .014, 4,10);
    } else {
      patch(glass, first,last, P*.12,P*.88, 0, 16,20);
      for (const s of [-1,1]) {
        const x = s*hw*.36, z = -.10*L;
        const hoop = range(0,P,12).map(a => V(x+Math.cos(a)*.22, Df(z)+Math.sin(a)*.36, z));
        for (let i=1;i<hoop.length;i++) bar(g, chrome, hoop[i-1], hoop[i], .035);
        box(g, trim, .44,.40,.14, x, Df(z)+.08, z+.22).rotation.x = -.25;   // сиденья
        bar(g, paint, V(x, Df(z)+.10, z-.08), V(x, Df(-.34*L)+.02, -.34*L), .13, 12);
      }
    }

    // Свет, зеркала, пороги, арки
    const ny = nose*.80 + (tall?-.02:-.01), tailY = Sf(-h)-.14;
    for (const s of [-1,1]) {
      const lx = s*Math.min(hw*st.nw*.66, Math.max(.2, Wf(h)-.22));   // фара не шире носа
      if (st.lamp==='round') { bar(g,chrome,V(lx,ny,h-.04),V(lx,ny,h+.012),.115,24); bar(g,head,V(lx,ny,h-.02),V(lx,ny,h+.025),.085,24); }
      else if (st.lamp==='quad') for (const d of [-.1,.1]) bar(g,head,V(lx+d,ny,h-.03),V(lx+d,ny,h+.025),.068,20);
      else if (st.lamp==='strip') {
        const pts = range(0,1,10).map(t => { const z=h-.1-.4*t, x=s*(.38+.42*t)*Wf(z); return V(x, surfY(x,z)+.014, z); });
        for (let i=1;i<pts.length;i++) bar(g,head,pts[i-1],pts[i],.024);
      } else box(g,head,.38,.05,.05, lx, ny+.02, h+.008);
      if (st.lamp==='round'||st.lamp==='quad') for (const d of [-.11,.11]) bar(g,tail,V(s*hw*.55+d,tailY,-h+.02),V(s*hw*.55+d,tailY,-h-.02),.065,20);
      else box(g,tail,hw*.78,.06,.04, s*hw*.42, tailY, -h-.012);
      const mz = st.cab==='open' ? .14*L : cz[cz.length-2];
      bar(g,trim,V(s*hw*.82,hood,mz),V(s*hw*1.03,hood+.14,mz),.022);
      add(g,new THREE.SphereGeometry(1,16,12),paint, s*hw*1.07,hood+.16,mz).scale.set(.12,.062,.11);
      box(g,trim,.07,.11,WB-2*AR-.04, s*hw*.94, base+.02, 0);
      for (const a of [-WB/2,WB/2]) {
        // Тёмная глубина арки: плоская стенка по центру, без дисков за колесом
        if (s>0) {
          box(g,trim, hw*1.0, wy+AR-.12-base, AR*1.7, 0, (wy+AR-.12+base)/2, a);
          bar(g,trim,V(-hw*.92,wy,a),V(hw*.92,wy,a),.045,8);   // ось
        }
        if (tall) {
          const pts = range(0,P,14).map(k => V(s*hw*1.01, wy+AR*Math.sin(k), a+AR*Math.cos(k)));
          if (!has('squarearch')) for (let i=1;i<pts.length;i++) bar(g,trim,pts[i-1],pts[i],.05);
          else { box(g,trim,.12,.09,AR*1.5, s*hw*1.01, wy+AR, a); for (const e of [-1,1]) box(g,trim,.12,AR*.9,.09, s*hw*1.01, wy+AR*.55, a+e*AR*.82).rotation.x = -e*.35; }
        }
      }
      if (has('intake')) grid(g,trim, range(-WB/2+AR+.04,-WB/2+AR+.55,14).map((z,i) => range(base+.16, base+.18+.26*Math.sin(P*(i+.5)/14),5).map(y => [s*(Wf(z)+.012),y,z])));
      if (has('flaps')) box(g,trim,.24,.28,.04, s*hw*.9, base-.02, -WB/2-AR+.01);
      if (has('rails')) { const pts = range(cz[2],cz[3],8).map(z => V(...cp(z,P*(.5-s*.2),.035))); for (let i=1;i<pts.length;i++) bar(g,chrome,pts[i-1],pts[i],.028); }
    }
    box(g,trim,hw*1.1,.05,2*h-.16, 0,base+.07,0);   // днище
    const gy = tall ? nose*.62 + .02 : base+.14;
    box(g,trim,hw*st.nw*(tall?1.2:1.1), tall?.30:.16, .05, 0, gy, h+.004);
    if (st.cab==='box'||st.cab==='suv') for (const k of range(-.42,.42,7)) box(g,chrome,.03,.26,.02, k*hw, gy, h+.035);
    const race = cfg.frontBumper==='race', sport = cfg.frontBumper==='sport';
    if (race || sport) box(g,trim,hw*(race?1.9:1.7), .045, race?.20:.13, 0, base+.03, h-(race?.05:.04));
    if (race) for (const s of [-1,1]) box(g,paint,.035,.12,.20, s*hw*.95, base+.09, h-.09);
    if (cfg.rearBumper && cfg.rearBumper!=='stock') for (const x of range(-.45,.45,5)) box(g,trim,.025,cfg.rearBumper==='race'?.15:.10,.22, x*hw, base+.04, -h+.08);

    // Детали конкретных машин
    const noSpoiler = !cfg.spoiler || cfg.spoiler==='none';
    if (has('lip') && noSpoiler) box(g,paint,hw*1.55,.035,.17, 0, Sf(-h)+.06, -h+.09).rotation.x = .25;
    if (has('wing') && noSpoiler) {
      const hatch = st.cab==='hatch'||st.cab==='box', y = hatch ? roof-.02 : Sf(-h)+.30, z = hatch ? cz[1]+.05 : -h+.2;
      box(g,paint,hw*1.75,.04,.30, 0,y,z).rotation.x = .1;
      for (const s of [-1,1]) { box(g,trim,.04,hatch?.14:.30,.1, s*hw*.5, y-(hatch?.08:.15), z+.02); box(g,trim,.03,.17,.36, s*hw*.88, y+.02, z); }
    }
    const fin = x => { const pts=[[x,roof*.80,cz[1]],[x,roof-.02,-.06*L],[x,Sf(-h)+.30,-h+.12],[x,Sf(-h),-h+.12]];
      grid(g,paint,[[pts[0],pts[1]],[pts[3],pts[2]]]); };
    if (has('fin')) fin(0);
    if (has('twinfin')) for (const s of [-1,1]) { fin(s*hw*.62); box(g,tail,.05,.22,.04, s*hw*.62, Sf(-h)+.15, -h+.1); }
    if (has('scoop')) {
      const z = st.cab==='muscle' ? h*.52 : cz[2]+.35, y = st.cab==='hatch' ? roof+.05 : Df(z)+.07;
      box(g,paint,.46,.12,.5, 0,y,z); box(g,trim,.38,.08,.03, 0,y,z+.255);
    }
    if (has('rack')) for (const z of range(cz[2],cz[3],4)) bar(g,trim,V(-wide*.72,roof+.03,z),V(wide*.72,roof+.03,z),.022);
    if (has('lampbar')) { bar(g,trim,V(-wide*.7,roof+.07,cz[3]),V(wide*.7,roof+.07,cz[3]),.04); for (const x of range(-.5,.5,4)) bar(g,head,V(x*wide,roof+.09,cz[3]),V(x*wide,roof+.09,cz[3]+.08),.075,16); }
    if (has('spare')) {
      add(g,new THREE.TorusGeometry(.33,.09,12,32),trim, 0,.39,-h-.13);
      bar(g,chrome,V(0,.39,-h-.04),V(0,.39,-h-.19),.22,28);
    }
    if (has('stripes')) for (const f of [-.13,.13]) {
      for (const [z0,z1] of [[last+.02,h-.05],[-h+.03,first-.02]]) if (z1-z0>.1)
        grid(g,white, range(z0,z1,24).map(z => [-.06,0,.06].map(d => { const x=(f+d)*Wf(z); return [x, surfY(x,z)+.018, z]; })));
      patch(white, cz[2]+.02, cz[3]+.04*L-.02, P*(.5+f*.5-.035), P*(.5+f*.5+.035), .016, 16,4);
    }

    bake(g); group.add(g);
    const flat = (x,z,w,d) => Math.max(...[-.5,0,.5].flatMap(i => [-.5,0,.5].map(j => surfY(x+i*w, z+j*d))));
    const sideX = (z,len) => Math.max(...range(z-len/2,z+len/2,7).map(v => Wf(v))) + .014;
    return {
      roofY: st.cab==='open' ? Df(-.2*L)+.02 : roof+.018,
      deckY: (x,z,w=.6,d=.4) => flat(x,z,w,d)+.022,
      sideX, doorY: Math.max(base+.2, (base+hood)/2+.04),
      frontZ: h+.045, rearZ: -h-.045,
      spoilerY: tall ? roof-.28 : Sf(-L*.43)-.02
    };
  }

  function wheel(spin, R, style, side, mats, tireType) {
    const { rim, tire, trim, chrome } = mats;
    const g = new THREE.Group(), s = side, r = R*.70;
    const disc = (mat,rad,x0,x1,seg=28) => bar(g,mat,V(s*x0,0,0),V(s*x1,0,0),rad,seg);
    const ring = (mat,rad,tube,x) => { add(g,new THREE.TorusGeometry(rad,tube,8,32),mat, s*x,0,0).rotation.y = Math.PI/2; };
    const pt = (a,d,x) => V(s*x, d*Math.sin(a), d*Math.cos(a));
    const spoke = (a0,a1,r0,r1,w) => bar(g,rim,pt(a0,r0,.14),pt(a1,r1,.12),w,6);
    const profile = [[r,-.15],[R-.05,-.16],[R,-.11],[R,.11],[R-.05,.16],[r,.15]].map(p => new THREE.Vector2(p[0],p[1]));
    add(g,new THREE.LatheGeometry(profile,32),tire).rotation.z = Math.PI/2;
    ring(rim,r,.022,.13);
    if (tireType==='sport') ring(new THREE.MeshStandardMaterial({color:0xdc2626,roughness:.6}),R-.07,.010,.166);
    if (tireType==='slick') ring(new THREE.MeshStandardMaterial({color:0xfacc15,roughness:.6}),R-.07,.012,.166);
    const each = (n,fn) => { for (let i=0;i<n;i++) fn(i*TAU/n,i); };
    switch (style) {
      case 'multi': each(16,a=>spoke(a,a,0,r,.013)); break;
      case 'dish': ring(rim,r*.72,.016,.09); disc(rim,r*.5,.06,.08); each(8,a=>spoke(a,a,r*.5,r,.022)); break;
      case 'twin': each(5,a=>[-.13,.13].forEach(d=>spoke(a+d*.6,a+d,0,r,.018))); break;
      case 'y': each(6,a=>{ spoke(a,a,0,r*.55,.026); [-.25,.25].forEach(d=>spoke(a,a+d,r*.55,r,.02)); }); break;
      case 'turbine': each(11,a=>spoke(a,a+.75,r*.15,r,.024)); break;
      case 'mesh': each(12,a=>[-.52,.52].forEach(d=>spoke(a,a+d,r*.22,r,.009))); break;
      case 'aero': disc(rim,r,.09,.12); each(5,a=>bar(g,trim,pt(a,r*.35,.125),pt(a+.5,r*.85,.125),.028,6)); break;
      case 'offroad': each(6,a=>spoke(a,a,0,r,.052)); each(18,a=>add(g,new THREE.SphereGeometry(.017,6,6),chrome).position.copy(pt(a,r,.155))); break;
      case 'six': each(6,a=>spoke(a,a,0,r,.042)); break;
      case 'split': each(10,a=>[-.07,.07].forEach(d=>spoke(a+d*.3,a+d,0,r,.010))); break;
      case 'blade': each(3,a=>[-.2,-.07,.06,.19].forEach(d=>spoke(a+d*2,a+d+.5,0,r,.026))); break;
      case 'star': each(7,a=>{ [-.3,.3].forEach(d=>spoke(a+d,a,r*.18,r,.018)); }); break;
      case 'rings': ring(rim,r*.70,.018,.12); ring(rim,r*.42,.018,.135); each(4,a=>spoke(a,a,0,r,.020)); break;
      default: each(5,a=>spoke(a,a,0,r,.034));
    }
    disc(rim,r*.2,.08,.15);
    disc(chrome,r*.58,-.02,.01);   // тормозной диск виден между спицами
    bake(g); spin.add(g);
  }

  // Рисует трубы и возвращает точки пламени нитро: {x,y,z,ry}
  function exhaust(group, type, L, W, offset, mats) {
    const { chrome, trim } = mats, g = new THREE.Group(), out = [];
    const z = -L*.5, y = -.25, off = Number(offset||0);
    const pipe = (x,yy=y,r=.065) => { bar(g,chrome,V(x,yy,z+.1),V(x,yy,z-.13),r,18); bar(g,trim,V(x,yy,z-.125),V(x,yy,z-.137),r*.75,18); out.push({x,y:yy,z:z-.25,ry:0}); };
    const flat = (x,w,h,round) => {
      for (const [k,mat,dz] of [[1,chrome,0],[.72,trim,-.012]]) {
        if (round) add(g,new THREE.CylinderGeometry(h/2*k,h/2*k,.22,24),mat, x,y,z-.02+dz).rotation.x = Math.PI/2;
        else box(g,mat,w*k,h*k,.22, x,y,z-.02+dz);
        if (round) g.children[g.children.length-1].scale.x = w/h;
      }
      out.push({x,y,z:z-.25,ry:0});
    };
    switch (type) {
      case 'quad': [-.62,-.44,.44,.62].forEach(x=>pipe(x+off)); break;
      case 'center': [-.085,.085].forEach(x=>pipe(x+off)); break;
      case 'oval': [-.5,.5].forEach(x=>flat(x+off,.28,.14,true)); break;
      case 'cannon': pipe(off,y+.02,.15); break;
      case 'stacked': [-.52,.52].forEach(x=>[-.065,.065].forEach(d=>pipe(x+off,y+d,.055))); break;
      case 'triple': pipe(off,y+.05,.075); pipe(off-.16,y-.03,.06); pipe(off+.16,y-.03,.06); break;
      case 'six': [-.66,-.52,-.38,.38,.52,.66].forEach(x=>pipe(x+off,y,.05)); break;
      case 'square': [-.52,.52].forEach(x=>flat(x+off,.20,.13,false)); break;
      case 'high': [-.14,.14].forEach(x=>pipe(x+off,.06,.08)); break;
      case 'slit': flat(off,.90,.07,false); break;
      case 'side': for (const s of [-1,1]) {
        const x = s*W*.52; bar(g,chrome,V(x,-.34,-.55),V(x,-.34,.55),.055,14);
        for (const k of [-.45,-.25]) { bar(g,chrome,V(x,-.34,k),V(x+s*.13,-.34,k-.04),.04,12); out.push({x:x+s*.2,y:-.34,z:k-.05,ry:-s*Math.PI/2}); }
      } break;
      default: [-.52,.52].forEach(x=>pipe(x+off));
    }
    bake(g); group.add(g); return out;
  }

  return { RIMS, EXHAUSTS, STOCK_RIMS, STOCK_EXHAUSTS, body, wheel, exhaust };
})();
