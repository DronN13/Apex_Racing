/* Apex Racing: соперники. Гоночная траектория, профиль скорости, та же физика, что у игрока. */
window.ApexAI = (() => {
  const G = 9.81;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LEVEL = { easy:{ power:.78, corner:.6, brake:.5 }, medium:{ power:.94, corner:.74, brake:.62 }, hard:{ power:1.04, corner:.86, brake:.74 } };

  // Траектория с наименьшей кривизной внутри ширины дороги: поздние апексы получаются сами
  function racingLine(track) {
    if (track.racing) return track.racing;
    const s = track.samples, n = s.length, limit = Math.max(0, track.width * .5 - 2.2), d = new Float64Array(n);
    const ds = track.length / n, span = Math.max(3, Math.round(16 / ds));
    const px = i => s[i].p.x + s[i].right.x * d[i], pz = i => s[i].p.z + s[i].right.z * d[i];
    for (let pass = 0; pass < 220; pass++) {
      const k = pass < 150 ? span : Math.max(2, span >> 1);
      for (let i = 0; i < n; i++) {
        const a = (i - k + n) % n, b = (i + k) % n;
        const mx = (px(a) + px(b)) / 2, mz = (pz(a) + pz(b)) / 2;
        const move = (mx - px(i)) * s[i].right.x + (mz - pz(i)) * s[i].right.z;
        d[i] = clamp(d[i] + move * .5, -limit, limit);
      }
    }
    // Радиус поворота траектории в каждой точке
    const radius = new Float64Array(n), h = Math.max(2, Math.round(9 / ds));
    for (let i = 0; i < n; i++) {
      const a = (i - h + n) % n, b = (i + h) % n;
      const ax = px(a), az = pz(a), bx = px(i), bz = pz(i), cx = px(b), cz = pz(b);
      const ab = Math.hypot(bx-ax, bz-az), bc = Math.hypot(cx-bx, cz-bz), ca = Math.hypot(ax-cx, az-cz);
      const area = Math.abs((bx-ax)*(cz-az) - (bz-az)*(cx-ax)) / 2;
      radius[i] = area < 1e-4 ? 1e5 : ab * bc * ca / (4 * area);
    }
    return (track.racing = { d, radius, ds, limit });
  }

  // Скорость в каждой точке: предел поворота плюс заблаговременное торможение
  function speedProfile(line, mu, level, top) {
    const n = line.radius.length, v = new Float64Array(n);
    for (let i = 0; i < n; i++) v[i] = Math.min(top, Math.sqrt(mu * level.corner * G * line.radius[i]));
    const decel = mu * G * level.brake;
    // В повороте часть сцепления уже занята, поэтому тормозить можно слабее
    for (let i = 2 * n - 1; i >= 0; i--) {
      const next = v[(i+1) % n], used = Math.min(1, next * next / (line.radius[i % n] * mu * G));
      v[i % n] = Math.min(v[i % n], Math.sqrt(next * next + 2 * decel * Math.max(.25, Math.sqrt(1 - used * used)) * line.ds));
    }
    return v;
  }

  // Координаты точки относительно прямоугольной зоны (трамплин, яма)
  function local(zone, x, z) {
    const dx = x - zone.x, dz = z - zone.z, c = Math.cos(zone.yaw), s = Math.sin(zone.yaw);
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }

  function update(dt, { track, cars, player, stats, difficulty, rain }) {
    const samples = track.samples, n = samples.length, line = racingLine(track), level = LEVEL[difficulty] || LEVEL.medium;
    const wrap = i => ((i % n) + n) % n;
    const grip = (track.grip || 1) * (rain ? .75 : 1);
    const mu = stats.grip * grip, top = stats.topSpeed / 3.6 * Math.min(1, level.power + .02);
    const key = mu.toFixed(2) + difficulty + top.toFixed(0);
    if (track.aiKey !== key) { track.aiKey = key; track.aiSpeed = speedProfile(line, mu, level, top); }

    for (const ai of cars) {
      // Ближайшая точка рядом с прошлой: на шпильке нельзя перескочить на соседний участок
      let idx = wrap(ai.trackIndex || 0), best = Infinity, from = idx;
      for (let o = -12; o <= 60; o++) {
        const j = wrap(from + o), p = samples[j].p, dist = (ai.pos.x-p.x)**2 + (ai.pos.z-p.z)**2;
        if (dist < best) { best = dist; idx = j; }
      }
      ai.trackIndex = idx;
      const curT = idx / n;
      if (ai.lastT > .85 && curT < .15) ai.lap++;
      else if (ai.lastT < .15 && curT > .85) ai.lap--;
      ai.lastT = ai.t = curT; ai.totalProgress = ai.lap - 1 + curT;

      const sm = samples[idx];
      const fx = Math.sin(ai.yaw), fz = Math.cos(ai.yaw);
      const phys = ai.phys || (ai.phys = { vx:0, vy:0, r:0 });
      phys.vx = ai.vel.x * fx + ai.vel.z * fz; phys.vy = ai.vel.x * fz - ai.vel.z * fx;
      const v = Math.max(0, phys.vx);
      const offset = (ai.pos.x - sm.p.x) * sm.right.x + (ai.pos.z - sm.p.z) * sm.right.z;
      const look = Math.max(2, Math.round((4.5 + v * .36) / line.ds));

      // Обгон и объезд: машины впереди и предметы на дороге
      const reach = 10 + v * .9, edge = track.width * .5 - 1.4;
      let want = line.d[wrap(idx + look)], follow = Infinity, nearest = Infinity;
      const things = [];
      for (const other of [player, ...cars]) if (other && other !== ai && other.pos) things.push({ x:other.pos.x, z:other.pos.z, r:1.25, speed:other.speed || 0, car:true });
      for (const c of track.colliders) if ((c.x-ai.pos.x)**2 + (c.z-ai.pos.z)**2 < reach * reach) things.push({ x:c.x, z:c.z, r:c.r, speed:0 });
      for (const z of track.zones || []) if (z.kind === 'oil' && (z.x-ai.pos.x)**2 + (z.z-ai.pos.z)**2 < reach * reach) things.push({ x:z.x, z:z.z, r:2, speed:99 });
      for (const t of things) {
        const dx = t.x - ai.pos.x, dz = t.z - ai.pos.z, ahead = dx * fx + dz * fz;
        if (ahead < .5 || ahead > reach || ahead >= nearest) continue;
        const side = offset + dx * sm.right.x + dz * sm.right.z;   // положение помехи поперёк дороги
        const room = t.r + 1.5;
        if (Math.abs(side) > track.width * .5 + t.r || Math.abs(side - want) > room) continue;
        nearest = ahead;
        const plus = side + room, minus = side - room;
        const fits = [plus, minus].filter(x => Math.abs(x) <= edge);
        if (fits.length) {
          want = fits.sort((a,b) => Math.abs(a - offset) - Math.abs(b - offset))[0];
          if (Math.abs(offset - side) < room * .8 && ahead < 6 + v * .25) follow = Math.max(4, t.speed + 2);
        } else { want = clamp(side > 0 ? minus : plus, -edge, edge); follow = t.car ? Math.max(3, t.speed) : 5; }
      }
      ai.lane = ai.lane === undefined ? offset : ai.lane + clamp(want - ai.lane, -7 * dt, 7 * dt);

      // Руление: на точку впереди
      const ts = samples[wrap(idx + look)];
      const tx = ts.p.x + ts.right.x * ai.lane - ai.pos.x, tz = ts.p.z + ts.right.z * ai.lane - ai.pos.z;
      let alpha = Math.atan2(tx, tz) - ai.yaw; alpha = Math.atan2(Math.sin(alpha), Math.cos(alpha));
      const wheelBase = ai.wheelBase || 2.7;
      const lock = Math.min(.58, .9 * wheelBase * mu * G / Math.max(1, v * v) + .06);
      const steer = clamp(Math.atan2(2 * wheelBase * Math.sin(alpha), Math.max(4, Math.hypot(tx, tz))) / lock, -1, 1);

      let goal = Math.min(track.aiSpeed[wrap(idx + Math.round(v * .12 / line.ds))], follow);
      if (Math.abs(alpha) > .6) goal = Math.min(goal, 14);
      // Несёт наружу: сбросить скорость, пока не вернулся в траекторию
      if (Math.abs(offset) > track.width * .5 - 1.3 && offset * (ai.vel.x * sm.right.x + ai.vel.z * sm.right.z) > 0) goal = Math.min(goal, v * .9);
      // Перед ямой нужен разбег
      for (const pit of track.pits || []) if ((pit.x-ai.pos.x)**2 + (pit.z-ai.pos.z)**2 < 3600) goal = Math.max(goal, pit.minSpeed * 1.25);
      const input = { throttle: v < goal ? clamp((goal - v) / 3 + .25, 0, 1) : 0, brake: v > goal + 1 ? clamp((v - goal) / 6, .1, 1) * (1 - .45 * Math.abs(steer)) : 0, steer, handbrake:false, boost:false };

      const slope = sm.tan.y * (fx * sm.tan.x + fz * sm.tan.z);
      const zone = ai.airborne ? null : (track.zones || []).find(z => { const p = local(z, ai.pos.x, ai.pos.z); return Math.abs(p.x) <= z.halfW && Math.abs(p.z) <= z.halfL; });
      if (zone?.kind === 'boost' && phys.vx > 3 && phys.vx < top * 1.25) phys.vx += 16 * dt;
      ApexPhysics.advance(phys, { mass: stats.mass + 80, power: stats.hp * 745.7 * level.power, topMs: top, mu: stats.grip * 1.03,
        drive:'AWD', clA:.6, cdA:.7, wheelBase }, input, { grip: grip * (zone?.kind === 'oil' ? .4 : 1), slope, onGround: !ai.airborne }, dt);
      ai.yaw += phys.dyaw;
      const nx = Math.sin(ai.yaw), nz = Math.cos(ai.yaw);
      ai.vel.set(nx * phys.vx + nz * phys.vy, 0, nz * phys.vx - nx * phys.vy);
      ai.pos.x += ai.vel.x * dt; ai.pos.z += ai.vel.z * dt;
      ai.speed = phys.vx;

      // Ограждения и препятствия
      const wall = track.width * .5 + .2, off = (ai.pos.x - sm.p.x) * sm.right.x + (ai.pos.z - sm.p.z) * sm.right.z;
      if (Math.abs(off) > wall) {
        const push = off - Math.sign(off) * wall, dir = -Math.sign(off);
        ai.pos.x -= sm.right.x * push; ai.pos.z -= sm.right.z * push;
        ApexPhysics.bounce(ai.vel, sm.right.x * dir, sm.right.z * dir, .15, .15);
      }
      for (const c of track.colliders) {
        const dx = ai.pos.x - c.x, dz = ai.pos.z - c.z, min = c.r + 1.15;
        if (dx*dx + dz*dz >= min*min) continue;
        const dist = Math.sqrt(dx*dx + dz*dz) || 1;
        ai.pos.x = c.x + dx / dist * min; ai.pos.z = c.z + dz / dist * min;
        ApexPhysics.bounce(ai.vel, dx / dist, dz / dist, .2, .25);
      }

      // Высота: дорога, трамплины, полёт
      let ground = sm.p.y, slopePitch = 0;
      for (const r of track.jumpRamps || []) {
        const p = local(r, ai.pos.x, ai.pos.z);
        if (Math.abs(p.x) <= r.halfW && Math.abs(p.z) <= r.halfL) { const y = (r.y ?? sm.p.y) + (p.z + r.halfL) * r.rise / r.length; if (y >= ground && y - ai.pos.y < .9) { ground = y; slopePitch = -Math.atan(r.rise / r.length); ai.onRamp = r; } }
      }
      const lift = ai.jumpVelocity || 0;
      if (ai.onRamp && ground === sm.p.y) { ai.jumpVelocity = Math.max(0, phys.vx) * ai.onRamp.rise / ai.onRamp.length; ai.onRamp = null; }
      ai.airborne = (ai.jumpVelocity || 0) !== 0 || ai.pos.y > ground + .9;
      if (ai.airborne) {
        ai.pos.y += (ai.jumpVelocity || 0) * dt; ai.jumpVelocity = (ai.jumpVelocity || lift) - G * dt;
        if (ai.pos.y <= ground) { ai.pos.y = ground; ai.jumpVelocity = 0; ai.airborne = false; }
      } else ai.pos.y += (ground - ai.pos.y) * Math.min(1, dt * 14);

      // Застрял, развернулся или упал в яму: возвращаемся на траекторию
      const inPit = !ai.airborne && (track.pits || []).find(pit => { const p = local(pit, ai.pos.x, ai.pos.z); return Math.abs(p.x) <= pit.halfW && Math.abs(p.z) <= pit.halfL; });
      ai.stuck = (v < 1.2 || nx * sm.tan.x + nz * sm.tan.z < -.2) ? (ai.stuck || 0) + dt : 0;
      if (inPit || ai.stuck > 2.5) {
        const back = inPit ? wrap(idx - Math.round(35 / line.ds)) : idx, b = samples[back];
        ai.pos.set(b.p.x + b.right.x * line.d[back], b.p.y, b.p.z + b.right.z * line.d[back]);
        ai.yaw = Math.atan2(b.tan.x, b.tan.z);
        const restart = inPit ? inPit.minSpeed * 1.3 : 8;
        ai.vel.set(b.tan.x * restart, 0, b.tan.z * restart);
        ai.phys = null; ai.lane = line.d[back]; ai.stuck = 0; ai.trackIndex = back;
      }

      ai.mesh.root.position.copy(ai.pos);
      ai.mesh.root.rotation.order = 'YXZ';
      ai.mesh.root.rotation.set(slopePitch, ai.yaw, 0);
      ai.mesh.wheels.forEach(w => { w.spinGroup.rotation.x += phys.vx * dt * 2.6; if (w.front) w.steerPivot.rotation.y = phys.delta || 0; });
    }

    // Боты не проезжают друг сквозь друга
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j], dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d2 = dx*dx + dz*dz;
      if (d2 >= 7.3 || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = (2.7 - d) / 2;
      a.pos.x += nx * push; a.pos.z += nz * push; b.pos.x -= nx * push; b.pos.z -= nz * push;
      const rel = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;
      if (rel < 0) { a.vel.x -= nx * rel * .55; a.vel.z -= nz * rel * .55; b.vel.x += nx * rel * .55; b.vel.z += nz * rel * .55; }
    }
  }

  return { update, racingLine, local };
})();
