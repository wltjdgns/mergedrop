const GS_END_MS = 1400;
const GS_NOTE_MS = 3500;
const GS_KEY_STEP = 8;
const GS_ASPECT = (MergeRules.WORLD.width + 12) / (MergeRules.WORLD.height + 12); // container frame, so wide layouts hug it
const GS_PRICES = { shake: CoinRules.price('mergedrop', 'shake'), clear: CoinRules.price('mergedrop', 'clear') };
const GS_USES = { shake: 2, clear: 1 };
const GS_LABELS = { shake: '흔들기', clear: '작은 것 지우기' };

const GS_button = {
  minHeight: 44, minWidth: 44, padding: '0 12px', borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)',
  color: 'var(--ink)', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15, cursor: 'pointer',
  touchAction: 'manipulation', userSelect: 'none', boxSizing: 'border-box', whiteSpace: 'nowrap',
};
const GS_toast = { margin: 0, padding: '8px 14px', borderRadius: 12, background: 'var(--danger)', color: 'var(--label-ink)', fontSize: 15, fontWeight: 600, textAlign: 'center' };

function GS_Help({ item, left, disabled, onClick }) {
  return (
    <button data-help={item} disabled={disabled} onClick={onClick} style={{
      ...GS_button, flex: 1, minHeight: 52, padding: '4px 6px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
      color: disabled ? 'var(--ink-mute)' : 'var(--ink)', borderColor: disabled ? 'var(--hairline)' : 'var(--coin)', cursor: disabled ? 'not-allowed' : 'pointer',
    }}>
      <span style={{ fontSize: 14 }}>{GS_LABELS[item]}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ width: 11, height: 11, borderRadius: '50%', background: disabled ? 'var(--hairline)' : 'var(--coin)' }} />{GS_PRICES[item]}
        <span style={{ color: 'var(--ink-mute)', fontWeight: 500 }}>· 남은 {left}번</span>
      </span>
    </button>
  );
}

function GS_Stat({ label, value, hud }) {
  return (
    <span data-hud={hud} style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, minWidth: 0 }}>
      <span style={{ fontSize: 12, color: 'var(--ink-mute)' }}>{label}</span>
      <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{MS_num(value)}</span>
    </span>
  );
}

function GameScreen({ seed, best = 0, script = null, onFinish, onQuit }) {
  const [world] = React.useState(() => MergeWorld.create({ seed }));
  const [hud, setHud] = React.useState({ score: 0, current: world.current, next: world.next, over: false, count: 0 });
  const [paused, setPaused] = React.useState(false);
  const [spending, setSpending] = React.useState(false);
  const [used, setUsed] = React.useState({ shake: 0, clear: 0 });
  const [note, setNote] = React.useState(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const [wide, setWide] = React.useState(false);
  const [narrow, setNarrow] = React.useState(false);
  const pausedRef = React.useRef(false);
  const aimRef = React.useRef(world.width / 2);
  const apiRef = React.useRef(null);
  const spendingRef = React.useRef(false);
  const helpedRef = React.useRef(false);
  const mountedRef = React.useRef(true);
  const finishRef = React.useRef(onFinish);
  finishRef.current = onFinish;
  const hudRef = React.useRef(hud);
  const rootRef = React.useRef(null);
  const areaRef = React.useRef(null);
  const timers = React.useRef({}).current;
  const scriptRef = React.useRef(script && { drops: script, i: 0, fed: 0 });
  const coins = useCoins();

  const setPause = v => { pausedRef.current = v; setPaused(v); };

  // A drop script (harness) feeds whole milliseconds and drops exactly at its times, so a run does not depend on frame timing;
  // an entry with x null holds the world at that time.
  const advance = React.useCallback(dt => {
    const s = scriptRef.current;
    if (!s) return world.step(dt);
    if (s.held) return;
    const target = s.fed + Math.round(dt);
    while (s.i < s.drops.length && s.drops[s.i].t <= target) {
      const d = s.drops[s.i++];
      world.step(d.t - s.fed);
      s.fed = d.t;
      if (d.x === null) { s.held = true; return; }
      world.drop(d.x);
    }
    world.step(target - s.fed);
    s.fed = target;
  }, [world]);

  const onFrame = React.useCallback(() => {
    const h = hudRef.current, count = world.bodies().length;
    if (h.score === world.score && h.current === world.current && h.next === world.next && h.over === world.over && (h.count > 0) === (count > 0)) return;
    const next = { score: world.score, current: world.current, next: world.next, over: world.over, count };
    hudRef.current = next;
    setHud(next);
  }, [world]);

  const dropNow = () => {
    if (pausedRef.current || world.over) return false;
    return world.drop(aimRef.current);
  };
  const onAim = x => { aimRef.current = Math.min(world.width, Math.max(0, x)); };

  React.useEffect(() => {
    if (!hud.over) return;
    timers.end = setTimeout(() => finishRef.current && finishRef.current({ score: world.score, maxTier: world.maxTier, helped: helpedRef.current }), GS_END_MS);
  }, [hud.over]);

  React.useEffect(() => {
    mountedRef.current = true;
    if (window.__mergeHarness) {
      window.__world = world;
      window.__drop = x => { onAim(x); return dropNow(); };
      window.__view = () => apiRef.current;
      window.__paused = () => pausedRef.current;
    }
    const onVisibility = () => { if (document.hidden && !world.over) setPause(true); };
    const onKey = e => {
      const t = e.target, el = document.activeElement;
      if ((t && t.tagName === 'INPUT') || (el && el.tagName === 'INPUT')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const r = MergeRules.radius(world.current);
        aimRef.current = MergeRules.clampX(aimRef.current, world.current, world.width) + (e.key === 'ArrowLeft' ? -GS_KEY_STEP : GS_KEY_STEP);
        aimRef.current = Math.min(world.width - r, Math.max(r, aimRef.current));
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) dropNow();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onKey);
    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKey);
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  React.useEffect(() => {
    const root = rootRef.current, area = areaRef.current;
    const update = () => {
      setWide(root.clientWidth >= 640 && root.clientWidth >= root.clientHeight * 0.75);
      setNarrow(root.clientWidth < 420);
      setSize({ w: Math.floor(area.clientWidth), h: Math.floor(area.clientHeight) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(root);
    ro.observe(area);
    return () => ro.disconnect();
  }, []);

  const blocked = hud.over || paused || spending;
  const canUse = item => !blocked && used[item] < GS_USES[item] && coins >= GS_PRICES[item] && hud.count > 0;

  const flashNote = text => {
    clearTimeout(timers.note);
    setNote(text);
    timers.note = setTimeout(() => mountedRef.current && setNote(null), GS_NOTE_MS);
  };

  // Spend first, then apply; if the help no longer applies (game over, nothing to move, screen gone), the coins go back.
  const buyHelp = async item => {
    if (!canUse(item) || spendingRef.current) return;
    spendingRef.current = true;
    setSpending(true);
    const price = GS_PRICES[item];
    try {
      const { value: paid, ok } = await coinStatus(Coins.spend(price, 'mergedrop-' + item));
      if (!paid) {
        if (!ok && mountedRef.current) flashNote('코인을 쓰지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const applied = mountedRef.current && !world.over && (item === 'shake' ? world.shake() : world.clearSmallest() > 0);
      if (!applied) {
        Coins.earn(price, 'mergedrop-refund');
        return;
      }
      helpedRef.current = true;
      setUsed(u => ({ ...u, [item]: u[item] + 1 }));
    } finally {
      spendingRef.current = false;
      if (mountedRef.current) setSpending(false);
    }
  };

  const quit = () => {
    const was = pausedRef.current;
    setPause(true);
    if (window.confirm('그만하고 나갈까요? 이번 판은 기록되지 않습니다.')) onQuit && onQuit();
    else setPause(was);
  };

  const helps = (
    <div data-controls style={{ display: 'flex', flexDirection: wide ? 'column' : 'row', gap: 8, width: '100%' }}>
      <GS_Help item="shake" left={GS_USES.shake - used.shake} disabled={!canUse('shake')} onClick={() => buyHelp('shake')} />
      <GS_Help item="clear" left={GS_USES.clear - used.clear} disabled={!canUse('clear')} onClick={() => buyHelp('clear')} />
    </div>
  );
  const nextBox = (
    <div data-hud="next" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--ink-soft)' }}>
      <span>다음</span>
      <BodyIcon tier={hud.next} size={Math.round(14 + MergeRules.radius(hud.next) * 0.9)} />
      <span style={{ color: 'var(--ink)' }}>{MergeRules.tier(hud.next).name}</span>
    </div>
  );

  return (
    <div ref={rootRef} style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--paper)', fontFamily: 'var(--font-body)', overflow: 'hidden' }}>
      <div style={{ flexShrink: 0, width: '100%', maxWidth: wide ? 1100 : 560, margin: '0 auto', boxSizing: 'border-box', padding: '6px 10px 4px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <GS_Stat label="점수" value={hud.score} hud="score" />
        <GS_Stat label="최고" value={Math.max(best, 0)} hud="best" />
        <span style={{ flex: 1 }} />
        {!narrow && <CoinPill />}
        <button data-action="pause" style={GS_button} disabled={hud.over} onClick={() => setPause(!pausedRef.current)}>{paused ? '계속' : '일시정지'}</button>
        <button data-action="quit" style={GS_button} onClick={quit}>나가기</button>
      </div>
      {!wide && (
        <div style={{ flexShrink: 0, padding: '0 12px 4px', maxWidth: 560, width: '100%', margin: '0 auto', boxSizing: 'border-box', minHeight: 40, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {nextBox}
          {narrow && <CoinPill />}
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: wide ? 'row' : 'column', gap: wide ? 16 : 8, padding: wide ? '0 16px 12px' : '0 12px 12px', width: '100%', maxWidth: wide ? 1100 : 560, margin: '0 auto', boxSizing: 'border-box', justifyContent: 'center' }}>
        {wide && (
          <div style={{ flexShrink: 0, width: 132, overflowY: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <TierLadder layout="column" maxIcon={size.h > 520 ? 34 : 24} current={world.maxTier} />
          </div>
        )}
        <div ref={areaRef} data-game-area style={{ position: 'relative', flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', maxWidth: wide && size.h ? Math.ceil(size.h * GS_ASPECT) : 'none' }}>
          {size.w > 0 && size.h > 0 && (
            <MergeCanvas world={world} advance={advance} pausedRef={pausedRef} aimRef={aimRef} apiRef={apiRef} width={size.w} height={size.h}
              onFrame={onFrame} onAim={onAim} onRelease={dropNow} />
          )}
          {paused && !hud.over && (
            <div data-overlay="paused" style={{ position: 'absolute', inset: 0, background: 'var(--overlay)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)' }}>일시정지</span>
              <div style={{ width: 160 }}><PrimaryButton onClick={() => setPause(false)}>계속하기</PrimaryButton></div>
            </div>
          )}
          {hud.over && (
            <div data-overlay="over" style={{ position: 'absolute', inset: 0, background: 'var(--overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)' }}>더 넣을 자리가 없습니다</span>
            </div>
          )}
          {note && (
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', justifyContent: 'center', padding: '0 12px', pointerEvents: 'none' }}>
              <p data-note="coin-failed" style={GS_toast}>{note}</p>
            </div>
          )}
        </div>
        <div style={{ flexShrink: 0, width: wide ? 200 : '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
          {wide && nextBox}
          {helps}
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { GameScreen });
