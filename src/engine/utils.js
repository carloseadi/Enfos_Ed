window.ENFOS = window.ENFOS || {};

(function () {
  const U = {
    clamp(v, min, max) {
      return v < min ? min : v > max ? max : v;
    },
    dist(x1, y1, x2, y2) {
      return Math.hypot(x2 - x1, y2 - y1);
    },
    distSq(x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      return dx * dx + dy * dy;
    },
    lerp(a, b, t) {
      return a + (b - a) * t;
    },
    rand(min, max) {
      return min + Math.random() * (max - min);
    },
    randInt(min, max) {
      return Math.floor(min + Math.random() * (max - min + 1));
    },
    angle(x1, y1, x2, y2) {
      return Math.atan2(y2 - y1, x2 - x1);
    },
    pointToSegmentDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(px - x1, py - y1);
      const t = U.clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    },
    normAngleDiff(a, b) {
      let d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    },
    fmt(n) {
      return Math.round(n).toLocaleString("pt-BR");
    },
    fmt1(n) {
      return (Math.round(n * 10) / 10).toFixed(1);
    },
    pick(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    },
    hexAlpha(hex, alpha) {
      if (!hex || hex[0] !== "#") return hex;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${r},${g},${b},${alpha})`;
    },
    // Deterministic pseudo-random for terrain baking
    seeded(seed) {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    },
    // World geometry shared between renderer and simulation
    WORLD: {
      W: 1400,
      H: 840,
      LEFT: 185,
      RIGHT: 1215,
      TOP: 65,
      BOTTOM: 785,
      GATE_X: 700,
      GATE_Y: 752,
      GATE_HALF_W: 165,
      FOUNTAIN: { x: 700, y: 658, r: 92 },
      PORTALS: [
        { x: 425, y: 98, r: 44 },
        { x: 975, y: 98, r: 44 },
      ],
      // Obstacles (stone pillars / monolith) used for pathing & collision
      OBSTACLES: [
        { x: 700, y: 268, r: 48, kind: "monolith" },
        { x: 375, y: 465, r: 30, kind: "brazier" },
        { x: 1025, y: 465, r: 30, kind: "brazier" },
      ],
      RUNE_SPOTS: [
        { x: 700, y: 468 },
        { x: 540, y: 545 },
        { x: 860, y: 545 },
      ],
      PATHS: [
        // Left portal -> inner path
        [
          { x: 425, y: 125 },
          { x: 445, y: 255 },
          { x: 535, y: 385 },
          { x: 645, y: 495 },
          { x: 675, y: 635 },
          { x: 700, y: 765 },
        ],
        // Left portal -> outer flank
        [
          { x: 425, y: 125 },
          { x: 310, y: 265 },
          { x: 280, y: 455 },
          { x: 390, y: 590 },
          { x: 620, y: 670 },
          { x: 700, y: 765 },
        ],
        // Right portal -> inner path
        [
          { x: 975, y: 125 },
          { x: 955, y: 255 },
          { x: 865, y: 385 },
          { x: 755, y: 495 },
          { x: 725, y: 635 },
          { x: 700, y: 765 },
        ],
        // Right portal -> outer flank
        [
          { x: 975, y: 125 },
          { x: 1090, y: 265 },
          { x: 1120, y: 455 },
          { x: 1010, y: 590 },
          { x: 780, y: 670 },
          { x: 700, y: 765 },
        ],
      ],
    },
    // Larger open 4-sided arena for Survival mode (centered on (700, 420), zero Life Gate!)
    SURVIVAL_WORLD: {
      MIN_X: -230,
      MIN_Y: -200,
      W: 1860,
      H: 1240,
      LEFT: -80,
      RIGHT: 1480,
      TOP: -80,
      BOTTOM: 920,
      CENTER_X: 700,
      CENTER_Y: 420,
      // 8 Spawn Rifts covering ALL 4 sides (North, South, West, East)
      PORTALS: [
        { x: 400, y: -48, r: 44 },
        { x: 1000, y: -48, r: 44 },
        { x: 1448, y: 210, r: 44 },
        { x: 1448, y: 630, r: 44 },
        { x: 1000, y: 888, r: 44 },
        { x: 400, y: 888, r: 44 },
        { x: -48, y: 630, r: 44 },
        { x: -48, y: 210, r: 44 },
      ],
      // Corner ancient torches for kiting & dramatic lighting (wide open center!)
      OBSTACLES: [
        { x: 190, y: 85, r: 30, kind: "brazier" },
        { x: 1210, y: 85, r: 30, kind: "brazier" },
        { x: 190, y: 755, r: 30, kind: "brazier" },
        { x: 1210, y: 755, r: 30, kind: "brazier" },
      ],
      // 4 fixed strategic Runic Altar spots where helpful runes spawn periodically!
      RUNE_SPOTS: [
        { x: 340, y: 180, name: "Altar Noroeste", color: "#54b8ff" },
        { x: 1060, y: 180, name: "Altar Nordeste", color: "#ff7a52" },
        { x: 340, y: 660, name: "Altar Sudoeste", color: "#5ef08d" },
        { x: 1060, y: 660, name: "Altar Sudeste", color: "#cf8eff" },
      ],
    },
  };

  window.ENFOS.U = U;
})();
