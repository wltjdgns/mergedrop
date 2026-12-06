const RS_CARD = { background: 'var(--paper-warm)', border: '1px solid var(--hairline)', borderRadius: 16 };
const RS_LINE = { fontSize: 15, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 };

function ResultScreen({ result, store, offline = false, onAgain, onMain }) {
  const { report, earned, newBest } = result;
  const p = store.progress;
  const biggest = report.maxTier ? MergeRules.tier(report.maxTier) : null;
  return (
    <ScreenPage width={420}>
      <div data-result="outcome" style={{ ...RS_CARD, padding: '18px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 15, color: 'var(--ink-soft)' }}>점수</div>
        <div data-result="score" style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(40px, 12vw, 56px)', fontWeight: 800, lineHeight: 1.1, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>
          {MS_num(report.score)}
        </div>
        {newBest && <div data-result="new-best" style={{ fontSize: 16, fontWeight: 700, color: 'var(--good)' }}>최고 기록</div>}
        {report.helped && <div data-result="helped" style={{ fontSize: 14, color: 'var(--ink-mute)' }}>도움을 써서 최고 점수에는 반영되지 않았습니다.</div>}
      </div>
      <div style={{ ...RS_CARD, padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={RS_LINE}><span>최고 점수</span><span data-result="best" style={{ color: 'var(--ink)', fontWeight: 700 }}>{MS_num(p.bestScore)}</span></div>
        <div style={RS_LINE}>
          <span>가장 큰 천체</span>
          <span data-result="biggest" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--ink)', fontWeight: 700 }}>
            {biggest && <BodyIcon tier={report.maxTier} size={28} />}{biggest ? biggest.name : '-'}
          </span>
        </div>
      </div>
      <div data-result="coins" style={{ ...RS_CARD, padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)' }}>코인</span>
          <CoinPill />
        </div>
        {!earned && <div style={RS_LINE}><span>코인 받는 중</span></div>}
        {earned && earned.lines.map(([label, n]) => <div key={label} data-earned style={RS_LINE}><span>{label}</span><span>+{n}</span></div>)}
        {earned && !earned.error && !earned.lines.length && <div style={RS_LINE}><span>이번 판에 받은 코인이 없습니다</span></div>}
        {earned && earned.error && <div style={{ ...RS_LINE, color: 'var(--danger)' }}>코인을 저장하지 못했습니다.</div>}
      </div>
      <StoreNotes store={store} offline={offline} />
      <PrimaryButton onClick={onAgain} disabled={store.loading}>한 판 더</PrimaryButton>
      <PrimaryButton variant="secondary" onClick={onMain}>처음으로</PrimaryButton>
      <AdSlot place="result" style={{ marginTop: 8 }} />
    </ScreenPage>
  );
}

Object.assign(window, { ResultScreen });
