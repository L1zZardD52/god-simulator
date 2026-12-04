// Точка сборки браузерной игры: связывает интерфейс, мир, симуляцию и отрисовку.
build();
// Кнопки паузы, скорости, дня/ночи, нового мира и сохранения параметров.
$("#bp").onclick = () => {
  paused = !paused;
  $("#bp").textContent = paused ? "▶" : "⏸";
};
$("#bdn").onclick = () => {
  forcedNight = nightLevel() <= 0.5;
};
document.querySelectorAll("#top [data-v]").forEach(
  (b) =>
    (b.onclick = () => {
      D.speed = +b.dataset.v;
      paused = false;
      $("#bp").textContent = "⏸";
      refresh();
    }),
);
syncSpeedButtons();
$("#bg").onclick = () => {
  D.seed = (Math.random() * 1e6) | 0;
  paused = false;
  $("#bp").textContent = "⏸";
  refresh();
  gen();
  populate();
};
$("#bset").onclick = () => $("#drawer").classList.toggle("open");
$("#bpop").onclick = populate;
$("#bs").onclick = () => {
  try {
    localStorage.setItem("biome-god", sv());
  } catch (e) {}
};
$("#bl").onclick = () => {
  try {
    const j = JSON.parse(localStorage.getItem("biome-god"));
    if (j) load(j);
  } catch (e) {}
};
$("#be").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([sv()], { type: "application/json" }));
  a.download = "biome-settings.json";
  a.click();
};
$("#bi").onclick = () => $("#fi").click();
$("#fi").onchange = (e) => {
  const f = e.target.files[0];
  if (f)
    f.text().then((t) => {
      try {
        load(JSON.parse(t));
      } catch (x) {}
    });
};
$("#br").onclick = () => {
  Object.assign(D, D0);
  for (const k in DS0) Object.assign(DS[k], DS0[k]);
  refresh();
  gen();
};
onkeydown = (e) => {
  if (e.target.tagName == "INPUT") return;
  if (e.code == "Space") {
    e.preventDefault();
    $("#bp").click();
  }
  if (e.key == "[") size = Math.max(1, size - 1);
  if (e.key == "]") size = Math.min(25, size + 1);
  if ($("#bsz")) $("#bsz").value = size;
};
onresize = fit;
setTimeout(() => ($("#hint").style.opacity = 0), 8000);
try {
  const j = JSON.parse(localStorage.getItem("biome-god"));
  if (j) applySave(j);
} catch (e) {}
// Старые сохранения могли содержать тестовую скорость; каждый новый запуск начинается с обычного темпа.
D.speed = 1;
refresh();
// При старте сначала создаются поверхность и существа; дальше кадры идут через requestAnimationFrame.
gen();
populate();
// Время учитывает длительность кадра; первый вызов тоже идёт через requestAnimationFrame, чтобы получить timestamp.
let acc = 0,
  lastFrame = performance.now(),
  runtimeError = null;
function loop(now) {
  if (!runtimeError) {
    try {
      const frameNow = Number.isFinite(now) ? now : performance.now(),
        dt = Math.min(250, Math.max(0, frameNow - lastFrame)) / (1000 / 60);
      lastFrame = frameNow;
      if (!paused) {
        // Накопитель отделяет скорость симуляции от частоты монитора и ограничивает рывки после паузы.
        acc = Math.min(16, acc + dt * D.speed);
        let updates = 0;
        while (acc + 1e-7 >= 1 && updates < 16) {
          acc = Math.max(0, acc - 1);
          step();
          updates++;
        }
      }
      if (dirty && fr % 3 == 0) {
        // Неподвижный слой карты перерисовываем только после правки мира, не на каждом кадре.
        bake();
        dirty = 0;
      }
      draw();
      // Панели достаточно обновляться четыре раза в секунду, это снижает лишние обходы популяции.
      if (fr % 15 == 0) stats();
    } catch (error) {
      runtimeError = error;
      paused = true;
      console.error(error);
      $("#bp").textContent = "▶";
      $("#st").textContent = `Ошибка симуляции: ${error.message}`;
    }
  }
  fr++;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
