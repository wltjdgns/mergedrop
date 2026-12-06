function PrimaryButton({ children, variant = 'primary', disabled = false, onClick }) {
  const styles = {
    primary: { bg: 'var(--accent)', color: 'var(--accent-ink)', border: 'var(--accent)' },
    secondary: { bg: 'var(--paper-warm)', color: 'var(--ink)', border: 'var(--hairline)' },
    ghost: { bg: 'transparent', color: 'var(--ink-soft)', border: 'var(--hairline)' },
  };
  const s = styles[variant] || styles.primary;
  return (
    <button disabled={disabled} onClick={onClick} style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      padding: '12px 14px', fontFamily: 'var(--font-body)', fontSize: 16, fontWeight: 600,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      borderRadius: 12, cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1, minHeight: 48, width: '100%', boxSizing: 'border-box', touchAction: 'manipulation',
    }}>
      {children}
    </button>
  );
}

function ScreenPage({ width = 360, children }) {
  return (
    <div style={{
      minHeight: '100%', display: 'flex', flexDirection: 'column', padding: 16, boxSizing: 'border-box',
      background: 'var(--paper)', fontFamily: 'var(--font-body)',
    }}>
      <div style={{ margin: 'auto', width: `min(${width}px, 100%)`, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {children}
      </div>
    </div>
  );
}

const MS_input = {
  padding: 12, minHeight: 48, borderRadius: 12, border: '1px solid var(--hairline)', fontSize: 16,
  fontFamily: 'inherit', textAlign: 'center', background: 'var(--paper-warm)', color: 'var(--ink)', boxSizing: 'border-box', width: '100%',
};
const MS_note = { fontSize: 14, color: 'var(--ink-mute)', textAlign: 'center', margin: 0 };
const MS_card = { background: 'var(--paper-warm)', border: '1px solid var(--hairline)', borderRadius: 16 };
const MS_num = v => (Number.isFinite(v) ? v.toLocaleString('ko-KR') : '-');

function useCoins() {
  const [coins, setCoins] = React.useState(Coins.balance());
  React.useEffect(() => Coins.subscribe(setCoins), []);
  return coins;
}

function CoinPill() {
  const coins = useCoins();
  return (
    <span data-coins style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, padding: '3px 8px', borderRadius: 999,
      border: '1px solid var(--hairline)', background: 'var(--paper-warm)', color: 'var(--ink)',
      fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    }}>
      <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--coin)', flexShrink: 0 }} />
      코인 {coins}
    </span>
  );
}

// Coins.lastError() belongs to the operation whose promise just resolved, so read it in the first then
const coinStatus = p => p.then(value => ({ value, ok: !Coins.lastError() }));
const CN_grants = {};
// Each label is granted at most once per key (one key per finished game), whatever re-renders or remounts happen.
function grantCoins(key, label, run) {
  const g = CN_grants[key] || (CN_grants[key] = { lines: [], error: false, seen: {}, chain: Promise.resolve() });
  if (label && !g.seen[label]) {
    g.seen[label] = true;
    g.chain = g.chain.then(async () => {
      const { value, ok } = await run();
      if (!ok) g.error = true;
      else if (value > 0) g.lines.push([label, value]);
    });
  }
  return g.chain.then(() => ({ lines: [...g.lines], error: g.error }));
}
const earnCoins = (amount, reason) => () => coinStatus(Coins.earn(amount, reason)).then(r => ({ ok: r.ok, value: amount }));
const claimDailyCoins = () => coinStatus(Coins.claimDaily());

function MS_Title() {
  return (
    <div style={{ textAlign: 'center', marginBottom: 8 }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)', margin: 0 }}>행성 합치기</h1>
      <p style={{ ...MS_note, marginTop: 6 }}>떨어뜨리고 합쳐서 태양까지</p>
    </div>
  );
}

function MS_NicknameSetup({ user, onNickname, onLogout }) {
  const [name, setName] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('닉네임을 입력해 주세요.');
    setBusy(true);
    let saved = false;
    try {
      if (!(await window.checkNicknameAvailable(trimmed, user.uid))) return setError('이미 쓰는 닉네임입니다.');
      saved = await window.saveGameNickname(user.uid, trimmed);
      if (!saved) setError('닉네임을 저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
    if (saved) onNickname(trimmed);
  };

  return (
    <ScreenPage>
      <MS_Title />
      <p style={MS_note}>게임에서 쓸 닉네임을 정해 주세요.</p>
      <input autoFocus value={name} maxLength={12} placeholder="닉네임 (12자까지)"
        onChange={e => { setName(e.target.value); setError(''); }}
        onKeyDown={e => { if (e.key === 'Enter') submit(); }} style={MS_input} />
      {error && <p style={{ ...MS_note, color: 'var(--danger)' }}>{error}</p>}
      <PrimaryButton onClick={submit} disabled={busy}>{busy ? '확인 중' : '저장'}</PrimaryButton>
      <PrimaryButton variant="ghost" onClick={onLogout}>로그아웃</PrimaryButton>
    </ScreenPage>
  );
}

function StoreNotes({ store, offline }) {
  const danger = { ...MS_note, color: 'var(--danger)' };
  return (
    <>
      {offline && <p style={danger}>서버에 연결할 수 없어 기록은 이 탭을 닫을 때까지만 남습니다.</p>}
      {store.loading && <p style={MS_note}>기록을 불러오는 중</p>}
      {store.loadFailed && <p data-note="load-failed" style={danger}>기록을 불러오지 못해 이번 기록은 저장되지 않습니다.</p>}
      {store.saveFailed && <p data-note="save-failed" style={danger}>기록을 저장하지 못했습니다</p>}
    </>
  );
}

function MS_Stat({ label, value }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 0 }}>
      <span style={{ fontSize: 13, color: 'var(--ink-mute)', whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}

// two equal bodies touch and become one body a tier up
function MS_HowTo() {
  const sign = { fontSize: 18, fontWeight: 700, color: 'var(--ink-mute)' };
  return (
    <div data-howto style={{ ...MS_card, display: 'flex', alignItems: 'center', gap: 14, padding: '10px 14px' }}>
      <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
        <BodyIcon tier={3} size={26} /><span style={sign}>+</span><BodyIcon tier={3} size={26} /><span style={sign}>→</span><BodyIcon tier={4} size={36} />
      </div>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--ink-soft)', wordBreak: 'keep-all' }}>
        같은 천체 둘이 닿으면 한 단계 큰 천체가 돼요. 위쪽 선 위에 2초 넘게 머물면 끝나요.
      </p>
    </div>
  );
}

function MainScreen({ user, offline = false, store, onStart, onLogin, onLogout, onGuest, onNickname }) {
  const [askName, setAskName] = React.useState(false);
  const [guestName, setGuestName] = React.useState('');

  if (user && !user.guest && !user.name) return <MS_NicknameSetup user={user} onNickname={onNickname} onLogout={onLogout} />;

  const startGuest = async () => {
    await onGuest(guestName);
    setAskName(false);
  };
  const p = store.progress;

  return (
    <ScreenPage width={420}>
      <MS_Title />
      <div data-progress style={{ ...MS_card, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>내 기록</span>
          <CoinPill />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', alignItems: 'start', gap: 8 }}>
          <MS_Stat label="최고 점수" value={MS_num(p.bestScore)} />
          <MS_Stat label="판수" value={MS_num(p.playCount)} />
          <MS_Stat label="가장 큰 천체" value={p.bestTier ? MergeRules.tier(p.bestTier).name : '-'} />
        </div>
      </div>
      <StoreNotes store={store} offline={offline} />
      <PrimaryButton onClick={onStart} disabled={store.loading}>시작하기</PrimaryButton>

      <MS_HowTo />
      <div style={{ ...MS_card, padding: '12px 12px' }}>
        <TierLadder layout="grid" maxIcon={34} current={p.bestTier} />
      </div>

      <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>
              {user.name}{user.guest && <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--ink-mute)', marginLeft: 6 }}>게스트</span>}
            </span>
            <div style={{ flexShrink: 0 }}>
              <PrimaryButton variant="ghost" onClick={onLogout}>{user.guest ? '나가기' : '로그아웃'}</PrimaryButton>
            </div>
          </div>
        ) : askName ? (
          <>
            <input autoFocus value={guestName} maxLength={12} placeholder="게스트 닉네임 (비우면 자동)"
              onChange={e => setGuestName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') startGuest(); }} style={MS_input} />
            <PrimaryButton variant="secondary" onClick={startGuest}>이 닉네임으로 시작</PrimaryButton>
            <PrimaryButton variant="ghost" onClick={onLogin}>로그인(구글)</PrimaryButton>
          </>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <PrimaryButton variant="ghost" onClick={onLogin} disabled={offline}>로그인(구글)</PrimaryButton>
            <PrimaryButton variant="ghost" onClick={() => setAskName(true)} disabled={offline}>게스트로 시작</PrimaryButton>
          </div>
        )}
        {(!store.persistent || !Coins.persistent()) && !store.loading && !store.loadFailed && <p data-note="login" style={MS_note}>로그인하면 기록과 코인이 저장됩니다</p>}
      </div>
      <AdSlot place="main" style={{ marginTop: 8 }} />
    </ScreenPage>
  );
}

Object.assign(window, { PrimaryButton, ScreenPage, MainScreen, StoreNotes, MS_num, CoinPill, useCoins, coinStatus, grantCoins, earnCoins, claimDailyCoins });
