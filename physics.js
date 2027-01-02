/* Apex Racing: физика автомобиля (СИ). Двухколёсная модель с насыщением шин,
   кругом трения, переносом веса, передачами и аэродинамикой. Без зависимости от THREE.
   vx — вдоль машины, vy — влево, r — скорость рыскания (влево положительная). */
(function (root) {
  const G = 9.81, RHO = 1.225, STEP = 1 / 240;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const GEARS = [3.40, 2.25, 1.70, 1.36, 1.14, 1.00];

  // Боковая сила шины в долях от максимума: растёт до угла увода ~8°, затем слегка спадает
  const tire = alpha => Math.sin(1.45 * Math.atan(11 * alpha));

  // Крутящий момент: доля от пика в зависимости от оборотов (0..1); мощность максимальна у отсечки
  const torqueCurve = rpm => 0.72 + 1.1 * rpm - 0.86 * rpm * rpm;
  const PEAK = 0.9 * torqueCurve(0.9);

  function gearbox(car, speed, topMs) {
    const rpmAt = g => speed * GEARS[g] / (topMs * GEARS[GEARS.length - 1]);
    let g = car.gearIndex || 0;
    if (rpmAt(g) > 0.94 && g < GEARS.length - 1) g++;
    else if (g > 0 && rpmAt(g - 1) < 0.80) g--;
    car.gearIndex = g;
    return { g, rpm: clamp(rpmAt(g), 0.18, 1.02) };
  }

  /* spec: mass, power (Вт), topMs, mu, drive, clA (прижим), cdA, wheelBase
     input: throttle, brake, steer (-1..1), handbrake, boost
     env: grip (покрытие), slope (синус уклона вдоль машины), onGround */
  function step(state, spec, input, env, dt) {
    const L = spec.wheelBase, a = L * 0.48, b = L - a, h = 0.48, m = spec.mass;
    const Iz = m * a * b * 1.15;
    let { vx, vy, r } = state;
    const speed = Math.hypot(vx, vy);
    const dir = vx >= 0 ? 1 : -1;

    // Занос: ручник срывает корму, дальше машина скользит боком и почти не теряет скорость.
    // Заканчивается сам, когда кнопка отпущена и машина выровнялась.
    const slipNow = Math.atan2(vy, vx);
    if (env.onGround === false || speed < 6 || vx <= 0) state.drift = false;
    else if (input.handbrake) state.drift = true;
    else if (Math.abs(slipNow) < 0.12 || input.brake > 0) state.drift = false;
    if (state.drift) return driftStep(state, spec, input, env, dt, speed, slipNow);

    // Руль: на скорости угол ограничен, чтобы клавиатура не срывала машину мгновенно
    const mu = spec.mu * env.grip;
    const lock = Math.min(0.58, 0.9 * L * mu * G / Math.max(1, vx * vx) + 0.06);
    let target = input.steer * lock;
    if (Math.abs(vy) > 2 && vx > 5) target += clamp(Math.atan2(vy, vx) * 0.55, -0.35, 0.35); // помощь контрруля
    state.delta = (state.delta || 0) + clamp(target - (state.delta || 0), -3.2 * dt, 3.2 * dt);
    const delta = state.delta;

    const drag = 0.5 * RHO * spec.cdA * speed * speed;
    const down = 0.5 * RHO * spec.clA * speed * speed;
    const air = env.onGround === false;

    // Нагрузка на оси с переносом веса от разгона и торможения
    const transfer = m * (state.ax || 0) * h / L;
    const Nf = air ? 0 : Math.max(m * G * 0.08, m * G * b / L - transfer + down * 0.45);
    const Nr = air ? 0 : Math.max(m * G * 0.08, m * G * a / L + transfer + down * 0.55);

    // Передачи и тяга
    const gb = gearbox(state, Math.abs(vx), spec.topMs);
    let drive = 0;
    const power = spec.power * (input.boost ? 1.6 : 1);
    const top = spec.topMs * (input.boost ? 1.2 : 1);
    let reverse = false;
    if (input.throttle > 0 && vx > -0.5) {
      // Трогаемся с подгазовкой: на первой передаче сцепление проскальзывает и мотор держит обороты
      const revs = gb.g === 0 ? Math.max(gb.rpm, 0.55 * input.throttle) : gb.rpm;
      const wheelPower = power * 0.88 * revs * torqueCurve(revs) / PEAK;
      drive = input.throttle * Math.min(wheelPower / Math.max(Math.abs(vx), 7), m * 14);
      if (vx >= top) drive = 0;
    }
    // нитро толкает и там, где мотор уже упирается в сцепление шин
    const push = input.boost && input.throttle > 0 && vx > 2 && vx < top && env.onGround !== false ? m * 3.5 : 0;
    let brake = 0;
    if (input.brake > 0) {
      if (vx > 0.6) brake = input.brake * mu * (Nf + Nr) * 0.96;
      else { reverse = true; drive = vx > -14 ? -input.brake * Math.min(m * 5, power / 8) : 0; }
    }
    if (input.throttle > 0 && vx < -0.5) brake = input.throttle * mu * (Nf + Nr) * 0.9;

    const split = spec.drive === 'FWD' ? 1 : spec.drive === 'AWD' ? 0.42 : 0;
    let Fxf = drive * split - brake * 0.64 * dir;
    let Fxr = drive * (1 - split) - brake * 0.36 * dir;
    // Антипробуксовка и АБС не дают продольной силе съесть весь круг трения
    const capF = mu * Nf, capR = mu * Nr * 1.1;      // задние шины шире: без руля машину не разворачивает
    const u = Math.max(Math.abs(vx), 3);
    const slipF = Math.atan2(vy + a * r, u) - delta * dir, slipR = Math.atan2(vy - b * r, u);
    // Антипробуксовка: чем сильнее нагружены шины вбок, тем меньше тяги им достаётся
    const usageF = Math.min(1, Math.abs(tire(slipF))), usageR = Math.min(1, Math.abs(tire(slipR)));
    const limit = (cap, fx, usage) => clamp(fx, -cap * (0.95 - 0.3 * usage), cap * (fx * dir > 0 ? 0.92 - 0.65 * usage : 0.95 - 0.3 * usage));
    Fxf = limit(capF, Fxf, usageF);
    Fxr = limit(capR, Fxr, usageR);
    const lat = (cap, fx) => Math.sqrt(Math.max(0, cap * cap - fx * fx));
    let latF = lat(capF, Fxf), latR = lat(capR, Fxr);
    if (input.handbrake) {                       // задние колёса заблокированы
      Fxr = -Math.sign(vx) * capR * 0.55 * Math.min(1, Math.abs(vx));
      latR = capR * 0.5;
    }

    const Fyf = -latF * tire(slipF);
    const Fyr = -latR * tire(slipR);

    const rolling = air || speed < 0.05 ? 0 : 0.015 * m * G * (env.grip < 0.9 ? 2.4 : 1) * dir;
    const gravity = air ? 0 : -m * G * (env.slope || 0);
    const Fx = Fxf * Math.cos(delta) + Fxr - Fyf * Math.sin(delta) - drag * (speed ? vx / speed : 0) - rolling + gravity + push;
    const Fy = air ? -drag * (speed ? vy / speed : 0) : Fyf * Math.cos(delta) + Fyr + Fxf * Math.sin(delta);

    const ax = Fx / m, ay = Fy / m;
    let nvx = vx + (ax + vy * r) * dt;
    let nvy = vy + (ay - vx * r) * dt;
    let nr = air ? r : r + (a * (Fyf * Math.cos(delta) + Fxf * Math.sin(delta)) - b * Fyr) / Iz * dt;

    // На малой скорости формулы увода неустойчивы: переходим к чистому качению
    if (!air) {
      const k = clamp((5 - Math.abs(nvx)) / 4, 0, 1);
      if (k > 0) {
        const kin = nvx * Math.tan(delta) / L, blend = Math.min(1, k * 20 * dt);
        nr += (kin - nr) * blend;
        nvy += (kin * b - nvy) * blend;
      }
    }
    // Остановка без дрожания
    const idle = !input.throttle && !input.brake;
    if (!air && idle && Math.abs(nvx) < 0.15 && Math.abs(env.slope || 0) < 0.04) { nvx = 0; nvy = 0; nr = 0; }
    if (input.brake > 0 && !reverse && vx > 0 && nvx < 0) nvx = 0;

    state.vx = nvx; state.vy = nvy; state.r = nr;
    state.ax = (state.ax || 0) + (ax - (state.ax || 0)) * Math.min(1, dt * 10);
    state.ay = (state.ay || 0) + (ay - (state.ay || 0)) * Math.min(1, dt * 10);
    state.rpm = input.throttle > 0 && gb.g === 0 ? Math.max(gb.rpm, 0.55 * input.throttle) : gb.rpm; state.gear = nvx < -0.5 ? 'R' : gb.g + 1;
    state.dyaw = (state.dyaw || 0) + nr * dt;
    return state;
  }

  function driftStep(state, spec, input, env, dt, speed, slip) {
    const grip = clamp(env.grip, 0.4, 1);
    const targetR = input.steer ? input.steer * 1.55 : clamp(slip * 2.2, -1.5, 1.5);
    let r = state.r + (targetR - state.r) * Math.min(1, dt * 6);
    const catchUp = (input.handbrake ? 1.7 : 3.2) * grip;      // как быстро траектория догоняет нос
    slip = clamp(slip - (r + catchUp * slip) * dt, -0.85, 0.85);
    const top = spec.topMs * (input.boost ? 1.2 : 1);
    let accel = input.throttle > 0 ? (speed < top ? (input.boost ? 5 : input.handbrake ? -0.6 : 1.5) : 0) : -2.5;
    accel -= Math.abs(slip) * 1.2;
    const v = Math.max(0, speed + accel * dt);
    state.vx = v * Math.cos(slip); state.vy = v * Math.sin(slip); state.r = r;
    state.delta = (state.delta || 0) + clamp(input.steer * 0.4 - slip * 0.6 - (state.delta || 0), -3.2 * dt, 3.2 * dt);
    state.ax = (state.ax || 0) * (1 - Math.min(1, dt * 10));
    state.ay = (state.ay || 0) + (v * r - (state.ay || 0)) * Math.min(1, dt * 10);
    const gb = gearbox(state, state.vx, spec.topMs);
    state.rpm = input.throttle > 0 ? Math.min(1.02, gb.rpm + 0.12) : gb.rpm; state.gear = gb.g + 1;
    state.dyaw = (state.dyaw || 0) + r * dt;
    return state;
  }

  // Несколько мелких шагов на кадр: расчёт не зависит от FPS
  function advance(state, spec, input, env, dt) {
    const n = Math.max(1, Math.ceil(dt / STEP));
    state.dyaw = 0;
    for (let i = 0; i < n; i++) step(state, spec, input, env, dt / n);
    return state;
  }

  // Удар о неподвижное препятствие: нормаль (nx,nz) направлена от препятствия к машине
  function bounce(vel, nx, nz, restitution = 0.25, friction = 0.25) {
    const vn = vel.x * nx + vel.z * nz;
    if (vn >= 0) return 0;
    const tx = vel.x - nx * vn, tz = vel.z - nz * vn, t = Math.hypot(tx, tz);
    const keep = t > 0 ? Math.max(0, t - friction * (1 + restitution) * -vn) / t : 0;
    vel.x = tx * keep - nx * vn * restitution;
    vel.z = tz * keep - nz * vn * restitution;
    return -vn;
  }

  // Скорость, на которой поворот радиуса R ещё проходится
  const cornerSpeed = (radius, mu) => Math.sqrt(mu * G * radius);

  const api = { G, step, advance, bounce, cornerSpeed, tire };
  if (typeof module !== 'undefined') module.exports = api; else root.ApexPhysics = api;
})(typeof window !== 'undefined' ? window : globalThis);
