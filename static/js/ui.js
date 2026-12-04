// Подписи типов клеток для панели осмотра карты.
const TILE_NAMES = {
  0: "Глубокая вода",
  1: "Мелководье",
  2: "Песок",
  3: "Трава",
  4: "Лес",
  5: "Холмы",
  6: "Горы",
  7: "Снег",
  8: "Лава",
  9: "Выжженная земля",
};
// Обновляет верхнюю статистику и карточку выбранной клетки/существа.
function stats() {
  const n = {},
    g = {},
    K = {};
  let totalTools = 0,
    totalBoats = 0,
    houses = 0,
    iron = 0;
  for (const c of crs) {
    c.k = 0;
    n[c.s] = (n[c.s] || 0) + 1;
    g[c.s] = (g[c.s] || 0) + c.g;
    totalTools += c.tools || 0;
    totalBoats += c.boats || 0;
    if (civ(c.s) && (!K[c.s] || c.age > K[c.s].age)) K[c.s] = c;
  }
  for (const s in K) K[s].k = 1;
  for (const s of settlements) {
    houses += s.houses;
    iron += s.iron;
  }
  const ic = (s) => SPN[s][0].split(" ")[0];
  $("#st").textContent =
    Object.keys(SPN)
      .map((s) => ic(s) + (n[s] || 0))
      .join("  ") +
    "  " +
    (D.year ? SEAS[season] : "") +
    ` · 🏠 ${houses} · ⛏ ${iron} · 🛠 ${totalTools} · ⛵ ${totalBoats}`;
  $("#gn").textContent =
    "🧬 " +
    Object.keys(n)
      .map((s) => ic(s) + (g[s] / n[s]).toFixed(2))
      .join(" ");
  const c = sel,
    el = $("#info"),
    tile = inspectTile;
  let html = "";
  if (tile && tile.x >= 0 && tile.y >= 0 && tile.x < N && tile.y < N) {
    const i = tile.y * N + tile.x,
      features = [];
    if (BERRY[i]) features.push(`🫐 Ягодный куст (${BERRY[i]} ягод)`);
    if (ORE[i]) features.push(`⛏ Руда (${ORE[i]} ед.)`);
    if (BUILDING[i]) features.push("🏠 Дом");
    if (FENCE[i]) features.push("🚧 Забор");
    if (F[i]) features.push("🔥 Огонь");
    html = `
      <b>📍 Клетка ${tile.x + 1}, ${tile.y + 1}</b><br>
      Поверхность: ${TILE_NAMES[T[i]] || "Неизвестно"}<br>
      ${features.length ? features.join("<br>") : "Нет ресурсов и построек"}
    `;
  }
  if (c && !c.dead) {
    const years = Math.floor(c.age / 60),
      job = JOB_NAMES[c.job] || c.job,
      speed = DS[c.s].speed * Math.min(1.2, Math.max(0.8, c.g)),
      s = settlements.find((x) => x.id === c.settlementId);
    html +=
      (html ? '<hr style="border:0;border-top:1px solid #ffffff25;margin:7px 0">' : "") +
      `<b>${SPN[c.s][0]}${c.k ? " 👑 старейшина" : ""}</b><br>
      Возраст: ${years} лет · Здоровье: ${Math.ceil(c.hp)} / ${c.maxHp}<br>
      Уровень развития: ${c.level} · Опыт: ${Math.floor(c.xp)}<br>
      Сила: ${c.strength} · Разум: ${c.intelligence}<br>
      Энергия: ${Math.round(c.en * 100)} ед. · Скорость: ${speed.toFixed(2)} кл./такт<br>
      Зрение: ${(DS[c.s].vision * c.v).toFixed(1)} кл. · Ремесло: ${c.craftSkill}<br>
      В сумке: 🌲 ${c.wood} · 🪨 ${c.stone} · ⛏ ${c.iron || 0} · 🫐 ${c.food || 0}<br>
      У поселения: 🏠 ${s?.houses || 0} · 🌲 ${s?.wood || 0} · 🪨 ${s?.stone || 0} · ⛏ ${s?.iron || 0}<br>
      Занятие: ${job}`;
  }
  el.style.display = html ? "block" : "none";
  el.innerHTML = html;
}
// Настройки, значения которых в интерфейсе показываются как доля от 100.
const PERCENT_SETTINGS = new Set([
  "sea",
  "forest",
  "island",
  "rough",
  "fire",
  "rain",
  "regrow",
  "forestGrow",
  "lava",
  "build",
  "mutate",
  "disasters",
  "birth",
  "aggr",
]);
// Переводит внутренние числа настроек в короткие понятные подписи.
function displaySetting(key, value, owner) {
  const n = Number(value);
  if (key === "speed")
    return owner === D ? `${n}×` : `${Number.isInteger(n) ? n : n.toFixed(2)} кл./такт`;
  if (key === "size") return `${n} клеток`;
  if (key === "life") return `${Math.round(n / 60)} лет`;
  if (key === "year" || key === "dayLen") return n ? `${n} тактов` : "выкл.";
  if (key === "burn") return `${Math.round(n / 60)} сек.`;
  if (key === "war" || key === "civ") return n ? "вкл." : "выкл.";
  if (key === "winter") return `${n.toFixed(1)}×`;
  if (PERCENT_SETTINGS.has(key)) return `${n < 0.01 ? (n * 100).toFixed(1) : Math.round(n * 100)}%`;
  if (Number.isInteger(n)) return `${n}`;
  return n.toFixed(2);
}
// Отмечает выбранный режим времени и сообщает состояние для доступности.
function syncSpeedButtons() {
  document.querySelectorAll("#top [data-v]").forEach((b) => {
    const active = Number(b.dataset.v) === Number(D.speed);
    b.classList.toggle("speed-active", active);
    b.setAttribute("aria-pressed", String(active));
  });
}
// Связывает ползунок с полем настроек и его текстовым значением.
function bind(i, out, o, k) {
  ctl.push([i, out, o, k]);
  i.value = o[k];
  out.textContent = displaySetting(k, o[k], o);
}
// Создаёт одну строку настройки; при необходимости запускает callback.
function row(box, o, k, l, mn, mx, st, cb) {
  const d = document.createElement("label");
  d.className = "setting-row";
  d.innerHTML = `<span>${l}</span><input type=range min=${mn} max=${mx} step=${st}><output></output>`;
  const i = d.querySelector("input"),
    out = d.querySelector("output");
  bind(i, out, o, k);
  i.oninput = () => {
    o[k] = +i.value;
    out.textContent = displaySetting(k, o[k], o);
    if (k === "speed") {
      paused = false;
      $("#bp").textContent = "⏸";
      syncSpeedButtons();
    }
  };
  if (cb) i.onchange = cb;
  box.append(d);
}
// Добавляет сворачиваемую группу настроек.
function sec(title, parent) {
  const d = document.createElement("details");
  d.innerHTML = `<summary>${title}</summary>`;
  parent.append(d);
  return d;
}
// Показывает в панели текущие значения после загрузки пресета или сохранения.
function refresh() {
  for (const [i, out, o, k] of ctl) {
    i.value = o[k];
    out.textContent = displaySetting(k, o[k], o);
  }
  $("#seed").value = D.seed;
  syncSpeedButtons();
}
// Перестраивает набор кистей для выбранной вкладки.
function tools(tab) {
  $("#tools").innerHTML =
    TABS[tab]
      .map(
        (a) =>
          `<button data-t="${a[0]}" class="${a[0] == tool ? "on" : ""}">${a[1]}<small>${a[2]}</small></button>`,
      )
      .join("") +
    '<input id=bsz type=range min=1 max=25 title="Кисть" style="width:72px;margin-left:5px">';
  $("#bsz").value = size;
  $("#bsz").oninput = (e) => (size = +e.target.value);
  $("#tabs")
    .querySelectorAll("button")
    .forEach((b) => b.classList.toggle("on", b.dataset.k == tab));
}
// Собирает элементы управления, пресеты и настройки мира.
function build() {
  $("#tabs").innerHTML = Object.keys(TABS)
    .map((k) => `<button data-k="${k}">${k}</button>`)
    .join("");
  $("#tabs").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) tools(b.dataset.k);
  };
  $("#tools").onclick = (e) => {
    const b = e.target.closest("button[data-t]");
    if (!b) return;
    tool = b.dataset.t;
    $("#tools")
      .querySelectorAll("button[data-t]")
      .forEach((x) => x.classList.toggle("on", x == b));
  };
  tools("🌍 Земля");
  const g = $("#drawer");
  g.innerHTML = `
    <h3>⚙ Настройки мира</h3>
    <label>
      <span>Номер мира</span>
      <input id="seed" type="number">
      <button id="dice" title="Случайный номер">🎲</button>
    </label>
    <div class="pr" id="prs"></div>
  `;
  PR.forEach(([n, o]) => {
    const b = document.createElement("button");
    b.textContent = n;
    b.onclick = () => {
      Object.assign(D, o);
      refresh();
      gen();
    };
    $("#prs").append(b);
  });
  GEN.slice(0, 4).forEach((r) => row(g, D, ...r, gen));
  const m = sec("Ещё настройки рельефа", g);
  GEN.slice(4).forEach((r) => row(m, D, ...r, gen));
  const s = sec("Симуляция и стихии", g);
  SIM.forEach((r) => row(s, D, ...r));
  const v = sec("Виды существ", g);
  for (const k in SPN) {
    const d = sec(SPN[k][0], v);
    SPR.forEach((r) => row(d, DS[k], ...r));
  }
  g.insertAdjacentHTML(
    "beforeend",
    `
      <div class="pr" style="margin-top: 12px">
        <button id="bpop">➕ Заселить (до 10)</button>
        <button id="bs">Сохранить</button>
        <button id="bl">Загрузить</button>
        <button id="be">Экспорт</button>
        <button id="bi">Импорт</button>
        <button id="br">Сброс мира</button>
      </div>
      <input id="fi" type="file" accept=".json" hidden>
    `,
  );
  $("#seed").onchange = (e) => {
    D.seed = +e.target.value || 1;
    gen();
  };
  $("#dice").onclick = () => {
    D.seed = (Math.random() * 1e6) | 0;
    refresh();
    gen();
  };
}
const OLD_SPEEDS_V1 = {
    human: 0.06,
    elf: 0.07,
    orc: 0.06,
    dwarf: 0.05,
    sheep: 0.04,
    wolf: 0.09,
  },
  OLD_SPEEDS_V2 = {
    human: 0.16,
    elf: 0.18,
    orc: 0.14,
    dwarf: 0.12,
    sheep: 0.13,
    wolf: 0.2,
  },
  OLD_SPEEDS_V3 = { human: 1, elf: 1, orc: 1, dwarf: 1, sheep: 1, wolf: 1 },
  SAVE_VERSION = 4;
const sv = () => JSON.stringify({ version: SAVE_VERSION, D, DS });
function applySave(j) {
  Object.assign(D, j.D || {});
  for (const k in j.DS || {}) Object.assign(DS[k], j.DS[k]);
  if ((j.version || 1) < SAVE_VERSION) {
    const version = j.version || 1,
      old = version < 2 ? OLD_SPEEDS_V1 : version < 3 ? OLD_SPEEDS_V2 : OLD_SPEEDS_V3;
    for (const s in old) if (Math.abs(DS[s].speed - old[s]) < 1e-8) DS[s].speed = DS0[s].speed;
  }
  D.speed = Math.max(0, Math.min(8, Number(D.speed) || 0));
  refresh();
}
function load(j) {
  applySave(j);
  paused = false;
  $("#bp").textContent = "⏸";
  gen();
}
