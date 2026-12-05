(function (root) {
  const fresh = () => ({ bestScore: 0, playCount: 0, bestTier: 0 });

  // Every finished game counts as a play and can raise the biggest body; a game with help never raises the best score.
  const applyResult = (p, r) => ({
    bestScore: r.helped ? p.bestScore : Math.max(p.bestScore, r.score),
    playCount: p.playCount + 1,
    bestTier: Math.max(p.bestTier, r.maxTier),
  });

  const isNewBest = (p, r) => !r.helped && r.score > p.bestScore;

  const int = (v, lo, hi, dflt) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : dflt);
  function normalize(x) {
    const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    return {
      bestScore: int(o.bestScore, 0, Number.MAX_SAFE_INTEGER, 0),
      playCount: int(o.playCount, 0, Number.MAX_SAFE_INTEGER, 0),
      bestTier: int(o.bestTier, 0, 11, 0),
    };
  }

  const api = { fresh, applyResult, isNewBest, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MergeProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
