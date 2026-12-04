// Обработка инструментов карты и мыши: координаты экрана переводятся в клетку мира.
function act(e, down) {
  const wx = (e.clientX - cam.x) / cam.z,
    wy = (e.clientY - cam.y) / cam.z,
    x = Math.floor(wx),
    y = Math.floor(wy);
  mouse.x = wx;
  mouse.y = wy;
  if ((!down && !paint) || x < 0 || y < 0 || x >= N || y >= N) return;
  const R = size,
    [k, v] = tool.split(":");
  // Кисти земли, ресурсов, существ и сил используют общую круговую геометрию.
  dirty = 1;
  if (k == "t") {
    disc(x, y, R, (px, py, i) => {
      T[i] = +v;
      F[i] = 0;
      Hs[i] = 0;
    });
    landComponentsDirty = 1;
  } else if (k === "r") {
    disc(x, y, R, (px, py, i) => {
      if (!walkable(i)) return;
      if (v === "berry") {
        BERRY[i] = 4;
        T[i] = 3;
      } else if (v === "ore") ORE[i] = 12;
      else if (v === "fence") FENCE[i] = 1;
      registerFeature(i);
    });
    dirty = 1;
  } else if (k == "s") {
    if (down || Math.random() < 0.2)
      for (let n = 0, m = down ? Math.max(1, R) : 1; n < m; n++) {
        const a = Math.random() * 6.28,
          d = Math.random() * R,
          qx = x + Math.cos(a) * d,
          qy = y + Math.sin(a) * d;
        if (
          qx >= 0 &&
          qy >= 0 &&
          qx < N &&
          qy < N &&
          ok(v, T[(qy | 0) * N + (qx | 0)]) &&
          crs.length < D.maxPop
        ) {
          crs.push(mk(v, qx, qy));
          drawOrderDirty = 1;
        }
      }
  } else if (k == "i") {
    if (down) {
      inspectTile = { x, y };
      let b = null,
        bd = 2.5;
      for (const c of crs) {
        const d = wd(c.x, x) ** 2 + wd(c.y, y) ** 2;
        if (d < bd) {
          bd = d;
          b = c;
        }
      }
      sel = b;
      stats();
    }
  } else if (v == "fire")
    disc(x, y, R, (px, py, i) => {
      if (T[i] == 3 || T[i] == 4) ignite(i);
    });
  else if (v == "rain")
    disc(x, y, R, (px, py, i) => {
      F[i] = 0;
      if (T[i] == 9 && Math.random() < 0.6) T[i] = 3;
      else if (T[i] == 3 && Math.random() < D.rain) T[i] = 4;
    });
  else if (v == "bolt") {
    if (down) bolt(x, y);
  } else if (v == "meteor") {
    if (down) meteor(x, y, R + 2);
  } else if (v == "bless") {
    for (const c of crs)
      if (wd(c.x, x) ** 2 + wd(c.y, y) ** 2 <= R * R) {
        c.en = 1;
        c.hp = c.maxHp;
      }
  } else if (v == "kill") killR(x, y, R);
}
cv.onpointerdown = (e) => {
  // Shift/правая кнопка двигают камеру; обычное нажатие применяет выбранный инструмент.
  cv.setPointerCapture(e.pointerId);
  lx = e.clientX;
  ly = e.clientY;
  $("#hint").style.opacity = 0;
  if (e.button > 0 || e.shiftKey) pan = 1;
  else {
    paint = 1;
    act(e, true);
  }
};
cv.onpointermove = (e) => {
  // При перетаскивании сдвигаем камеру, иначе продолжаем рисовать/обновлять прицел.
  if (pan) {
    cam.x += e.clientX - lx;
    cam.y += e.clientY - ly;
    cam.x = Math.min(cv.width * 0.8, Math.max(cv.width * 0.2 - N * cam.z, cam.x));
    cam.y = Math.min(cv.height * 0.8, Math.max(cv.height * 0.2 - N * cam.z, cam.y));
    drawOrderDirty = 1;
  } else act(e, false);
  lx = e.clientX;
  ly = e.clientY;
};
cv.onpointerup = () => {
  // После правки рельефа пересчитываем острова один раз, а не после каждого мазка.
  pan = paint = 0;
  if (landComponentsDirty) rebuildLandComponents();
};
cv.oncontextmenu = (e) => e.preventDefault();
cv.addEventListener(
  "wheel",
  (e) => {
    // Масштабируем относительно курсора, чтобы точка под ним оставалась на месте.
    e.preventDefault();
    const f = e.deltaY < 0 ? 1.15 : 1 / 1.15,
      z = Math.min(60, Math.max((Math.min(cv.width, cv.height) / N) * 0.8, cam.z * f));
    cam.x = e.clientX - ((e.clientX - cam.x) * z) / cam.z;
    cam.y = e.clientY - ((e.clientY - cam.y) * z) / cam.z;
    cam.z = z;
    drawOrderDirty = 1;
  },
  { passive: false },
);
