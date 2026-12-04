// Вспомогательные примитивы Canvas для полигонов и круглых деталей.
const tri = (a, b, c, d, e, f) => {
    sx.beginPath();
    sx.moveTo(a, b);
    sx.lineTo(c, d);
    sx.lineTo(e, f);
    sx.fill();
  },
  dot = (x, y, r, col) => {
    sx.fillStyle = col;
    sx.beginPath();
    sx.arc(x, y, r, 0, 6.3);
    sx.fill();
  };
// Шум поверхности кэшируется между запеканиями карты с тем же seed.
let terrainNoise = null,
  terrainNoiseSeed = null;
// Векторная крона один раз запекается в 4 сезонных спрайта: лес остаётся гладким без тысяч градиентов на каждом пересчёте.
function makeTreeSprite(seasonIndex) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const p = c.getContext("2d"),
    x = 64,
    y = 120,
    autumn = seasonIndex == 2;
  p.fillStyle = "#263a2d40";
  p.beginPath();
  p.ellipse(x + 8, y - 3, 36, 12, -0.1, 0, 6.3);
  p.fill();
  p.strokeStyle = "#624b36";
  p.lineWidth = 8.5;
  p.lineCap = "round";
  p.beginPath();
  p.moveTo(x, y - 12);
  p.quadraticCurveTo(x + 2, y - 31, x - 1.5, y - 48);
  p.stroke();
  const g = p.createLinearGradient(x - 25, y - 78, x + 25, y - 8);
  g.addColorStop(0, autumn ? "#d9a35a" : seasonIndex == 3 ? "#dce7dc" : "#8fc27c");
  g.addColorStop(0.48, autumn ? "#a86d3e" : "#4f965c");
  g.addColorStop(1, autumn ? "#704936" : seasonIndex == 3 ? "#718b78" : "#28583e");
  p.fillStyle = g;
  p.beginPath();
  p.moveTo(x - 34, y - 22);
  p.bezierCurveTo(x - 43, y - 38, x - 29, y - 53, x - 22, y - 58);
  p.bezierCurveTo(x - 20, y - 79, x + 4, y - 84, x + 12, y - 68);
  p.bezierCurveTo(x + 37, y - 69, x + 44, y - 43, x + 28, y - 30);
  p.bezierCurveTo(x + 35, y - 10, x + 12, y - 12, x, y - 20);
  p.bezierCurveTo(x - 12, y - 12, x - 39, y - 10, x - 34, y - 22);
  p.closePath();
  p.fill();
  p.strokeStyle = "#f6e8bc38";
  p.lineWidth = 2.5;
  p.beginPath();
  p.moveTo(x - 20, y - 51);
  p.quadraticCurveTo(x - 8, y - 70, x + 4, y - 67);
  p.stroke();
  if (seasonIndex == 3) {
    p.fillStyle = "#f6f8efb8";
    p.beginPath();
    p.ellipse(x - 10, y - 57, 11, 7, -0.4, 0, 6.3);
    p.ellipse(x + 17, y - 46, 9, 6, 0.3, 0, 6.3);
    p.fill();
  }
  return c;
}
function tree(x, y, s) {
  if (!treeSprites) treeSprites = [0, 1, 2, 3].map(makeTreeSprite);
  sx.drawImage(treeSprites[season], x - s * 0.45, y - s * 0.84, s * 0.9, s * 0.9);
}
function hill(x, y, w, h, cell) {
  sx.fillStyle = "#203b2e35";
  sx.beginPath();
  sx.ellipse(x + cell * 0.04, y - cell * 0.025, w * 0.43, cell * 0.12, 0, 0, 6.3);
  sx.fill();
  const face = sx.createLinearGradient(x - w * 0.25, y - h * 0.7, x + w * 0.32, y);
  face.addColorStop(0, season == 3 ? "#d1d8c4" : "#c6c783");
  face.addColorStop(0.42, season == 3 ? "#aab89c" : "#a8ae70");
  face.addColorStop(1, season == 3 ? "#687c6b" : "#667344");
  sx.fillStyle = face;
  sx.beginPath();
  sx.moveTo(x - w * 0.46, y);
  sx.bezierCurveTo(
    x - w * 0.42,
    y - h * 0.48,
    x - w * 0.16,
    y - h * 0.72,
    x + cell * 0.02,
    y - h * 0.62,
  );
  sx.bezierCurveTo(x + w * 0.3, y - h * 0.62, x + w * 0.45, y - h * 0.3, x + w * 0.48, y);
  sx.closePath();
  sx.fill();
  sx.fillStyle = "#54644e35";
  sx.beginPath();
  sx.moveTo(x + cell * 0.02, y - h * 0.62);
  sx.bezierCurveTo(x + w * 0.3, y - h * 0.62, x + w * 0.45, y - h * 0.3, x + w * 0.48, y);
  sx.lineTo(x - cell * 0.02, y);
  sx.closePath();
  sx.fill();
  sx.strokeStyle = "#f4edc45c";
  sx.lineWidth = cell * 0.035;
  sx.beginPath();
  sx.moveTo(x - w * 0.22, y - h * 0.24);
  sx.quadraticCurveTo(x - cell * 0.08, y - h * 0.6, x + cell * 0.2, y - h * 0.5);
  sx.stroke();
}
function peak(x, y, w, h, snow, cell) {
  sx.fillStyle = "#26334035";
  sx.beginPath();
  sx.ellipse(x, y - cell * 0.035, w * 0.42, cell * 0.13, 0, 0, 6.3);
  sx.fill();
  const face = sx.createLinearGradient(x - w * 0.32, y - h * 0.75, x + w * 0.38, y);
  face.addColorStop(0, "#e1e9e9");
  face.addColorStop(0.32, "#aebdc3");
  face.addColorStop(0.72, "#758992");
  face.addColorStop(1, "#465b68");
  sx.fillStyle = face;
  sx.beginPath();
  sx.moveTo(x - w * 0.52, y);
  sx.bezierCurveTo(
    x - w * 0.34,
    y - h * 0.24,
    x - w * 0.24,
    y - h * 0.55,
    x - w * 0.08,
    y - h * 0.62,
  );
  sx.quadraticCurveTo(x + w * 0.02, y - h * 0.72, x + w * 0.1, y - h);
  sx.bezierCurveTo(x + w * 0.22, y - h * 0.7, x + w * 0.35, y - h * 0.37, x + w * 0.52, y);
  sx.closePath();
  sx.fill();
  sx.fillStyle = "#46565e78";
  sx.beginPath();
  sx.moveTo(x + w * 0.1, y - h);
  sx.bezierCurveTo(x + w * 0.22, y - h * 0.7, x + w * 0.35, y - h * 0.37, x + w * 0.52, y);
  sx.lineTo(x + cell * 0.04, y);
  sx.closePath();
  sx.fill();
  sx.fillStyle = snow ? "#f5f5e9" : "#cbd2cd";
  sx.beginPath();
  sx.moveTo(x - w * 0.06, y - h * 0.73);
  sx.quadraticCurveTo(x + w * 0.02, y - h * 0.82, x + w * 0.1, y - h);
  sx.bezierCurveTo(
    x + w * 0.2,
    y - h * 0.73,
    x + w * 0.24,
    y - h * 0.61,
    x + w * 0.29,
    y - h * 0.48,
  );
  sx.quadraticCurveTo(x + w * 0.12, y - h * 0.59, x + w * 0.05, y - h * 0.55);
  sx.closePath();
  sx.fill();
  sx.strokeStyle = "#eef1e85c";
  sx.lineWidth = cell * 0.025;
  sx.beginPath();
  sx.moveTo(x - w * 0.08, y - h * 0.52);
  sx.quadraticCurveTo(x - w * 0.02, y - h * 0.68, x + w * 0.05, y - h * 0.67);
  sx.stroke();
}
// Неподвижный ландшафт заранее запекается во внеэкранный canvas; кадры рисуют только динамику.
// Пересчитывает неподвижный слой карты во внеэкранном буфере.
function bake() {
  const im = octx.createImageData(N, N),
    d = im.data,
    raw = new Uint8ClampedArray(N * N * 3);
  if (terrainNoiseSeed !== D.seed) {
    terrainNoise = mkNoise(D.seed + 4061);
    terrainNoiseSeed = D.seed;
  }
  // Соседние высоты дают направленный свет: западные склоны подсвечены, восточные получают мягкую тень.
  const elevation = (t) =>
    t === 0
      ? 0
      : t === 1
        ? 0.05
        : t === 2
          ? 0.12
          : t === 3
            ? 0.2
            : t === 4
              ? 0.24
              : t === 5
                ? 0.43
                : t === 6
                  ? 0.72
                  : t === 7
                    ? 0.86
                    : t === 8
                      ? 0.3
                      : t === 9
                        ? 0.2
                        : 0;
  const hAt = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : elevation(T[y * N + x]));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x,
        c = TC[T[i]],
        t = T[i],
        v = Math.round((terrainNoise(x / 11, y / 11, 24) - 0.5) * 9);
      let r = c[0] + v,
        g = c[1] + v,
        b = c[2] + v;
      let light =
        1 + (hAt(x - 1, y) - hAt(x + 1, y)) * 0.34 + (hAt(x, y + 1) - hAt(x, y - 1)) * 0.25;
      light = Math.max(0.78, Math.min(1.2, light));
      r *= light;
      g *= light;
      b *= light;
      if (t >= 2 && t <= 7) {
        let shore = 0;
        if (x > 0 && T[i - 1] < 2) shore++;
        if (x < N - 1 && T[i + 1] < 2) shore++;
        if (y > 0 && T[i - N] < 2) shore++;
        if (y < N - 1 && T[i + N] < 2) shore++;
        if (shore) {
          const k = t === 2 ? 0.12 : -0.055;
          r += (244 - r) * k;
          g += (226 - g) * k;
          b += (167 - b) * k;
        }
      }
      if (season == 3 && t > 1 && t < 6) {
        const k = 0.65 * Math.min(1, D.winter);
        r += (240 - r) * k;
        g += (244 - g) * k;
        b += (250 - b) * k;
      } else if (season == 2 && (t == 3 || t == 4)) {
        r += 40;
        g -= 15;
        b -= 10;
      }
      raw[i * 3] = Math.max(0, Math.min(255, r));
      raw[i * 3 + 1] = Math.max(0, Math.min(255, g));
      raw[i * 3 + 2] = Math.max(0, Math.min(255, b));
    }
  // Соседние клетки немного смешиваются на границах: берег и биомы читаются как единая нарисованная поверхность.
  const weight = [1, 2, 1];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      let sr = 0,
        sg = 0,
        sb = 0,
        sw = 0;
      for (let oy = -1; oy <= 1; oy++)
        for (let ox = -1; ox <= 1; ox++) {
          const xx = Math.max(0, Math.min(N - 1, x + ox)),
            yy = Math.max(0, Math.min(N - 1, y + oy)),
            j = (yy * N + xx) * 3,
            w = weight[ox + 1] * weight[oy + 1];
          sr += raw[j] * w;
          sg += raw[j + 1] * w;
          sb += raw[j + 2] * w;
          sw += w;
        }
      const k = i * 4,
        q = i * 3;
      d[k] = raw[q] * 0.58 + (sr / sw) * 0.42;
      d[k + 1] = raw[q + 1] * 0.58 + (sg / sw) * 0.42;
      d[k + 2] = raw[q + 2] * 0.58 + (sb / sw) * 0.42;
      d[k + 3] = 255;
    }
  // Мягко увеличиваем базовый слой, а детали поверх него остаются нарисованными векторными кистями.
  octx.putImageData(im, 0, 0);
  sx.imageSmoothingEnabled = true;
  sx.filter = "blur(0.8px)";
  sx.drawImage(off, 0, 0, N * SC, N * SC);
  sx.filter = "none";
  const S = SC;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x,
        t = T[i],
        h = (i * 2654435761) >>> 0,
        r1 = (h & 255) / 255,
        r2 = ((h >>> 8) & 255) / 255,
        px = (x + 0.5) * S,
        py = (y + 1) * S;
      if (t == 4 && r1 < 0.46) tree(px + (r1 - 0.5) * S * 0.12, py, S * 1.65);
      else if (t == 4) {
        sx.fillStyle = "#315f41";
        sx.beginPath();
        sx.ellipse(px, py - S * 0.12, S * 0.26, S * 0.13, -0.1, 0, 6.3);
        sx.fill();
        sx.fillStyle = "#68935b";
        sx.beginPath();
        sx.ellipse(px - S * 0.08, py - S * 0.16, S * 0.13, S * 0.08, -0.2, 0, 6.3);
        sx.fill();
      } else if (t == 3 && r1 > 0.68 && season != 3) {
        const fx = px + (r2 - 0.5) * S * 0.55,
          fy = py - S * 0.2;
        sx.strokeStyle = "#367b37";
        sx.lineWidth = S * 0.035;
        sx.beginPath();
        sx.moveTo(fx, fy);
        sx.quadraticCurveTo(fx - S * 0.02, fy - S * 0.16, fx + S * 0.015, fy - S * 0.28);
        sx.stroke();
        dot(fx + S * 0.015, fy - S * 0.29, S * 0.12, "#ffb52e");
        dot(fx - S * 0.07, fy - S * 0.32, S * 0.115, r2 > 0.5 ? "#ff4f8b" : "#fff4d8");
        dot(fx + S * 0.09, fy - S * 0.34, S * 0.11, r2 > 0.5 ? "#fff4d8" : "#ff4f8b");
      } else if (t == 2 && r1 > 0.62) {
        dot(px + (r2 - 0.5) * S * 0.6, py - S * 0.4, S * 0.12, "#ae8545");
        dot(px + (r2 - 0.2) * S * 0.4, py - S * 0.28, S * 0.07, "#fff0bd");
      } else if (t == 5) hill(px, py, S * 0.94, S * 0.68, S);
      else if (t == 6) peak(px, py, S * 1.5, S * 1.3, r1 > 0.6, S);
      else if (t == 7) peak(px, py, S * 1.5, S * 1.5, true, S);
      else if (t == 8 && r1 > 0.4)
        dot(px + (r2 - 0.5) * S * 0.6, py - S * 0.5, S * 0.12, "#ffd34d");
    }
}
// Полные модели рисуются один раз в спрайт-атлас: на каждом кадре остаётся только лёгкий drawImage.
function makeCreatureSprite(species) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const p = canvas.getContext("2d");
  const ellipse = (x, y, rx, ry, color) => {
    p.fillStyle = color;
    p.beginPath();
    p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    p.fill();
  };
  const round = (x, y, w, h, r, color, outline = "#263449") => {
    p.fillStyle = color;
    p.strokeStyle = outline;
    p.lineWidth = 3;
    p.beginPath();
    p.roundRect(x, y, w, h, r);
    p.fill();
    p.stroke();
  };
  const line = (x1, y1, x2, y2, width, color) => {
    p.strokeStyle = color;
    p.lineWidth = width;
    p.lineCap = "round";
    p.beginPath();
    p.moveTo(x1, y1);
    p.lineTo(x2, y2);
    p.stroke();
  };
  if (species === "sheep") {
    line(42, 82, 39, 112, 8, "#685c4d");
    line(61, 82, 60, 114, 8, "#685c4d");
    line(86, 82, 88, 111, 8, "#685c4d");
    line(103, 78, 107, 108, 8, "#685c4d");
    for (const [x, y, r] of [
      [54, 59, 25],
      [76, 54, 27],
      [93, 65, 21],
      [70, 72, 25],
      [47, 73, 17],
    ])
      ellipse(x, y, r, r * 0.78, "#fff9e9");
    ellipse(74, 60, 31, 22, "#fffdf4");
    ellipse(98, 49, 17, 18, "#d7c5aa");
    ellipse(103, 51, 13, 15, "#fff0d6");
    ellipse(110, 43, 5, 8, "#e7b6ac");
    ellipse(95, 40, 5, 7, "#e7b6ac");
    ellipse(108, 48, 2.5, 2.5, "#352b2a");
    ellipse(117, 54, 3, 2, "#ef8b8b");
    line(60, 47, 51, 36, 3, "#e6d9c4");
    line(83, 40, 89, 29, 3, "#e6d9c4");
    ellipse(47, 114, 7, 3, "#403a37");
    ellipse(61, 116, 7, 3, "#403a37");
    ellipse(89, 113, 7, 3, "#403a37");
    ellipse(108, 110, 7, 3, "#403a37");
  } else if (species === "wolf") {
    line(44, 72, 40, 108, 9, "#354050");
    line(61, 75, 63, 109, 8, "#59647a");
    line(87, 73, 84, 108, 9, "#354050");
    line(103, 70, 108, 105, 8, "#59647a");
    p.fillStyle = "#313d52";
    p.beginPath();
    p.moveTo(40, 58);
    p.quadraticCurveTo(22, 35, 18, 58);
    p.quadraticCurveTo(26, 69, 42, 70);
    p.fill();
    ellipse(68, 62, 38, 22, "#8997b3");
    ellipse(91, 49, 23, 22, "#9eabc4");
    ellipse(108, 57, 20, 11, "#d9d7d1");
    p.fillStyle = "#3d4a61";
    p.beginPath();
    p.moveTo(80, 35);
    p.lineTo(86, 12);
    p.lineTo(101, 35);
    p.closePath();
    p.fill();
    p.fillStyle = "#3d4a61";
    p.beginPath();
    p.moveTo(100, 33);
    p.lineTo(117, 17);
    p.lineTo(117, 42);
    p.closePath();
    p.fill();
    ellipse(106, 45, 3.8, 3.8, "#ffd344");
    ellipse(107, 45, 1.5, 2.5, "#202633");
    ellipse(122, 57, 3, 2, "#272d38");
    ellipse(46, 102, 7, 4, "#e3a949");
    ellipse(63, 103, 7, 4, "#e3a949");
    ellipse(84, 101, 7, 4, "#e3a949");
    ellipse(108, 99, 7, 4, "#e3a949");
  } else {
    const palettes = {
      human: {
        coat: "#2385ff",
        trim: "#ffd04e",
        hair: "#603923",
        skin: HEAD.human,
      },
      elf: {
        coat: "#09c995",
        trim: "#b7ff55",
        hair: "#f1c84d",
        skin: HEAD.elf,
      },
      orc: {
        coat: "#ff493d",
        trim: "#ffc12c",
        hair: "#30333c",
        skin: HEAD.orc,
      },
      dwarf: {
        coat: "#ffa51e",
        trim: "#fff06a",
        hair: "#7d3f27",
        skin: HEAD.dwarf,
      },
    };
    const q = palettes[species];
    // Ноги, сапоги, плащ и куртка собраны отдельными слоями, чтобы силуэт читался в движении.
    round(43, 82, 19, 32, 7, "#34445d");
    round(68, 82, 19, 32, 7, "#263b5c");
    ellipse(50, 114, 12, 6, "#392c2b");
    ellipse(78, 114, 12, 6, "#392c2b");
    p.fillStyle = species === "elf" ? "#075f55" : species === "orc" ? "#8f2936" : "#203d77";
    p.beginPath();
    p.moveTo(37, 54);
    p.lineTo(91, 54);
    p.lineTo(101, 99);
    p.quadraticCurveTo(64, 112, 28, 98);
    p.closePath();
    p.fill();
    round(34, 49, 59, 48, 12, q.coat, "#243047");
    round(39, 53, 49, 39, 9, q.coat);
    p.fillStyle = q.trim;
    p.beginPath();
    p.moveTo(63, 54);
    p.lineTo(73, 57);
    p.lineTo(65, 91);
    p.lineTo(57, 57);
    p.closePath();
    p.fill();
    line(38, 64, 25, 84, 11, q.coat);
    line(89, 63, 101, 82, 11, q.coat);
    ellipse(24, 87, 7, 7, q.skin);
    ellipse(102, 84, 7, 7, q.skin);
    round(54, 39, 19, 17, 5, q.skin, "#6b4c39");
    const face = p.createRadialGradient(57, 48, 2, 65, 55, 26);
    face.addColorStop(0, "#fff0bf");
    face.addColorStop(0.55, q.skin);
    face.addColorStop(1, species === "orc" ? "#4c9f39" : "#b77a55");
    ellipse(64, 31, 20, 22, face);
    ellipse(45, 34, 4, 7, q.skin);
    ellipse(83, 34, 4, 7, q.skin);
    // Волосы и характерные черты различают расы даже без подписи в интерфейсе.
    if (species === "human") {
      p.fillStyle = q.hair;
      p.beginPath();
      p.moveTo(45, 31);
      p.quadraticCurveTo(43, 7, 65, 9);
      p.quadraticCurveTo(86, 11, 84, 30);
      p.lineTo(75, 24);
      p.lineTo(55, 24);
      p.closePath();
      p.fill();
    }
    if (species === "elf") {
      p.fillStyle = q.hair;
      p.beginPath();
      p.moveTo(45, 28);
      p.quadraticCurveTo(44, 7, 66, 8);
      p.quadraticCurveTo(87, 12, 83, 29);
      p.lineTo(75, 22);
      p.lineTo(53, 22);
      p.closePath();
      p.fill();
      p.fillStyle = q.trim;
      p.beginPath();
      p.moveTo(46, 36);
      p.lineTo(27, 29);
      p.lineTo(45, 43);
      p.fill();
      p.beginPath();
      p.moveTo(82, 36);
      p.lineTo(101, 29);
      p.lineTo(83, 43);
      p.fill();
    }
    if (species === "orc") {
      p.fillStyle = q.hair;
      p.beginPath();
      p.moveTo(47, 27);
      p.lineTo(48, 13);
      p.lineTo(58, 21);
      p.lineTo(66, 8);
      p.lineTo(73, 21);
      p.lineTo(84, 13);
      p.lineTo(82, 32);
      p.closePath();
      p.fill();
    }
    if (species === "dwarf") {
      p.fillStyle = "#9b5b28";
      p.beginPath();
      p.ellipse(64, 19, 24, 9, 0, Math.PI, Math.PI * 2);
      p.fill();
      p.fillStyle = q.hair;
      p.beginPath();
      p.moveTo(47, 38);
      p.quadraticCurveTo(64, 52, 81, 38);
      p.lineTo(77, 60);
      p.quadraticCurveTo(64, 71, 51, 60);
      p.closePath();
      p.fill();
    }
    if (species !== "orc" && species !== "dwarf") {
      ellipse(57, 33, 2.2, 2.4, "#26303a");
      ellipse(71, 33, 2.2, 2.4, "#26303a");
      line(61, 43, 68, 43, 2, "#9a4f49");
    } else {
      ellipse(57, 33, 3, 2.5, "#fff4d1");
      ellipse(72, 33, 3, 2.5, "#fff4d1");
      ellipse(58, 33, 1.4, 2, "#24262b");
      ellipse(73, 33, 1.4, 2, "#24262b");
      line(60, 44, 68, 44, 2, "#513429");
    }
    if (species === "orc") {
      p.fillStyle = "#fff0c8";
      p.beginPath();
      p.moveTo(48, 47);
      p.lineTo(54, 47);
      p.lineTo(54, 57);
      p.closePath();
      p.fill();
      p.beginPath();
      p.moveTo(80, 47);
      p.lineTo(74, 47);
      p.lineTo(74, 57);
      p.closePath();
      p.fill();
    }
    if (species === "dwarf") {
      line(54, 61, 64, 68, 4, "#f3bf54");
      line(74, 61, 64, 68, 4, "#f3bf54");
    }
    // Блики на броне и цветная эмблема добавляют читаемые детали при близком масштабе.
    line(43, 59, 51, 55, 3, "#ffffff8a");
    ellipse(64, 74, 5, 5, q.trim);
    ellipse(64, 74, 2, 2, "#fff8c7");
  }
  return canvas;
}
function crit(c) {
  const x = c.x,
    y = c.y,
    s = c.s,
    dir = Math.cos(c.a) >= 0 ? 1 : -1;
  if (!creatureSprites) {
    creatureSprites = {};
    for (const key in SPN) creatureSprites[key] = makeCreatureSprite(key);
  }
  const animal = s === "sheep" || s === "wolf",
    w = animal ? (s === "sheep" ? 2.55 : 2.8) : 1.72,
    h = animal ? (s === "sheep" ? 1.8 : 1.95) : 2.9,
    bob = Math.abs(Math.sin(tick * 0.18 + c.a * 7)) * 0.065;
  // След привязан к предыдущей экранной позиции, поэтому направление и скорость читаются даже при полном обзоре.
  if (c.renderX !== undefined && (x - c.renderX) ** 2 + (y - c.renderY) ** 2 > 0.02) {
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.strokeStyle = SPN[s][1];
    ctx.lineWidth = 0.16;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(c.renderX, c.renderY - 0.4);
    ctx.lineTo(x, y - 0.4);
    ctx.stroke();
    ctx.restore();
  }
  c.renderX = x;
  c.renderY = y;
  ctx.fillStyle = "#07152266";
  ctx.beginPath();
  ctx.ellipse(x + 0.08, y + 0.13, animal ? 0.62 : 0.48, 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(dir, 1);
  ctx.drawImage(creatureSprites[s], -w / 2, -h, w, h);
  ctx.restore();
  if (c.k) {
    ctx.fillStyle = "#ffd42a";
    ctx.strokeStyle = "#7d4a00";
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(x - 0.28, y - h - 0.06);
    ctx.lineTo(x - 0.28, y - h - 0.31);
    ctx.lineTo(x - 0.1, y - h - 0.17);
    ctx.lineTo(x, y - h - 0.37);
    ctx.lineTo(x + 0.1, y - h - 0.17);
    ctx.lineTo(x + 0.28, y - h - 0.31);
    ctx.lineTo(x + 0.28, y - h - 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
const OV = ["#ffaac810", "#ffdc780c", "#dc6e1e24", "#bedcff48"],
  SEAS = ["🌸 Весна", "☀ Лето", "🍂 Осень", "❄ Зима"];
function nightLevel() {
  return forcedNight === null
    ? D.dayLen
      ? Math.min(1, Math.max(0, (0.4 - (0.5 + 0.5 * Math.cos((tick / D.dayLen) * 6.283))) / 0.4))
      : 0
    : forcedNight
      ? 1
      : 0;
}
// Изменяемые объекты рисуются из короткого списка клеток поверх запечённого рельефа.
function drawFeatures(vx0, vy0, vx1, vy1) {
  const minGX = Math.max(0, ((vx0 - 1) / 8) | 0),
    maxGX = Math.min(gridW - 1, ((vx1 + 1) / 8) | 0),
    minGY = Math.max(0, ((vy0 - 1) / 8) | 0),
    maxGY = Math.min(gridW - 1, ((vy1 + 1) / 8) | 0);
  for (let gy = minGY; gy <= maxGY; gy++)
    for (let gx = minGX; gx <= maxGX; gx++)
      for (let i = featureHead[gy * gridW + gx]; i !== -1; i = featureNext[i]) {
        const x = i % N,
          y = (i / N) | 0;
        if (x < vx0 - 1 || x > vx1 + 1 || y < vy0 - 1 || y > vy1 + 1) continue;
        const berry = BERRY[i],
          ore = ORE[i],
          fence = FENCE[i],
          building = BUILDING[i];
        if (building || Hs[i]) {
          ctx.fillStyle = "#ad7747";
          ctx.fillRect(x + 0.16, y + 0.52, 0.68, 0.48);
          ctx.fillStyle = Hs[i] === 2 ? "#397c64" : "#67402d";
          ctx.beginPath();
          ctx.moveTo(x + 0.08, y + 0.57);
          ctx.lineTo(x + 0.5, y + 0.22);
          ctx.lineTo(x + 0.92, y + 0.57);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#3b2930";
          ctx.fillRect(x + 0.43, y + 0.76, 0.14, 0.24);
          ctx.fillStyle = "#ffd975";
          ctx.fillRect(x + 0.65, y + 0.68, 0.1, 0.1);
        }
        if (berry) {
          ctx.fillStyle = "#245d35";
          ctx.beginPath();
          ctx.arc(x + 0.38, y + 0.76, 0.19, 0, 6.3);
          ctx.fill();
          ctx.fillStyle = "#367b3d";
          ctx.beginPath();
          ctx.arc(x + 0.61, y + 0.72, 0.2, 0, 6.3);
          ctx.fill();
          ctx.fillStyle = "#e72e76";
          ctx.beginPath();
          ctx.arc(x + 0.32, y + 0.62, 0.07, 0, 6.3);
          ctx.arc(x + 0.69, y + 0.66, 0.065, 0, 6.3);
          ctx.fill();
          ctx.fillStyle = "#8e35ca";
          ctx.beginPath();
          ctx.arc(x + 0.52, y + 0.59, 0.07, 0, 6.3);
          ctx.fill();
        }
        if (ore) {
          ctx.fillStyle = "#48545c";
          ctx.beginPath();
          ctx.moveTo(x + 0.2, y + 1);
          ctx.lineTo(x + 0.27, y + 0.68);
          ctx.lineTo(x + 0.46, y + 0.58);
          ctx.lineTo(x + 0.77, y + 0.73);
          ctx.lineTo(x + 0.81, y + 1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#e58b50";
          ctx.beginPath();
          ctx.arc(x + 0.44, y + 0.78, 0.075, 0, 6.3);
          ctx.arc(x + 0.62, y + 0.87, 0.06, 0, 6.3);
          ctx.fill();
        }
        if (fence) {
          ctx.fillStyle = "#80522c";
          ctx.fillRect(x + 0.08, y + 0.66, 0.84, 0.11);
          ctx.fillRect(x + 0.08, y + 0.93, 0.84, 0.11);
          for (let z = 0; z < 3; z++) ctx.fillRect(x + 0.18 + z * 0.32, y + 0.53, 0.09, 0.64);
        }
      }
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#0d1b2e";
  ctx.fillRect(0, 0, cv.width, cv.height);
  const nt = nightLevel(),
    dayButton = $("#bdn"),
    dayIcon = nt > 0.5 ? "☀" : "🌙";
  if (dayButton.textContent !== dayIcon) {
    dayButton.textContent = dayIcon;
    dayButton.title = nt > 0.5 ? "Переключить на день" : "Переключить на ночь";
  }
  const vx0 = Math.max(0, -cam.x / cam.z),
    vy0 = Math.max(0, -cam.y / cam.z),
    vx1 = Math.min(N, (cv.width - cam.x) / cam.z),
    vy1 = Math.min(N, (cv.height - cam.y) / cam.z);
  // Сортируется только видимая часть популяции; панорамирование/масштаб помечают список устаревшим.
  if (drawOrderDirty) {
    drawCreatures.length = 0;
    for (const c of crs)
      if (c.x >= vx0 - 2 && c.x <= vx1 + 2 && c.y >= vy0 - 3 && c.y <= vy1 + 1)
        drawCreatures.push(c);
    drawCreatures.sort((a, b) => a.y - b.y);
    drawOrderDirty = 0;
  }
  const cs = drawCreatures;
  const sx0 = Math.floor(vx0 * SC),
    sy0 = Math.floor(vy0 * SC),
    sx1 = Math.ceil(vx1 * SC),
    sy1 = Math.ceil(vy1 * SC);
  ctx.setTransform(cam.z, 0, 0, cam.z, cam.x, cam.y);
  ctx.imageSmoothingEnabled = true;
  if (sx1 > sx0 && sy1 > sy0)
    ctx.drawImage(
      stc,
      sx0,
      sy0,
      sx1 - sx0,
      sy1 - sy0,
      sx0 / SC,
      sy0 / SC,
      (sx1 - sx0) / SC,
      (sy1 - sy0) / SC,
    );
  drawFeatures(vx0, vy0, vx1, vy1);
  {
    // Тонкие изогнутые блики на воде заменяют прямоугольные пиксельные искры.
    ctx.lineCap = "round";
    for (let k = 0; k < 48; k++) {
      const i = (k * 7919 + Math.floor(tick / 12) * 104729) % (N * N),
        q = (i * 2654435761) >>> 0;
      if (T[i] < 2) {
        const x = (i % N) + (q & 255) / 255,
          y = ((i / N) | 0) + ((q >>> 8) & 255) / 255,
          len = 0.45 + (((q >>> 16) & 255) / 255) * 0.8;
        ctx.strokeStyle = T[i] == 0 ? "#b9e8e941" : "#fff0c966";
        ctx.lineWidth = 0.07 + (((q >>> 24) & 15) / 255) * 0.05;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len * 0.5, y - 0.1, x + len, y + 0.015);
        ctx.stroke();
      }
    }
    if (nt > 0.1) {
      ctx.fillStyle = "#ffd27a";
      for (const i of houseCells) {
        const x = i % N,
          y = (i / N) | 0;
        if (Hs[i] && x >= vx0 - 1 && x <= vx1 && y >= vy0 - 1 && y <= vy1)
          ctx.fillRect(x + 0.42, y + 0.55, 0.16, 0.16);
      }
    }
    for (const i of fireCells) {
      if (!F[i]) continue;
      const x = (i % N) + 0.5,
        y = ((i / N) | 0) + 0.6;
      if (x < vx0 - 1 || x > vx1 + 1 || y < vy0 - 1 || y > vy1 + 1) continue;
      const q = ((i * 2654435761 + tick * 97) >>> 0) & 255;
      ctx.fillStyle = "#d74413";
      ctx.beginPath();
      ctx.ellipse(x, y, 0.34, 0.4, 0, 0, 6.3);
      ctx.fill();
      ctx.fillStyle = "#ff9d22";
      ctx.beginPath();
      ctx.ellipse(x, y + 0.04, 0.25, 0.3, 0, 0, 6.3);
      ctx.fill();
      ctx.fillStyle = "#ffe16b";
      ctx.beginPath();
      ctx.ellipse(x, y + 0.12, 0.12 + (q / 255) * 0.05, 0.2, 0, 0, 6.3);
      ctx.fill();
    }
    for (const c of cs) crit(c);
    if (sel && !sel.dead) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.ellipse(sel.x, sel.y + 0.28, 0.8, 0.25, 0, 0, 6.3);
      ctx.stroke();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = OV[season];
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.globalAlpha = nt * 0.6;
  ctx.fillStyle = "#08102f";
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.globalAlpha = 1;
  if (season >= 2) {
    ctx.fillStyle = season == 3 ? "#fff" : "#e8883a";
    for (let k = 0; k < (season == 3 ? 120 : 44); k++) {
      const sp = 1 + (k % 5) * 0.4,
        x = (k * 173 + Math.sin(tick * 0.02 + k) * 25 + cv.width * 9) % cv.width,
        y = (tick * sp * (season == 3 ? 1 : 0.6) + k * 91) % cv.height;
      ctx.beginPath();
      if (season == 3) ctx.arc(x, y, 1.15, 0, 6.3);
      else ctx.ellipse(x, y, 1.7, 0.8, -0.4, 0, 6.3);
      ctx.fill();
    }
  }
  ctx.setTransform(cam.z, 0, 0, cam.z, cam.x, cam.y);
  // Прицел остаётся компактным, а большая кисть обводит именно клетки, которые попадут под рисование.
  const ux = 1 / cam.z,
    arm = 6 * ux,
    gap = 1.5 * ux,
    cursorX = Math.floor(mouse.x) + 0.5,
    cursorY = Math.floor(mouse.y) + 0.5;
  ctx.lineCap = "square";
  ctx.beginPath();
  ctx.moveTo(cursorX - arm, cursorY);
  ctx.lineTo(cursorX - gap, cursorY);
  ctx.moveTo(cursorX + gap, cursorY);
  ctx.lineTo(cursorX + arm, cursorY);
  ctx.moveTo(cursorX, cursorY - arm);
  ctx.lineTo(cursorX, cursorY - gap);
  ctx.moveTo(cursorX, cursorY + gap);
  ctx.lineTo(cursorX, cursorY + arm);
  ctx.strokeStyle = "#071522";
  ctx.lineWidth = 3 * ux;
  ctx.stroke();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.25 * ux;
  ctx.stroke();
  if (size > 1 && mouse.x >= 0 && mouse.y >= 0 && mouse.x < N && mouse.y < N) {
    const cx = Math.floor(mouse.x),
      cy = Math.floor(mouse.y),
      inside = (dx, dy) => dx * dx + dy * dy <= size * size + 0.5;
    ctx.beginPath();
    for (let dy = -size; dy <= size; dy++)
      for (let dx = -size; dx <= size; dx++) {
        if (!inside(dx, dy)) continue;
        const x = cx + dx,
          y = cy + dy;
        if (!inside(dx, dy - 1)) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + 1, y);
        }
        if (!inside(dx, dy + 1)) {
          ctx.moveTo(x, y + 1);
          ctx.lineTo(x + 1, y + 1);
        }
        if (!inside(dx - 1, dy)) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 1);
        }
        if (!inside(dx + 1, dy)) {
          ctx.moveTo(x + 1, y);
          ctx.lineTo(x + 1, y + 1);
        }
      }
    ctx.strokeStyle = "#061522";
    ctx.lineWidth = 2 * ux;
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 0.8 * ux;
    ctx.stroke();
  }
}
