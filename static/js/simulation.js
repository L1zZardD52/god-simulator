// Поведение жителей описано отдельными функциями; каждая задача хранит цель до завершения пути.
function cell(x, y) {
  // Превращает координаты сетки в индекс плоского массива карты.
  return (y | 0) * N + (x | 0);
}
const xOf = (i) => i % N,
  yOf = (i) => (i / N) | 0;
function landAt(x, y) {
  // Возвращает номер связного острова; 0 означает непроходимую/неразмеченную клетку.
  return x >= 0 && y >= 0 && x < N && y < N ? landId[cell(x, y)] : 0;
}
function nearestCell(c, predicate, radius = 55) {
  // Ищет ближайший ресурс в радиусе и отсекает клетки других островов.
  let best = -1,
    bd = radius * radius,
    cid = landAt(c.x, c.y),
    cx = Math.round(c.x),
    cy = Math.round(c.y);
  for (let y = Math.max(0, cy - radius); y <= Math.min(N - 1, cy + radius); y++)
    for (let x = Math.max(0, cx - radius); x <= Math.min(N - 1, cx + radius); x++) {
      const i = y * N + x;
      if (landId[i] !== cid || !predicate(i, x, y)) continue;
      const d = (x - c.x) ** 2 + (y - c.y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  return best;
}
function getSettlement(c) {
  // Приписывает человека/эльфа к ближайшему поселению того же вида или создаёт новое.
  if (!CRAFTING_SPECIES.has(c.s)) return null;
  let s = settlements.find((x) => x.id === c.settlementId);
  if (s) return s;
  s = settlements.find((x) => x.species === c.s && Math.hypot(x.x - c.x, x.y - c.y) < 22);
  if (!s) {
    s = {
      id: nextSettlementId++,
      species: c.s,
      x: c.x,
      y: c.y,
      wood: 0,
      stone: 0,
      iron: 0,
      food: 0,
      houses: 0,
      workers: 0,
      fenced: false,
    };
    settlements.push(s);
  }
  c.settlementId = s.id;
  c.homeX = s.x;
  c.homeY = s.y;
  return s;
}
function walkable(i) {
  // Лава, вода и непроходимые высоты блокируют путь для наземного существа.
  const t = T[i];
  return t >= 2 && t !== 8 && (t < 6 || t === 9);
}
function setJob(c, job, x = c.x, y = c.y) {
  // Записывает название работы, цель и срок, прежде чем планировщик выберет новую задачу.
  c.job = job;
  c.jobX = x;
  c.jobY = y;
  c.jobTicks = job === "rest" || job === "patrol" || job === "graze" ? 90 : 800;
  c.workTicks = 0;
}
function moveTo(c, tx, ty) {
  // Двигает существо лишь на часть клетки за такт; так цель достигается плавно, без телепорта.
  const dx = tx - c.x,
    dy = ty - c.y,
    d = Math.hypot(dx, dy);
  if (d < 0.16) return true;
  const max = DS[c.s].speed * Math.min(1.2, Math.max(0.8, c.g)),
    step = Math.min(max, d, 0.16 + max);
  let ax = (dx / d) * step,
    ay = (dy / d) * step;
  // Сначала проверяется прямой шаг; направления обхода заранее вычислены без аллокаций и тригонометрии.
  for (const [ca, sa] of MOVE_DIRECTIONS) {
    const vx = ax * ca - ay * sa,
      vy = ax * sa + ay * ca,
      nx = c.x + vx,
      ny = c.y + vy;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
    const i = cell(nx, ny);
    if (
      !walkable(i) ||
      landId[i] !== landAt(c.x, c.y) ||
      (FENCE[i] && (c.s === "orc" || c.s === "wolf" || c.s === "sheep"))
    )
      continue;
    c.x = nx;
    c.y = ny;
    c.a = Math.atan2(vy, vx);
    c.en = Math.max(0, c.en - 0.00008);
    return Math.hypot(tx - c.x, ty - c.y) < 0.2;
  }
  return false;
}
const MOVE_DIRECTIONS = [
  [1, 0],
  [Math.cos(0.55), Math.sin(0.55)],
  [Math.cos(-0.55), Math.sin(-0.55)],
  [Math.cos(1.05), Math.sin(1.05)],
  [Math.cos(-1.05), Math.sin(-1.05)],
  [0, 1],
  [0, -1],
];
function placeBuilding(s, type, x, y) {
  // Ставит дом на свободную клетку и отмечает владельца для карты и статистики.
  const ix = Math.round(x),
    iy = Math.round(y);
  if (ix < 1 || iy < 1 || ix >= N - 1 || iy >= N - 1) return false;
  const i = cell(ix, iy);
  if (!walkable(i) || BUILDING[i] || FENCE[i]) return false;
  BUILDING[i] = type;
  registerFeature(i);
  Hs[i] = s.species === "human" ? 1 : 2;
  houseCells.push(i);
  houseListed[i] = 1;
  dirty = 1;
  if (type === 1) s.houses++;
  return true;
}
function addFenceRing(s, r = 6) {
  // Замыкает квадратный загон вокруг центра поселения; забор блокирует вход хищникам.
  let made = 0;
  for (let y = Math.floor(s.y - r); y <= s.y + r; y++)
    for (let x = Math.floor(s.x - r); x <= s.x + r; x++) {
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
      if (
        Math.abs(x - (s.x - r)) < 0.6 ||
        Math.abs(x - (s.x + r)) < 0.6 ||
        Math.abs(y - (s.y - r)) < 0.6 ||
        Math.abs(y - (s.y + r)) < 0.6
      ) {
        const i = cell(x, y);
        if (walkable(i) && !BUILDING[i] && !FENCE[i]) {
          FENCE[i] = 1;
          registerFeature(i);
          made++;
        }
      }
    }
  dirty = 1;
  return made >= 24;
}
function storeCarried(c, s) {
  // Перекладывает личную добычу в общий склад поселения перед следующим заданием.
  s.wood += c.wood;
  s.stone += c.stone;
  s.iron += c.iron;
  s.food += c.food;
  c.wood = c.stone = c.iron = c.food = 0;
}
function decideSettler(c, s) {
  // Приоритеты жителей: восстановить силы, еда, строительство, материалы, затем патруль.
  const nearHome = Math.hypot(c.x - s.x, c.y - s.y);
  if (c.en < 0.2) {
    setJob(c, "rest", s.x, s.y);
    return;
  }
  if (s.iron >= 2 && s.wood >= 2 && (s.tools || 0) < Math.ceil(s.workers / 2)) {
    setJob(c, "craft_tool", s.x, s.y);
    return;
  }
  if (c.food < 2 && s.food < 4) {
    const b = nearestCell(c, (i) => BERRY[i] > 0, 40);
    if (b >= 0) {
      setJob(c, "forage", b % N, (b / N) | 0);
      return;
    }
    const animal = crs.find(
      (a) => a.s === "sheep" && !a.dead && (a.x - c.x) ** 2 + (a.y - c.y) ** 2 < 100,
    );
    if (animal) {
      setJob(c, "forage", animal.x, animal.y);
      return;
    }
  }
  if (nearHome > 12) {
    setJob(c, "return_home", s.x, s.y);
    return;
  }
  // Housing expands with residents; fence follows once the first cluster exists.
  if (s.houses < Math.max(2, Math.ceil(s.workers / 3)) && s.wood >= 8 && s.stone >= 2) {
    setJob(c, "build_house", s.x + (Math.random() - 0.5) * 5, s.y + (Math.random() - 0.5) * 5);
    return;
  }
  if (!s.fenced && s.houses >= 2 && s.wood >= 8) {
    setJob(c, "build_fence", s.x, s.y);
    return;
  }
  if (c.wood > 0 || c.stone > 0 || c.iron > 0 || c.food > 0) {
    setJob(c, "return_home", s.x, s.y);
    return;
  }
  if (s.wood < 8) {
    const t = nearestCell(c, (i) => T[i] === 4, 38);
    if (t >= 0) {
      setJob(c, "gather_wood", t % N, (t / N) | 0);
      return;
    }
  }
  if (s.iron < 4) {
    const m = nearestCell(c, (i) => ORE[i] > 0, 45);
    if (m >= 0) {
      setJob(c, "gather_iron", m % N, (m / N) | 0);
      return;
    }
  }
  if (s.stone < 4) {
    const t = nearestCell(c, (i) => T[i] === 5 || T[i] === 6, 32);
    if (t >= 0) {
      setJob(c, "gather_stone", t % N, (t / N) | 0);
      return;
    }
  }
  if (s.food < 8) {
    const b = nearestCell(c, (i) => BERRY[i] > 0, 40);
    if (b >= 0) {
      setJob(c, "forage", b % N, (b / N) | 0);
      return;
    }
  }
  setJob(c, "patrol", s.x + (Math.random() - 0.5) * 8, s.y + (Math.random() - 0.5) * 8);
}
function workAtTarget(c, s) {
  // Работа начинается только рядом с целью и занимает несколько тактов; здесь тратятся материалы.
  if (Math.hypot(c.x - c.jobX, c.y - c.jobY) > 0.65) {
    moveTo(c, c.jobX, c.jobY);
    return;
  }
  c.workTicks++;
  if (c.workTicks < 18) return;
  c.workTicks = 0;
  if (c.job === "gather_wood") {
    const i = cell(c.jobX, c.jobY);
    if (T[i] === 4 && c.wood < 4) {
      T[i] = 3;
      c.wood += 2 + Math.min(3, c.tools);
      c.xp += 2;
      c.jobTicks = 0;
      dirty = 1;
      return;
    }
  }
  if (c.job === "gather_stone" && c.stone < 4) {
    c.stone += 2;
    c.xp += 2;
    if (c.stone >= 4) c.jobTicks = 0;
    return;
  }
  if (c.job === "gather_iron") {
    const i = cell(c.jobX, c.jobY);
    if (ORE[i] && c.iron < 4) {
      ORE[i]--;
      c.iron += 2;
      c.xp += 3;
      if (c.iron >= 4 || !ORE[i]) c.jobTicks = 0;
      return;
    }
  }
  if (c.job === "forage") {
    const i = cell(c.jobX, c.jobY);
    if (BERRY[i] && c.food < 4) {
      BERRY[i]--;
      c.food += 3;
      c.en = Math.min(1, c.en + 0.22);
      c.xp++;
      c.jobTicks = 0;
      return;
    }
    const sheep = crs.find(
      (a) => a.s === "sheep" && !a.dead && (a.x - c.x) ** 2 + (a.y - c.y) ** 2 < 4,
    );
    if (sheep) {
      c.food++;
      c.en = Math.min(1, c.en + 0.1);
      c.jobTicks = 0;
      return;
    }
  }
  if (c.job === "craft_tool") {
    if (s.iron >= 2 && s.wood >= 2) {
      s.iron -= 2;
      s.wood -= 2;
      s.tools = (s.tools || 0) + 1;
      c.tools++;
      c.xp += 4;
      return;
    }
    c.jobTicks = 0;
  }
  if (c.job === "build_house") {
    if (s.wood >= 8 && s.stone >= 2 && placeBuilding(s, 1, c.jobX, c.jobY)) {
      s.wood -= 8;
      s.stone -= 2;
      c.xp += 8;
      return;
    }
    c.jobTicks = 0;
  }
  if (c.job === "build_fence") {
    if (s.wood >= 8 && addFenceRing(s)) {
      s.wood -= 8;
      s.fenced = true;
      c.xp += 4;
      return;
    }
    c.jobTicks = 0;
  }
}
function localRandom(c, r) {
  // Выбирает близкую точку для прогулки/потомства на том же острове.
  const a = Math.random() * 6.283,
    d = Math.random() * r,
    x = c.x + Math.cos(a) * d,
    y = c.y + Math.sin(a) * d;
  if (
    x >= 0 &&
    y >= 0 &&
    x < N &&
    y < N &&
    landAt(x, y) === landAt(c.x, c.y) &&
    walkable(cell(x, y))
  )
    return [x, y];
  return [c.homeX, c.homeY];
}
function rebuildCreatureGrid() {
  // Индексирует позиции на начало такта: охотник проверяет только соседние ячейки 8×8.
  const cells = gridW * gridW;
  if (gridHead.length !== cells) gridHead = new Int32Array(cells);
  if (gridNext.length < crs.length)
    gridNext = new Int32Array(Math.max(crs.length, gridNext.length * 2, 64));
  gridHead.fill(-1);
  for (let i = 0; i < crs.length; i++) {
    const c = crs[i],
      gx = Math.min(gridW - 1, Math.max(0, (c.x / 8) | 0)),
      gy = Math.min(gridW - 1, Math.max(0, (c.y / 8) | 0)),
      bucket = gy * gridW + gx;
    gridNext[i] = gridHead[bucket];
    gridHead[bucket] = i;
  }
}
function nearestPrey(c) {
  // Сканирует только клетки сетки рядом с хищником вместо полного списка популяции.
  let best = null,
    vision = DS[c.s].vision,
    bd = vision ** 2,
    minX = Math.max(0, ((c.x - vision - 8) / 8) | 0),
    maxX = Math.min(gridW - 1, ((c.x + vision + 8) / 8) | 0),
    minY = Math.max(0, ((c.y - vision - 8) / 8) | 0),
    maxY = Math.min(gridW - 1, ((c.y + vision + 8) / 8) | 0),
    allowed = PREY[c.s] || [],
    homeLand = landAt(c.x, c.y);
  for (let gy = minY; gy <= maxY; gy++)
    for (let gx = minX; gx <= maxX; gx++) {
      for (let i = gridHead[gy * gridW + gx]; i !== -1; i = gridNext[i]) {
        const p = crs[i];
        if (p === c || p.dead || !allowed.includes(p.s)) continue;
        const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
        if (d < bd && landAt(p.x, p.y) === homeLand) {
          best = p;
          bd = d;
        }
      }
    }
  return best;
}
function step() {
  // Один дискретный такт мира: обновление потребностей, решений, движения, роста и огня.
  tick++;
  if (landComponentsDirty) rebuildLandComponents();
  rebuildCreatureGrid();
  for (const s of settlements) s.workers = 0;
  for (const c of crs) if (CRAFTING_SPECIES.has(c.s)) getSettlement(c).workers++;
  // Потомство накапливается отдельно и добавляется после цикла, поэтому копия списка не нужна.
  for (const c of crs) {
    if (c.dead) continue;
    c.age++;
    c.en = Math.min(1, c.en + 0.00012);
    if (c.age > DS[c.s].life || c.en <= 0) {
      c.dead = 1;
      continue;
    }
    if (c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + 0.015);
    if (CRAFTING_SPECIES.has(c.s)) {
      const s = getSettlement(c);
      if (c.jobTicks > 0) c.jobTicks--;
      if (c.jobTicks <= 0) decideSettler(c, s);
      if (c.job === "return_home") {
        if (moveTo(c, s.x, s.y)) {
          storeCarried(c, s);
          setJob(c, "rest", s.x, s.y);
        }
      } else if (c.job === "rest") {
        if (Math.hypot(c.x - s.x, c.y - s.y) > 0.8) moveTo(c, s.x, s.y);
        else c.en = Math.min(1, c.en + 0.002);
      } else if (
        [
          "build_house",
          "build_fence",
          "gather_wood",
          "gather_stone",
          "gather_iron",
          "forage",
          "craft_tool",
        ].includes(c.job)
      )
        workAtTarget(c, s);
      else moveTo(c, c.jobX, c.jobY);
    } else if (c.s === "sheep") {
      const pen = settlements.find((s) => s.fenced && Math.hypot(s.x - c.x, s.y - c.y) < 10);
      if (pen) {
        c.homeX = pen.x;
        c.homeY = pen.y;
      }
      if (c.jobTicks-- <= 0) {
        const radius = pen ? 4.8 : 18,
          t = nearestCell(
            c,
            (i) => T[i] === 3 && (!pen || Math.hypot(xOf(i) - pen.x, yOf(i) - pen.y) < radius),
            radius * 2,
          );
        if (t >= 0) setJob(c, "graze", t % N, (t / N) | 0);
        else {
          const p = pen
            ? [pen.x + (Math.random() - 0.5) * 7, pen.y + (Math.random() - 0.5) * 7]
            : localRandom(c, 5);
          setJob(c, "graze", ...p);
        }
        c.jobTicks = 80;
      }
      if (Math.hypot(c.x - c.jobX, c.y - c.jobY) > 0.4) moveTo(c, c.jobX, c.jobY);
      else {
        c.en = Math.min(1, c.en + 0.001);
        c.workTicks++;
        if (c.workTicks > 500 && T[cell(c.x, c.y)] === 3) {
          c.workTicks = 0;
          const i = cell(c.x, c.y);
          if (T[i] === 3) {
            T[i] = 4;
            dirty = 1;
          }
        }
      }
    } else {
      const prey = nearestPrey(c);
      if (prey) {
        setJob(c, "hunt", prey.x, prey.y);
        moveTo(c, prey.x, prey.y);
        if ((c.x - prey.x) ** 2 + (c.y - prey.y) ** 2 < 1.3) {
          prey.hp -= c.strength * 0.22;
          if (prey.hp <= 0) {
            prey.dead = 1;
            c.en = Math.min(1, c.en + 0.35);
          }
        }
      } else {
        if (c.jobTicks-- <= 0) {
          const p = localRandom(c, c.s === "wolf" ? 12 : 8);
          setJob(c, c.s === "dwarf" ? "quarry" : "patrol", ...p);
          c.jobTicks = 100;
        }
        moveTo(c, c.jobX, c.jobY);
      }
    }
    if (c.xp >= c.level * 25) {
      c.xp = 0;
      c.level++;
      c.strength++;
      c.intelligence++;
    }
    if (c.en < 0.06) c.hp -= 0.04;
  }
  // Положение меняется во время такта; сортировка глубины теперь выполняется один раз перед кадром.
  drawOrderDirty = 1;
  // Удаляет погибших существ на месте, не создавая новый массив каждый такт.
  let write = 0;
  for (let read = 0; read < crs.length; read++) if (!crs[read].dead) crs[write++] = crs[read];
  if (write !== crs.length) {
    crs.length = write;
    drawOrderDirty = 1;
  }
  // Растительность и ягоды восстанавливаются понемногу, а не обходом всей карты.
  if (D.regrow > 0 && tick % 30 === 0) {
    let terrainChanged = false;
    for (let k = 0; k < Math.min(30, N); k++) {
      const i = (Math.random() * N * N) | 0;
      if (T[i] === 3 && Math.random() < D.regrow * 0.15) {
        T[i] = 4;
        terrainChanged = true;
      }
      if (BERRY[i] === 0 && T[i] === 3 && Math.random() < 0.003) {
        BERRY[i] = 3;
        registerFeature(i);
      }
    }
    if (terrainChanged) dirty = 1;
  }
  // Пары с достаточной энергией иногда дают потомство; общий лимит защищает от бесконтрольного роста.
  if (crs.length < D.maxPop && tick % 60 === 0) {
    for (const s of ["human", "elf", "orc", "dwarf", "sheep", "wolf"]) {
      const group = crs.filter((c) => c.s === s && c.en > 0.35);
      if (group.length > 1 && Math.random() < DS[s].birth * 60) {
        const p = group[(Math.random() * group.length) | 0],
          pt =
            s === "sheep"
              ? [p.homeX + (Math.random() - 0.5) * 2, p.homeY + (Math.random() - 0.5) * 2]
              : localRandom(p, 2);
        newborns.push(mk(s, ...pt, p));
      }
    }
    if (newborns.length) {
      crs.push(...newborns.splice(0));
      drawOrderDirty = 1;
    }
  }
  // Обрабатываем только активные пожары и удаляем погасшие элементы с конца списка.
  for (let k = fireCells.length - 1; k >= 0; k--) {
    const i = fireCells[k];
    if (F[i] > 0) {
      F[i]--;
      if (F[i] && Math.random() < D.fire * 0.08) {
        const x = i % N,
          y = (i / N) | 0;
        for (const j of [
          x > 0 ? i - 1 : i,
          x < N - 1 ? i + 1 : i,
          y > 0 ? i - N : i,
          y < N - 1 ? i + N : i,
        ])
          if (T[j] === 4 && Math.random() < 0.1) ignite(j);
      }
    }
    if (!F[i]) fireCells.splice(k, 1);
  }
}
