const MC_TAU = Math.PI * 2;
const MC_PAD = 6; // world units of frame around the container
const MC_FX = 24;
const MC_FONT = '700 15px "IBM Plex Sans KR", "Pretendard", sans-serif';
const MC_DASH = [7, 6];
const MC_NO_DASH = [];
// Star field in world units, fixed so every frame draws the same sky.
const MC_STARS = (() => { const g = MergeRules.makeRng(77); return Array.from({ length: 36 }, () => [g() * MergeRules.WORLD.width, g() * MergeRules.WORLD.height, 0.6 + g() * 0.9, 0.25 + g() * 0.5]); })();

// 테마가 바뀌면 색을 다시 읽는다 (첫 그리기 때도 읽음)
let MC_pal = null;
window.addEventListener('jikeho-theme', () => { MC_pal = null; });
function MC_useTheme() {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    const on = () => setN(k => k + 1);
    window.addEventListener('jikeho-theme', on);
    return () => window.removeEventListener('jikeho-theme', on);
  }, []);
  return n;
}
function MC_palette() {
  if (MC_pal) return MC_pal;
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  MC_pal = {
    body: MergeRules.TIERS.map(t => v(t.color)), mark: MergeRules.TIERS.map(t => v(t.mark)),
    tube: v('--tube'), tubeEdge: v('--tube-edge'), star: v('--star'), line: v('--line'), lineCalm: v('--line-calm'), guide: v('--guide'),
    warn: v('--warn'), flash: v('--flash'), floatInk: v('--float-ink'), floatEdge: v('--float-edge'),
    light: v('--light'), shade: v('--shade'), dark: v('--dark'), cloud: v('--cloud'), storm: v('--storm'), corona: v('--corona'), rim: v('--rim'),
  };
  return MC_pal;
}

// Gradients in unit space (drawn after scaling by the radius), made once per context.
function MC_grads(ctx) {
  const P = MC_palette();
  if (ctx.__mcGrads && ctx.__mcGrads.P === P) return ctx.__mcGrads;
  const shade = ctx.createRadialGradient(-0.38, -0.42, 0.05, 0, 0, 1);
  shade.addColorStop(0, P.light);
  shade.addColorStop(0.45, 'rgba(0,0,0,0)');
  shade.addColorStop(1, P.shade);
  const corona = ctx.createRadialGradient(0, 0, 0.85, 0, 0, 1.22);
  corona.addColorStop(0, P.corona);
  corona.addColorStop(1, 'rgba(0,0,0,0)');
  const core = ctx.createRadialGradient(-0.2, -0.25, 0.05, 0, 0, 1);
  core.addColorStop(0, P.mark[10]);
  core.addColorStop(1, P.body[10]);
  ctx.__mcGrads = { P, shade, corona, core };
  return ctx.__mcGrads;
}

// Pattern features in unit coordinates: [x, y, rx, ry, rotation]
const MC_FEATURES = {
  1: [[-0.35, -0.3, 0.26, 0.24, 0], [0.38, 0.12, 0.2, 0.18, 0], [-0.1, 0.48, 0.16, 0.14, 0], [0.18, -0.58, 0.12, 0.11, 0], [-0.62, 0.22, 0.1, 0.1, 0]],
  2: [[-0.3, -0.25, 0.34, 0.18, 0.5], [0.35, 0.3, 0.26, 0.14, -0.4], [0.1, -0.6, 0.18, 0.1, 0.2], [-0.45, 0.45, 0.16, 0.09, 1.1], [0.55, -0.2, 0.12, 0.08, 0.9]],
  3: [[0.25, -0.3, 0.3, 0.28, 0], [-0.42, 0.05, 0.2, 0.19, 0], [0.1, 0.45, 0.24, 0.22, 0], [-0.2, -0.62, 0.1, 0.1, 0], [0.62, 0.2, 0.12, 0.11, 0], [-0.55, 0.55, 0.09, 0.09, 0]],
  4: [[-0.2, -0.35, 0.18, 0.17, 0], [0.4, -0.05, 0.14, 0.13, 0], [-0.4, 0.35, 0.22, 0.2, 0], [0.15, 0.5, 0.1, 0.1, 0], [0.5, -0.55, 0.09, 0.08, 0], [-0.65, -0.2, 0.08, 0.08, 0], [0.1, 0.05, 0.07, 0.07, 0]],
  5: [[-0.25, 0.1, 0.3, 0.14, 0.3], [0.35, 0.35, 0.22, 0.1, -0.2], [0.3, -0.25, 0.14, 0.08, 0.6]],
  7: [[-0.35, -0.25, 0.32, 0.4, 0.4], [0.4, 0.2, 0.28, 0.34, -0.3], [-0.15, 0.6, 0.22, 0.14, 0.2], [0.35, -0.6, 0.16, 0.1, 0]],
  11: [[-0.3, -0.2, 0.12, 0.1, 0], [0.35, 0.3, 0.09, 0.08, 0], [0.05, 0.55, 0.07, 0.06, 0]],
};
const MC_BANDS = {
  8: [[-0.55, 0.1], [-0.1, 0.16], [0.42, 0.09]],
  9: [[-0.3, 0.12], [0.1, 0.1]],
  10: [[-0.7, 0.14], [-0.38, 0.12], [-0.05, 0.18], [0.3, 0.12], [0.6, 0.12]],
};

function MC_ellipses(ctx, list) {
  for (let k = 0; k < list.length; k++) {
    const f = list[k];
    ctx.beginPath();
    ctx.ellipse(f[0], f[1], f[2], f[3], f[4], 0, MC_TAU);
    ctx.fill();
  }
}
function MC_bands(ctx, list) {
  for (let k = 0; k < list.length; k++) ctx.fillRect(-1.1, list[k][0], 2.2, list[k][1]);
}

function MC_pattern(ctx, pattern, i, P) {
  const tier = i + 1;
  if (pattern === 'craters') {
    const list = MC_FEATURES[tier];
    ctx.fillStyle = P.mark[i];
    MC_ellipses(ctx, list);
    ctx.fillStyle = P.light;
    for (let k = 0; k < list.length; k++) {
      const f = list[k];
      ctx.beginPath();
      ctx.ellipse(f[0] + f[2] * 0.3, f[1] + f[3] * 0.3, f[2] * 0.55, f[3] * 0.55, 0, 0, MC_TAU);
      ctx.fill();
    }
  } else if (pattern === 'spots') {
    ctx.fillStyle = P.mark[i];
    MC_ellipses(ctx, MC_FEATURES[tier]);
  } else if (pattern === 'cap') {
    ctx.fillStyle = P.dark;
    MC_ellipses(ctx, MC_FEATURES[5]);
    ctx.fillStyle = P.mark[i];
    ctx.beginPath(); ctx.ellipse(0, -0.95, 0.55, 0.26, 0, 0, MC_TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.05, 0.97, 0.38, 0.16, 0, 0, MC_TAU); ctx.fill();
  } else if (pattern === 'haze') {
    ctx.strokeStyle = P.mark[i];
    ctx.lineWidth = 0.17;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(-1.1, k * 0.48 - 0.05);
      ctx.quadraticCurveTo(0, k * 0.48 + 0.22, 1.1, k * 0.48 - 0.1);
      ctx.stroke();
    }
  } else if (pattern === 'land') {
    ctx.fillStyle = P.mark[i];
    MC_ellipses(ctx, MC_FEATURES[7]);
    ctx.strokeStyle = P.cloud;
    ctx.lineWidth = 0.08;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.7, 0.15); ctx.quadraticCurveTo(-0.3, 0.02, 0.05, 0.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.1, -0.35); ctx.quadraticCurveTo(0.4, -0.45, 0.72, -0.3); ctx.stroke();
  } else if (pattern === 'bands') {
    ctx.fillStyle = P.mark[i];
    MC_bands(ctx, MC_BANDS[8]);
    ctx.fillStyle = P.dark;
    ctx.beginPath(); ctx.ellipse(0.3, -0.25, 0.16, 0.09, 0, 0, MC_TAU); ctx.fill();
  } else if (pattern === 'storm') {
    ctx.fillStyle = P.mark[i];
    MC_bands(ctx, MC_BANDS[10]);
    ctx.fillStyle = P.storm;
    ctx.beginPath(); ctx.ellipse(0.32, 0.2, 0.24, 0.13, 0, 0, MC_TAU); ctx.fill();
  } else if (pattern === 'glow') {
    ctx.fillStyle = P.mark[i];
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      ctx.arc(Math.cos(k * 1.05) * 0.55, Math.sin(k * 1.05) * 0.55, 0.13, 0, MC_TAU);
      ctx.fill();
    }
    ctx.fillStyle = P.dark;
    MC_ellipses(ctx, MC_FEATURES[11]);
  }
}

// 밝은 하늘에서 천체 가장자리 (어두운 테마에서는 투명)
function MC_rim(ctx, P, r, rr) {
  ctx.strokeStyle = P.rim;
  ctx.lineWidth = Math.max(0.035, 1 / r);
  ctx.beginPath(); ctx.arc(0, 0, rr, 0, MC_TAU); ctx.stroke();
}

// 토성 고리 반쪽: 가장자리 색을 굵게 깔고 그 위에 고리 색
function MC_ring(ctx, P, i, r, a0, a1) {
  ctx.beginPath(); ctx.ellipse(0, 0, 0.97, 0.3, -0.35, a0, a1);
  ctx.strokeStyle = P.rim;
  ctx.lineWidth = 0.1 + 2 * Math.max(0.035, 1 / r);
  ctx.stroke();
  ctx.strokeStyle = P.mark[i];
  ctx.lineWidth = 0.1;
  ctx.stroke();
}

// One body as a patterned disc; the pattern turns with the body, the light stays top-left.
function MC_drawBody(ctx, tier, x, y, r, angle, alpha) {
  const P = MC_palette(), G = MC_grads(ctx), i = tier - 1, pattern = MergeRules.TIERS[i].pattern;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(r, r);
  if (pattern === 'glow') {
    ctx.fillStyle = G.corona;
    ctx.beginPath(); ctx.arc(0, 0, 1.22, 0, MC_TAU); ctx.fill();
  }
  ctx.save();
  ctx.rotate(angle);
  if (pattern === 'ring') {
    ctx.fillStyle = P.mark[i];
    ctx.globalAlpha = alpha * 0.18;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, MC_TAU); ctx.fill();
    ctx.globalAlpha = alpha;
    MC_ring(ctx, P, i, r, Math.PI, MC_TAU);
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, 0.7, 0, MC_TAU);
    ctx.fillStyle = P.body[i]; ctx.fill(); ctx.clip();
    ctx.fillStyle = P.mark[i];
    MC_bands(ctx, MC_BANDS[9]);
    ctx.fillStyle = G.shade;
    ctx.beginPath(); ctx.arc(0, 0, 0.7, 0, MC_TAU); ctx.fill();
    ctx.restore();
    MC_rim(ctx, P, r, 0.7);
    MC_ring(ctx, P, i, r, 0, Math.PI);
  } else {
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, MC_TAU);
    ctx.fillStyle = pattern === 'glow' ? G.core : P.body[i];
    ctx.fill();
    ctx.clip();
    MC_pattern(ctx, pattern, i, P);
  }
  ctx.restore();
  if (pattern !== 'glow' && pattern !== 'ring') {
    ctx.fillStyle = G.shade;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, MC_TAU); ctx.fill();
  }
  if (pattern !== 'ring') MC_rim(ctx, P, r, 1);
  ctx.restore();
}

function MC_sizeCanvas(canvas, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  return dpr;
}

function BodyIcon({ tier, size = 28 }) {
  const ref = React.useRef(null);
  const theme = MC_useTheme();
  React.useEffect(() => {
    const c = ref.current, dpr = MC_sizeCanvas(c, size, size), ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const r = (size / 2) * (MergeRules.TIERS[tier - 1].pattern === 'glow' ? 0.8 : 0.96);
    MC_drawBody(ctx, tier, size / 2, size / 2, r, 0.35, 1);
  }, [tier, size, theme]);
  return <canvas ref={ref} aria-hidden="true" style={{ display: 'block', width: size, height: size, flexShrink: 0 }} />;
}

// Small-to-large list of the 11 bodies, drawn at a size that grows with the tier.
function TierLadder({ layout = 'grid', maxIcon = 30, current = 0 }) {
  const column = layout === 'column';
  return (
    <ol data-ladder style={{
      listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: column ? 2 : 8,
      gridTemplateColumns: column ? '1fr' : 'repeat(auto-fill, minmax(76px, 1fr))',
    }}>
      {MergeRules.TIERS.map((t, i) => {
        const size = Math.round(maxIcon * (0.5 + (0.5 * t.radius) / MergeRules.TIERS[10].radius));
        return (
          <li key={t.key} data-tier={i + 1} style={{
            display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, fontSize: 13,
            color: current >= i + 1 ? 'var(--ink)' : 'var(--ink-soft)', flexDirection: column ? 'row' : 'column',
          }}>
            <span style={{ width: maxIcon, height: column ? size : maxIcon, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <BodyIcon tier={i + 1} size={size} />
            </span>
            <span style={{ whiteSpace: 'nowrap' }}>{t.name}</span>
          </li>
        );
      })}
    </ol>
  );
}

function MC_frame(ctx, world, view, aim, fx, nowMs) {
  const P = MC_palette();
  const W = world.width, H = world.height, s = view.s;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.setTransform(view.dpr * s, 0, 0, view.dpr * s, view.dpr * view.ox, view.dpr * view.oy);

  ctx.fillStyle = P.tube;
  ctx.beginPath(); ctx.roundRect(-MC_PAD, -MC_PAD, W + 2 * MC_PAD, H + 2 * MC_PAD, [4, 4, 18, 18]); ctx.fill();
  ctx.fillStyle = P.star;
  for (let k = 0; k < MC_STARS.length; k++) {
    const st = MC_STARS[k];
    ctx.globalAlpha = st[3];
    ctx.fillRect(st[0], st[1], st[2], st[2]);
  }
  ctx.globalAlpha = 1;

  if (world.danger > 0) {
    ctx.fillStyle = P.warn;
    ctx.globalAlpha = (0.1 + 0.22 * world.danger) * (0.6 + 0.4 * Math.sin(nowMs / 110));
    ctx.fillRect(0, 0, W, world.lineY);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = world.danger > 0 ? P.line : P.lineCalm;
  ctx.lineWidth = 1.6;
  ctx.setLineDash(MC_DASH);
  ctx.beginPath(); ctx.moveTo(0, world.lineY); ctx.lineTo(W, world.lineY); ctx.stroke();
  ctx.setLineDash(MC_NO_DASH);

  if (!world.over) {
    const tier = world.current, r = MergeRules.radius(tier), x = MergeRules.clampX(aim, tier, W);
    ctx.strokeStyle = P.guide;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, world.dropY + r); ctx.lineTo(x, H); ctx.stroke();
    ctx.globalAlpha = 1;
    MC_drawBody(ctx, tier, x, world.dropY, r, 0, world.canDrop() ? 0.6 : 0.28);
  }

  const bodies = world.bodies();
  for (let k = 0; k < bodies.length; k++) {
    const b = bodies[k];
    MC_drawBody(ctx, b.tier, b.x, b.y, b.r, b.angle, 1);
  }

  ctx.font = MC_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let k = 0; k < fx.length; k++) {
    const f = fx[k];
    if (!f.on) continue;
    const t = nowMs - f.t0;
    if (t > 900) { f.on = false; continue; }
    if (t < 320) {
      ctx.strokeStyle = P.flash;
      ctx.globalAlpha = 1 - t / 320;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.8 + (0.7 * t) / 320), 0, MC_TAU); ctx.stroke();
    }
    ctx.globalAlpha = t < 600 ? 1 : 1 - (t - 600) / 300;
    const y = f.y - f.r * 0.4 - (28 * t) / 900;
    ctx.strokeStyle = P.floatEdge;
    ctx.lineWidth = 4;
    ctx.strokeText(f.label, f.x, y);
    ctx.fillStyle = P.floatInk;
    ctx.fillText(f.label, f.x, y);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = P.tubeEdge;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-MC_PAD, -MC_PAD, W + 2 * MC_PAD, H + 2 * MC_PAD, [4, 4, 18, 18]); ctx.stroke();
}

// Canvas + the single animation loop. `advance(dt)` steps the world; `pausedRef` freezes it (drawing goes on).
function MergeCanvas({ world, advance, pausedRef, aimRef, apiRef, width, height, onFrame, onAim, onRelease }) {
  const canvasRef = React.useRef(null);
  const cbRef = React.useRef(null);
  cbRef.current = { advance, onFrame, onAim, onRelease };
  const viewRef = React.useRef({ s: 1, ox: 0, oy: 0, dpr: 1, w: 0, h: 0 });
  const downRef = React.useRef(null);

  React.useEffect(() => {
    const c = canvasRef.current, v = viewRef.current;
    v.dpr = MC_sizeCanvas(c, width, height);
    v.w = width; v.h = height;
    const fw = world.width + 2 * MC_PAD, fh = world.height + 2 * MC_PAD;
    v.s = Math.min(width / fw, height / fh);
    v.ox = (width - world.width * v.s) / 2;
    v.oy = (height - world.height * v.s) / 2;
  }, [width, height, world]);

  React.useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    const fx = Array.from({ length: MC_FX }, () => ({ on: false, x: 0, y: 0, r: 0, t0: 0, label: '' }));
    let slot = 0, raf = 0, last = -1;
    const perf = window.__mergePerf || null;
    const frame = now => {
      raf = requestAnimationFrame(frame);
      const dt = last < 0 ? 0 : Math.min(100, now - last);
      last = now;
      let cost = 0;
      if (!pausedRef.current && dt > 0) {
        const t0 = performance.now();
        cbRef.current.advance(dt);
        cost = performance.now() - t0;
      }
      const ev = world.events();
      for (let k = 0; k < ev.length; k++) {
        const e = ev[k], f = fx[slot];
        slot = (slot + 1) % MC_FX;
        f.on = true; f.x = e.x; f.y = e.y; f.t0 = now; f.label = '+' + e.score;
        f.r = MergeRules.radius(e.tier);
      }
      MC_frame(ctx, world, viewRef.current, aimRef.current, fx, now);
      if (perf) perf.push(dt, cost);
      if (cbRef.current.onFrame) cbRef.current.onFrame();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [world]);

  React.useEffect(() => {
    apiRef.current = {
      toWorld: clientX => { const v = viewRef.current, rect = canvasRef.current.getBoundingClientRect(); return (clientX - rect.left - v.ox) / v.s; },
      toClient: (x, y) => { const v = viewRef.current, rect = canvasRef.current.getBoundingClientRect(); return { x: rect.left + v.ox + x * v.s, y: rect.top + v.oy + y * v.s }; },
      frame: () => { const v = viewRef.current, rect = canvasRef.current.getBoundingClientRect(); return { left: rect.left + v.ox - MC_PAD * v.s, top: rect.top + v.oy - MC_PAD * v.s, right: rect.left + v.ox + (world.width + MC_PAD) * v.s, bottom: rect.top + v.oy + (world.height + MC_PAD) * v.s }; },
    };
  }, [world]);

  const toWorld = e => apiRef.current.toWorld(e.clientX);
  const onPointerDown = e => {
    if (e.button !== undefined && e.button > 0) return;
    downRef.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* capture is a nicety */ }
    cbRef.current.onAim(toWorld(e));
  };
  const onPointerMove = e => {
    if (e.pointerType === 'mouse' || downRef.current === e.pointerId) cbRef.current.onAim(toWorld(e));
  };
  const onPointerUp = e => {
    if (downRef.current !== e.pointerId) return;
    downRef.current = null;
    cbRef.current.onAim(toWorld(e));
    cbRef.current.onRelease();
  };
  const onPointerCancel = () => { downRef.current = null; };

  return (
    <canvas ref={canvasRef} data-merge-canvas
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
      style={{ display: 'block', touchAction: 'none', userSelect: 'none', cursor: 'pointer' }} />
  );
}

Object.assign(window, { MergeCanvas, BodyIcon, TierLadder, MC_drawBody, MC_palette });
