(function (root) {
  // Radii grow by about 1.187x per tier (9 → 50, 5.6x); the container is 2.6 largest diameters wide.
  const TIERS = [
    ['meteor', '운석', 9, 'craters'],
    ['asteroid', '소행성', 10.5, 'spots'],
    ['moon', '달', 12.5, 'craters'],
    ['mercury', '수성', 15, 'spots'],
    ['mars', '화성', 18, 'cap'],
    ['venus', '금성', 21, 'haze'],
    ['earth', '지구', 25, 'land'],
    ['neptune', '해왕성', 30, 'bands'],
    ['saturn', '토성', 35.5, 'ring'],
    ['jupiter', '목성', 42, 'storm'],
    ['sun', '태양', 50, 'glow'],
  ].map(([key, name, radius, pattern], i) => ({ key, name, radius, color: '--body-' + (i + 1), mark: '--mark-' + (i + 1), pattern }));

  const MAX_TIER = TIERS.length;
  const SPAWN_TIERS = 5;
  const SUN_PAIR_SCORE = 100;
  const DROP_COOLDOWN_MS = 500;
  const GRACE_MS = 1000;
  const OVER_MS = 2000;
  const WORLD = { width: 260, height: 400, lineY: 72, dropY: 34 };

  const tier = n => TIERS[n - 1];
  const radius = n => TIERS[n - 1].radius;
  const mergeScore = n => (n * (n + 1)) / 2;
  const nextTier = rng => 1 + Math.floor(rng() * SPAWN_TIERS);

  // mulberry32: small, fast, seedable
  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clampX = (x, n, width = WORLD.width) => Math.min(width - radius(n), Math.max(radius(n), x));
  const aboveLine = (y, r, lineY = WORLD.lineY) => y - r < lineY;

  const api = { TIERS, MAX_TIER, SPAWN_TIERS, SUN_PAIR_SCORE, DROP_COOLDOWN_MS, GRACE_MS, OVER_MS, WORLD, tier, radius, mergeScore, nextTier, makeRng, clampX, aboveLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MergeRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
