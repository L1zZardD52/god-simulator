// Игровое состояние главной песочницы. Карта хранится в массивах, а существа — в списке объектов.
let sel = null,
  season = 1,
  N = 0,
  SC = 12,
  T,
  F,
  Hs,
  crs = [],
  tick = 0,
  paused = false,
  forcedNight = null,
  tool = "t:3",
  size = 3,
  cam = { x: 0, y: 0, z: 4 },
  ctl = [],
  mouse = { x: -9, y: -9 },
  fr = 0,
  dirty = 1,
  paint = 0,
  pan = 0,
  lx = 0,
  ly = 0;
// Индексы огня/домов и служебные сетки; типизированные массивы компактнее объектов на каждую клетку.
let fireCells = [],
  houseCells = [],
  houseListed,
  featureListed,
  featureHead = new Int32Array(0),
  featureNext = new Int32Array(0),
  landId = new Int32Array(0),
  landComponentCount = 0,
  landComponentsDirty = 0,
  // Заготовка пространственной сетки для ускоренного поиска существ рядом.
  gridHead = new Int32Array(0),
  gridNext = new Int32Array(0),
  gridW = 0,
  drawCreatures = [],
  drawOrderDirty = 1,
  newborns = [],
  treeSprites = null,
  creatureSprites = null,
  inspectTile = null;
// Ресурсы и постройки — компактные карты клеток, чтобы их было дешево рисовать и искать.
let BERRY = new Uint8Array(0),
  ORE = new Uint8Array(0),
  FENCE = new Uint8Array(0),
  BUILDING = new Uint8Array(0),
  settlements = [],
  nextSettlementId = 1;
// Запоминает клетку с изменяемым объектом, чтобы рисовать ресурсы отдельным лёгким слоем.
function registerFeature(i) {
  if (!featureListed || featureListed[i]) return;
  featureListed[i] = 1;
  const x = i % N,
    y = (i / N) | 0,
    bucket = (y >> 3) * gridW + (x >> 3);
  featureNext[i] = featureHead[bucket];
  featureHead[bucket] = i;
}
const cv = $("#cv"),
  ctx = cv.getContext("2d"),
  off = document.createElement("canvas"),
  octx = off.getContext("2d"),
  stc = document.createElement("canvas"),
  sx = stc.getContext("2d");
function rng(a) {
  // Детерминированный генератор: одинаковый seed даёт повторяемые шумовые карты.
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Фиксированный seed позволяет повторно получить ту же карту по тем же настройкам.
function mkNoise(seed) {
  // Создаёт гладкий двумерный шум на интерполированных случайных значениях.
  const r = rng(seed),
    P = new Float32Array(65536).map(() => r()),
    g = (x, y, p) => P[(((y % p) + p) % p) * 256 + (((x % p) + p) % p)];
  return (x, y, p) => {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      fx = x - xi,
      fy = y - yi,
      u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy),
      a = g(xi, yi, p),
      b = g(xi + 1, yi, p),
      c = g(xi, yi + 1, p),
      d = g(xi + 1, yi + 1, p);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// Типы клеток хранятся в Uint8Array: это экономит память и ускоряет проходы по карте.
function gen() {
  // Полностью перестраивает карту и связанные с ней массивы после смены seed/настроек.
  N = D.size;
  SC = N > 300 ? 6 : N > 160 ? 8 : 12;
  T = new Uint8Array(N * N);
  F = new Uint8Array(N * N);
  Hs = new Uint8Array(N * N);
  BERRY = new Uint8Array(N * N);
  ORE = new Uint8Array(N * N);
  FENCE = new Uint8Array(N * N);
  BUILDING = new Uint8Array(N * N);
  settlements = [];
  nextSettlementId = 1;
  inspectTile = null;
  houseListed = new Uint8Array(N * N);
  featureListed = new Uint8Array(N * N);
  houseCells = [];
  fireCells = [];
  crs = [];
  newborns.length = 0;
  drawCreatures = [];
  drawOrderDirty = 1;
  gridW = Math.ceil(N / 8);
  gridHead = new Int32Array(gridW * gridW);
  gridNext = new Int32Array(D.maxPop);
  featureHead = new Int32Array(gridW * gridW).fill(-1);
  featureNext = new Int32Array(N * N);
  tick = 0;
  const n1 = mkNoise(D.seed),
    n2 = mkNoise(D.seed + 999),
    warpX = mkNoise(D.seed + 281),
    warpY = mkNoise(D.seed + 719),
    islands = rng(D.seed + 1729),
    centres = [];
  // Случайные разновеликие центры и искажение координат дают естественные берега вместо одинаковых кругов.
  const count = 5 + Math.floor(islands() * 3),
    attempts = 100;
  for (let k = 0; k < attempts && centres.length < count; k++) {
    const x = 0.22 + islands() * 0.56,
      y = 0.22 + islands() * 0.56;
    if (centres.some((c) => Math.hypot((c.x - x) * N, (c.y - y) * N) < N * 0.16)) continue;
    const r = 0.15 - D.island * 0.055 + islands() * 0.05;
    centres.push({
      x,
      y,
      rx: r * (0.72 + islands() * 0.65),
      ry: r * (0.65 + islands() * 0.75),
      elevation: (islands() - 0.35) * 0.14,
    });
  }
  // Пара мелких скал и островков делает океан живее, их расположение тоже зависит от seed.
  for (let k = 0; k < 4; k++)
    centres.push({
      x: 0.12 + islands() * 0.76,
      y: 0.12 + islands() * 0.76,
      rx: 0.018 + islands() * 0.022,
      ry: 0.018 + islands() * 0.025,
      elevation: 0,
    });
  // Для каждой клетки совмещаются форма островов, искажение берега и несколько октав рельефа.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N,
        v = y / N,
        wx = (warpX(u * 5, v * 5, 5) - 0.5) * 0.075,
        wy = (warpY(u * 5, v * 5, 5) - 0.5) * 0.075;
      let land = -1,
        bias = 0;
      for (const c of centres) {
        const d = Math.hypot((u + wx - c.x) / c.rx, (v + wy - c.y) / c.ry),
          edge = 1 - d + (n2(u * 12, v * 12, 12) - 0.5) * 0.17;
        if (edge > land) {
          land = edge;
          bias = c.elevation || 0;
        }
      }
      let amp = 1,
        fq = 1,
        total = 0,
        norm = 0;
      for (let o = 0; o < D.oct; o++) {
        const Pk = Math.max(2, Math.min(256, Math.round((N / D.scale) * fq)));
        total += n1(u * Pk, v * Pk, Pk) * amp;
        norm += amp;
        amp *= D.rough;
        fq *= 2;
      }
      const relief = total / norm,
        fo = (n2(u * 18, v * 18, 18) - 0.5) * 1.6 + 0.5 < D.forest,
        seaLine = (D.sea - 0.56) * 0.45;
      if (land < seaLine - 0.13) T[y * N + x] = 0;
      else if (land < seaLine - 0.035) T[y * N + x] = 1;
      else if (land < seaLine + 0.035) T[y * N + x] = 2;
      else {
        const h = 0.28 + Math.max(0, land) * 0.3 + relief * 0.45 + bias;
        T[y * N + x] = h > D.snow ? 7 : h > D.mount ? 6 : h > D.hills ? 5 : fo ? 4 : 3;
      }
    }
  rebuildLandComponents();
  // Редкие природные ресурсы; их можно восполнить и вручную кистью «Ресурсы».
  const natural = rng(D.seed + 8917);
  for (let i = 0; i < N * N; i++) {
    if (T[i] === 3 && natural() < 0.008) {
      BERRY[i] = 3;
      registerFeature(i);
    } else if ((T[i] === 5 || T[i] === 6) && natural() < 0.0015) {
      ORE[i] = 8;
      registerFeature(i);
    }
  }
  off.width = off.height = N;
  stc.width = stc.height = N * SC;
  fit();
  dirty = 1;
}
// Flood fill метит все проходимые участки суши; наземные цели ищутся только на том же острове.
function rebuildLandComponents() {
  // Обход в ширину отмечает отдельные связные острова; жители ищут цели только на своём острове.
  landId = new Int32Array(N * N);
  landComponentCount = 0;
  landComponentsDirty = 0;
  const queue = new Int32Array(N * N),
    walkable = (t) => t >= 2 && t !== 8 && (t < 6 || t === 9);
  for (let start = 0; start < N * N; start++) {
    if (landId[start] || !walkable(T[start])) continue;
    const id = ++landComponentCount;
    let head = 0,
      tail = 0;
    queue[tail++] = start;
    landId[start] = id;
    while (head < tail) {
      const i = queue[head++],
        x = i % N,
        y = (i / N) | 0;
      let j;
      if (x > 0) {
        j = i - 1;
        if (!landId[j] && walkable(T[j])) {
          landId[j] = id;
          queue[tail++] = j;
        }
      }
      if (x < N - 1) {
        j = i + 1;
        if (!landId[j] && walkable(T[j])) {
          landId[j] = id;
          queue[tail++] = j;
        }
      }
      if (y > 0) {
        j = i - N;
        if (!landId[j] && walkable(T[j])) {
          landId[j] = id;
          queue[tail++] = j;
        }
      }
      if (y < N - 1) {
        j = i + N;
        if (!landId[j] && walkable(T[j])) {
          landId[j] = id;
          queue[tail++] = j;
        }
      }
    }
  }
}
function fit() {
  // Подгоняет canvas под окно и центрирует карту, сохраняя клетки квадратными.
  cv.width = innerWidth;
  cv.height = innerHeight;
  cam.z = Math.min(cv.width, cv.height) / N;
  cam.x = (cv.width - N * cam.z) / 2;
  cam.y = (cv.height - N * cam.z) / 2;
}
const mu = (v) => Math.min(2.5, Math.max(0.4, v * (1 + (Math.random() - 0.5) * 2 * D.mutate)));
// Все видимые в инспекторе числа хранятся в самом существе, а не вычисляются как проценты.
const mk = (s, x, y, p) => {
  // Создаёт экземпляр вида; p — родитель для наследования дома и случайно изменённых генов.
  const a = ATTR[s];
  return {
    s,
    x,
    y,
    homeX: p?.homeX ?? x,
    homeY: p?.homeY ?? y,
    settlementId: p?.settlementId ?? 0,
    g: p ? mu(p.g) : 1,
    v: p ? mu(p.v) : 1,
    en: 0.62 + Math.random() * 0.28,
    age: Math.random() * DS[s].life * 0.12,
    hp: 100,
    maxHp: 100,
    level: 1,
    xp: 0,
    strength: a.strength,
    intelligence: a.intelligence,
    craftSkill: a.craft,
    wood: 0,
    stone: 0,
    iron: 0,
    food: 0,
    tools: 0,
    boats: 0,
    migrations: 0,
    job: "rest",
    jobX: x,
    jobY: y,
    jobTicks: 0,
    workTicks: 0,
    a: Math.random() * 6.28,
  };
};
function populate() {
  // Начальная популяция случайна: от 1 до 10 существ каждого вида на проходимых клетках.
  for (const s in SPN) {
    const target = 1 + Math.floor(Math.random() * 10);
    for (let n = 0, k = 0; n < target && k < 1500 && crs.length < D.maxPop; k++) {
      const x = Math.random() * N,
        y = Math.random() * N;
      if (ok(s, T[(y | 0) * N + (x | 0)])) {
        crs.push(mk(s, x, y));
        n++;
      }
    }
  }
  drawOrderDirty = 1;
}
const wd = (a, b) => Math.abs(a - b);
// Обходит клетки в круге кисти и передаёт callback координаты и линейный индекс клетки.
const disc = (cx, cy, r, fn) => {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if (x >= 0 && y >= 0 && x < N && y < N && (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5)
        fn(x, y, y * N + x);
};
const killR = (x, y, r) => {
  // Помечает и удаляет всех существ в радиусе силы; потом список отрисовки будет обновлён.
  for (const c of crs) if (wd(c.x, x) ** 2 + wd(c.y, y) ** 2 <= r * r) c.dead = 1;
  crs = crs.filter((c) => !c.dead);
  drawOrderDirty = 1;
};
function ignite(i, duration = D.burn) {
  // Держим отдельный список горящих клеток, чтобы не проверять всю карту каждый такт.
  if (!F[i]) fireCells.push(i);
  F[i] = Math.max(F[i], duration);
}
function bolt(x, y) {
  // Молния поджигает лес/траву и поражает существ в небольшой области.
  const i = y * N + x;
  if (T[i] == 3 || T[i] == 4) ignite(i);
  killR(x, y, 1.5);
}
function meteor(x, y, r) {
  // Метеор меняет клетки под ударом на лаву/пепел, убирает постройки и обновляет связность суши.
  disc(x, y, r, (px, py, i) => {
    if (T[i] <= 1) return;
    T[i] = Math.hypot(px - x, py - y) < r * 0.5 ? 8 : 9;
    F[i] = 0;
    Hs[i] = 0;
  });
  killR(x, y, r * 1.4);
  landComponentsDirty = 1;
  dirty = 1;
}
