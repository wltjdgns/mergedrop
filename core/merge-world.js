// The only file that talks to the physics library (matter.js, a global in the browser, tests/vendor in node).
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const Matter = inNode ? require('../../tests/vendor/matter.min.js') : root.Matter;
  const R = inNode ? require('./merge-rules.js') : root.MergeRules;
  const { Engine, Bodies, Body, Composite, Sleeping } = Matter;

  const STEP_MS = 1000 / 120;
  const STEP_UNITS = 25000; // time is kept in 1/3 µs so one step is an exact integer and any dt chopping adds up the same
  // ponytail: tuning knobs for the physics feel
  const MAX_STEPS_PER_CALL = 30; // 250 ms; time beyond that in one call (hidden tab, stall) is dropped
  const WALL = 200;
  const MAX_SPEED = 16; // units per 1/60 s; free fall from the top reaches about 14
  const CIRCLE_SIDES = 32;
  const TOUCH = 0.6;
  const EDGE = 0.5; // new bodies start this far from the walls so they do not begin in contact // gap still counted as touching
  const BODY = { restitution: 0.08, friction: 0.25, frictionStatic: 0.5, frictionAir: 0.012, density: 0.001, sleepThreshold: 90 };
  Sleeping._motionSleepThreshold = 0.02; // only slower than about 8 units/s for 90 steps (0.75 s) counts as resting
  const SHAKE_MS = 480, SHAKE_PERIOD_MS = 160, SHAKE_ACCEL = 0.005, SHAKE_LIFT = 2;

  function create({ width = R.WORLD.width, height = R.WORLD.height, seed = 1, lineY = R.WORLD.lineY, dropY = R.WORLD.dropY } = {}) {
    // Sleeping stops the slow creep of resting piles; anything that changes the pile wakes everyone (wakeAll).
    const engine = Engine.create({ positionIterations: 8, velocityIterations: 6, enableSleeping: true });
    const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.3, restitution: 0.05 });
    Composite.add(engine.world, [
      wall(-WALL / 2, height / 2, WALL, height + 2 * WALL),
      wall(width + WALL / 2, height / 2, WALL, height + 2 * WALL),
      wall(width / 2, height + WALL / 2, width + 2 * WALL, WALL),
      wall(width / 2, -WALL / 2, width + 2 * WALL, WALL),
    ]);

    const rng = R.makeRng(seed);
    let list = [];
    const views = [];
    let events = [];
    let steps = 0, acc = 0, nextId = 1, lastDrop = -Infinity, shakeAt = -Infinity;

    const world = {
      width, height, lineY, dropY,
      score: 0, maxTier: 0, over: false, timeMs: 0, danger: 0,
      current: R.nextTier(rng), next: R.nextTier(rng),
    };

    function add(tier, x, y, vel) {
      const r = R.radius(tier);
      const body = Bodies.circle(Math.min(width - r - EDGE, Math.max(r + EDGE, x)), Math.min(height - r - EDGE, Math.max(r + EDGE, y)), r, BODY, CIRCLE_SIDES);
      // a flat side down, so a lone body rests instead of tipping off a vertex (matter puts a vertex down when sides % 4 == 2)
      if (body.vertices.length % 4 === 2) Body.rotate(body, Math.PI / body.vertices.length);
      Composite.add(engine.world, body);
      if (vel) Body.setVelocity(body, vel);
      list.push({ id: nextId++, tier, r, born: world.timeMs, above: -1, body, gone: false });
      if (tier > world.maxTier) world.maxTier = tier;
    }

    function remove(e) {
      e.gone = true;
      Composite.remove(engine.world, e.body);
      wakeAll();
    }

    function wakeAll() {
      for (const e of list) if (e.body.isSleeping) Sleeping.set(e.body, false);
    }

    function mergeTouching() {
      const n = list.length;
      let births = null, removed = false;
      for (let i = 0; i < n; i++) {
        const a = list[i];
        if (a.gone) continue;
        for (let j = i + 1; j < n; j++) {
          const b = list[j];
          if (b.gone || b.tier !== a.tier) continue;
          const dx = b.body.position.x - a.body.position.x, dy = b.body.position.y - a.body.position.y, reach = a.r + b.r + TOUCH;
          if (dx * dx + dy * dy > reach * reach) continue;
          const x = (a.body.position.x + b.body.position.x) / 2, y = (a.body.position.y + b.body.position.y) / 2;
          const va = Body.getVelocity(a.body), vb = Body.getVelocity(b.body);
          remove(a); remove(b); removed = true;
          if (a.tier === R.MAX_TIER) {
            world.score += R.SUN_PAIR_SCORE;
            events.push({ x, y, tier: a.tier, score: R.SUN_PAIR_SCORE, vanish: true });
          } else {
            const tier = a.tier + 1, score = R.mergeScore(tier);
            world.score += score;
            (births || (births = [])).push([tier, x, y, { x: (va.x + vb.x) / 2, y: (va.y + vb.y) / 2 }]);
            events.push({ x, y, tier, score });
          }
          break;
        }
      }
      if (removed) list = list.filter(e => !e.gone);
      if (births) births.forEach(([tier, x, y, v]) => add(tier, x, y, v));
    }

    function shakeForce() {
      const t = world.timeMs - shakeAt;
      if (t >= SHAKE_MS) return;
      const dv = SHAKE_ACCEL * STEP_MS * (1000 / 60) * Math.sin((2 * Math.PI * t) / SHAKE_PERIOD_MS);
      for (const e of list) {
        const v = Body.getVelocity(e.body);
        Body.setVelocity(e.body, { x: v.x + dv, y: t === 0 ? v.y - SHAKE_LIFT : v.y });
      }
    }

    // ponytail: a heavy pile or a fresh merge can press a body up to ~12 units into a wall in matter's solver,
    // so after each step anything past a wall is put back on it (velocity into the wall dropped); a better solver would not need this.
    function capSpeedKeepInside() {
      for (const e of list) {
        const v = Body.getVelocity(e.body), s = Math.hypot(v.x, v.y);
        if (s > MAX_SPEED) Body.setVelocity(e.body, { x: (v.x * MAX_SPEED) / s, y: (v.y * MAX_SPEED) / s });
        const p = e.body.position, r = e.r;
        const x = Math.min(width - r, Math.max(r, p.x)), y = Math.min(height - r, Math.max(r, p.y));
        if (x === p.x && y === p.y) continue;
        Body.setPosition(e.body, { x, y });
        const u = Body.getVelocity(e.body);
        Body.setVelocity(e.body, { x: x !== p.x ? 0 : u.x, y: y !== p.y ? 0 : u.y });
      }
    }

    function watchLine() {
      let danger = 0;
      for (const e of list) {
        const p = e.body.position;
        if (world.timeMs - e.born >= R.GRACE_MS && R.aboveLine(p.y, e.r, lineY)) {
          if (e.above < 0) e.above = world.timeMs;
          const held = world.timeMs - e.above;
          if (held > R.OVER_MS) world.over = true;
          danger = Math.max(danger, Math.min(1, held / R.OVER_MS));
        } else e.above = -1;
      }
      world.danger = danger;
    }

    function tick() {
      shakeForce();
      Engine.update(engine, STEP_MS);
      capSpeedKeepInside();
      steps++;
      world.timeMs = (steps * 1000) / 120;
      mergeTouching();
      watchLine();
    }

    world.step = dtMs => {
      if (world.over || !(dtMs > 0)) return 0;
      acc = Math.min(acc + Math.round(dtMs * 3000), (MAX_STEPS_PER_CALL + 1) * STEP_UNITS - 1);
      let n = 0;
      while (acc >= STEP_UNITS && !world.over) {
        acc -= STEP_UNITS;
        tick();
        n++;
      }
      if (world.over) acc = 0;
      return n;
    };

    world.canDrop = () => !world.over && world.timeMs - lastDrop >= R.DROP_COOLDOWN_MS;

    world.drop = (x, tier) => {
      if (!world.canDrop()) return false;
      const t = tier || world.current;
      add(t, R.clampX(x, t, width), dropY);
      lastDrop = world.timeMs;
      world.current = world.next;
      world.next = R.nextTier(rng);
      return true;
    };

    // Live view, rewritten on every call (no allocation once warmed up).
    world.bodies = () => {
      views.length = list.length;
      for (let i = 0; i < list.length; i++) {
        const e = list[i], v = views[i] || (views[i] = {});
        v.id = e.id; v.tier = e.tier; v.r = e.r; v.bornMs = e.born;
        v.x = e.body.position.x; v.y = e.body.position.y; v.angle = e.body.angle;
      }
      return views;
    };

    world.events = () => {
      if (!events.length) return events;
      const out = events;
      events = [];
      return out;
    };

    world.shake = () => {
      if (world.over || !list.length) return false;
      shakeAt = world.timeMs;
      wakeAll();
      return true;
    };

    world.clearSmallest = () => {
      if (world.over || !list.length) return 0;
      let min = Infinity;
      for (const e of list) min = Math.min(min, e.tier);
      const doomed = list.filter(e => e.tier === min);
      doomed.forEach(remove);
      list = list.filter(e => !e.gone);
      return doomed.length;
    };

    return world;
  }

  const api = { create, STEP_MS };
  if (inNode) module.exports = api;
  else root.MergeWorld = api;
})(typeof window !== 'undefined' ? window : globalThis);
