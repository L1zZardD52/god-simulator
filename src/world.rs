//! Серверная модель для отдельной страницы `/ecosystem`.
//! Главная песочница `/` живёт в `static/js`; этот модуль обслуживает старую долинную демонстрацию.

use rand::Rng;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;

const WORLD_W: f32 = 1000.0;
const WORLD_H: f32 = 560.0;

/// Виды животных, названия которых сериализуются в snake_case для JavaScript-клиента.
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Species {
    Grazer,
    Stalker,
    Pollinator,
}

impl Species {
    /// Предельный возраст вида в игровых единицах времени.
    fn lifespan(self) -> f32 {
        match self {
            Self::Grazer => 140.0,
            Self::Stalker => 190.0,
            Self::Pollinator => 95.0,
        }
    }
}

/// Животное с координатами, запасом энергии и фазой анимации.
#[derive(Clone, Serialize)]
struct Creature {
    id: u32,
    species: Species,
    x: f32,
    y: f32,
    energy: f32,
    age: f32,
    facing: f32,
    phase: f32,
}

/// Растение с запасом сил, размером и фазой анимации.
#[derive(Clone, Serialize)]
struct Plant {
    kind: PlantKind,
    x: f32,
    y: f32,
    vigor: f32,
    size: f32,
    phase: f32,
}

/// Визуальный и пищевой тип растения.
#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "snake_case")]
enum PlantKind {
    Grass,
    Fern,
    Flower,
}

/// Полное состояние старой экосистемы; `serde` отправляет его клиенту как JSON.
#[derive(Clone, Serialize)]
pub struct World {
    tick: u64,
    day: f32,
    paused: bool,
    speed: f32,
    temperature: f32,
    rainfall: f32,
    weather: String,
    plants: Vec<Plant>,
    creatures: Vec<Creature>,
    events: VecDeque<String>,
    next_id: u32,
}

/// Действия, которые старый экран отправляет на сервер через WebSocket.
#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "snake_case")]
pub enum Command {
    Pause { paused: bool },
    Speed { value: f32 },
    Temperature { value: f32 },
    Rainfall { value: f32 },
    Spawn { species: Species },
    Rainburst,
    Plant { x: f32, y: f32 },
    Reset { preset: String },
}

impl World {
    /// Создаёт начальную долину, высаживает растения и размещает стартовые виды.
    pub fn new() -> Self {
        let mut world = Self {
            tick: 0,
            day: 0.37,
            paused: false,
            speed: 1.0,
            temperature: 21.0,
            rainfall: 0.62,
            weather: "Утренний туман".into(),
            plants: Vec::new(),
            creatures: Vec::new(),
            events: VecDeque::new(),
            next_id: 1,
        };
        let mut rng = rand::rng();
        for _ in 0..54 {
            world.plants.push(Plant {
                kind: match rng.random_range(0..10) {
                    0..=3 => PlantKind::Grass,
                    4..=6 => PlantKind::Fern,
                    _ => PlantKind::Flower,
                },
                x: rng.random_range(24.0..WORLD_W - 24.0),
                y: rng.random_range(438.0..492.0),
                vigor: rng.random_range(0.48..1.0),
                size: rng.random_range(0.9..1.6),
                phase: rng.random_range(0.0..6.28),
            });
        }
        for (species, amount) in [
            (Species::Grazer, 15),
            (Species::Stalker, 4),
            (Species::Pollinator, 11),
        ] {
            for _ in 0..amount {
                world.add_creature(species);
            }
        }
        world.note("Новая экосистема запущена. Баланс пока хрупкий.");
        world
    }

    /// Добавляет короткое сообщение в начало ленты наблюдений и держит только последние семь.
    fn note(&mut self, message: impl Into<String>) {
        self.events.push_front(message.into());
        self.events.truncate(7);
    }

    /// Создаёт животное в допустимой области и присваивает уникальный ID.
    fn add_creature(&mut self, species: Species) {
        let mut rng = rand::rng();
        let energy = match species {
            Species::Grazer => 0.72,
            Species::Stalker => 0.9,
            Species::Pollinator => 0.68,
        };
        self.creatures.push(Creature {
            id: self.next_id,
            species,
            x: rng.random_range(32.0..WORLD_W - 32.0),
            y: rng.random_range(442.0..WORLD_H - 20.0),
            energy,
            age: rng.random_range(0.0..24.0),
            facing: if rng.random_bool(0.5) { 1.0 } else { -1.0 },
            phase: rng.random_range(0.0..6.28),
        });
        self.next_id += 1;
    }

    /// Применяет одно действие интерфейса, проверяя пределы значений и популяции.
    pub fn command(&mut self, command: Command) {
        match command {
            Command::Pause { paused } => {
                self.paused = paused;
                self.note(if paused {
                    "Время остановлено"
                } else {
                    "Симуляция продолжена"
                });
            }
            Command::Speed { value } => self.speed = value.clamp(0.5, 3.0),
            Command::Temperature { value } => self.temperature = value.clamp(-5.0, 42.0),
            Command::Rainfall { value } => self.rainfall = value.clamp(0.0, 1.0),
            Command::Spawn { species } => {
                if self.creatures.len() < 240 {
                    self.add_creature(species);
                }
                let name = match species {
                    Species::Grazer => "травоядное",
                    Species::Stalker => "хищник",
                    Species::Pollinator => "опылитель",
                };
                self.note(format!("В биом выпущен новый вид: {name}"));
            }
            Command::Rainburst => {
                self.rainfall = 1.0;
                for plant in &mut self.plants {
                    plant.vigor = (plant.vigor + 0.18).min(1.0);
                }
                self.weather = "Ливень".into();
                self.note("Ливень наполнил почву влагой");
            }
            Command::Plant { x, y } => {
                if self.plants.len() < 260 {
                    self.plants.push(Plant {
                        kind: match rand::rng().random_range(0..10) {
                            0..=3 => PlantKind::Grass,
                            4..=6 => PlantKind::Fern,
                            _ => PlantKind::Flower,
                        },
                        x: x.clamp(12.0, WORLD_W - 12.0),
                        y: y.clamp(435.0, 492.0),
                        vigor: 0.95,
                        size: 1.1,
                        phase: rand::rng().random_range(0.0..6.28),
                    });
                    self.note("Высажен новый росток");
                }
            }
            Command::Reset { preset } => *self = Self::preset(&preset),
        }
    }

    /// Сбрасывает состояние и затем применяет один из готовых климатических сценариев.
    fn preset(name: &str) -> Self {
        let mut world = Self::new();
        match name {
            "drought" => {
                world.temperature = 35.0;
                world.rainfall = 0.08;
                world.weather = "Засуха".into();
                for p in &mut world.plants {
                    p.vigor *= 0.52;
                }
                world.note("Сценарий «Засуха»: удержите биом от коллапса");
            }
            "bloom" => {
                world.temperature = 22.0;
                world.rainfall = 0.95;
                world.weather = "Сезон цветения".into();
                for p in &mut world.plants {
                    p.vigor = 1.0;
                }
                for _ in 0..8 {
                    world.add_creature(Species::Pollinator);
                }
                world.note("Сценарий «Цветение»: жизнь быстро набирает силу");
            }
            "wild" => {
                world.temperature = 17.0;
                world.rainfall = 0.52;
                world.weather = "Дикая долина".into();
                for _ in 0..12 {
                    world.add_creature(Species::Grazer);
                }
                for _ in 0..5 {
                    world.add_creature(Species::Stalker);
                }
                world.note("Сценарий «Дикая долина»: равновесие хищника и добычи");
            }
            _ => world.note("Сценарий «Равновесие»: наблюдайте за живым миром"),
        }
        world
    }

    /// Выполняет один серверный такт: климат, растения, поведение, питание и размножение.
    pub fn step(&mut self) {
        if self.paused {
            return;
        }
        self.tick += 1;
        let dt = self.speed;
        self.day = (self.day + 0.00036 * dt) % 1.0;
        let daylight = ((self.day * std::f32::consts::TAU).sin() + 1.0) * 0.5;
        let mut rng = rand::rng();

        if self.tick % 1000 == 0 {
            if rng.random_bool(0.48) {
                self.weather = "Короткий дождь".into();
                self.rainfall = (self.rainfall + 0.28).min(1.0);
                self.note("Прошёл короткий дождь — растения получили влагу");
            } else {
                self.weather = "Сухой ветер".into();
                self.rainfall = (self.rainfall - 0.22).max(0.0);
                self.note("Сухой ветер снижает влажность почвы");
            }
        }

        let growth = (0.00035 + self.rainfall * 0.0010 + daylight * 0.0003
            - (self.temperature - 27.0).max(0.0) * 0.00005)
            .max(0.00008)
            * dt;
        for plant in &mut self.plants {
            plant.vigor = (plant.vigor + growth).min(1.0);
            plant.phase += 0.015 * dt;
        }
        if self.plants.len() < 260
            && rng.random_bool((self.rainfall as f64 * 0.035).clamp(0.001, 0.035))
        {
            self.plants.push(Plant {
                kind: match rng.random_range(0..10) {
                    0..=3 => PlantKind::Grass,
                    4..=6 => PlantKind::Fern,
                    _ => PlantKind::Flower,
                },
                x: rng.random_range(18.0..WORLD_W - 18.0),
                y: rng.random_range(438.0..492.0),
                vigor: 0.38,
                size: rng.random_range(0.7..1.2),
                phase: rng.random_range(0.0..6.28),
            });
        }

        // Снимок координат нужен потому, что охотники перемещаются, пока ищут добычу.
        let actors: Vec<(u32, Species, f32, f32)> = self
            .creatures
            .iter()
            .map(|c| (c.id, c.species, c.x, c.y))
            .collect();
        // Пищевые изменения копим отдельно и применяем после обхода животных.
        let mut eaten_plants = vec![0.0f32; self.plants.len()];
        let mut pollinated = vec![false; self.plants.len()];
        let mut hunted = Vec::new();
        let mut newborns = Vec::new();
        let population_before_births = self.creatures.len();

        for creature in &mut self.creatures {
            creature.age += 0.018 * dt;
            creature.energy -= match creature.species {
                Species::Grazer => 0.0017,
                Species::Stalker => 0.0021,
                Species::Pollinator => 0.0014,
            } * dt;
            creature.phase += 0.08 * dt;

            // Травоядные ищут растения, опылители — цветы с высоким запасом сил,
            // а хищник выбирает ближайшее ещё не выбранное травоядное.
            let target = match creature.species {
                Species::Grazer => self
                    .plants
                    .iter()
                    .enumerate()
                    .filter(|(_, p)| p.vigor > 0.08)
                    .min_by(|(_, a), (_, b)| {
                        dist2(creature.x, creature.y, a.x, a.y)
                            .total_cmp(&dist2(creature.x, creature.y, b.x, b.y))
                    })
                    .map(|(i, p)| (p.x, p.y, Some(i), None)),
                Species::Pollinator => self
                    .plants
                    .iter()
                    .enumerate()
                    .filter(|(_, p)| p.vigor > 0.45)
                    .min_by(|(_, a), (_, b)| {
                        dist2(creature.x, creature.y, a.x, a.y)
                            .total_cmp(&dist2(creature.x, creature.y, b.x, b.y))
                    })
                    .map(|(i, p)| (p.x, p.y, Some(i), None)),
                Species::Stalker => actors
                    .iter()
                    .filter(|(id, s, _, _)| *s == Species::Grazer && !hunted.contains(id))
                    .min_by(|(_, _, ax, ay), (_, _, bx, by)| {
                        dist2(creature.x, creature.y, *ax, *ay)
                            .total_cmp(&dist2(creature.x, creature.y, *bx, *by))
                    })
                    .map(|(id, _, x, y)| (*x, *y, None, Some(*id))),
            };
            // Если цель в пределах досягаемости — кормимся/охотимся; иначе движемся к ней.
            if let Some((tx, ty, plant_index, prey_id)) = target {
                let dx = tx - creature.x;
                let dy = ty - creature.y;
                let d = (dx * dx + dy * dy).sqrt().max(0.001);
                creature.facing = if dx >= 0.0 { 1.0 } else { -1.0 };
                let reach = if creature.species == Species::Pollinator {
                    14.0
                } else {
                    11.0
                };
                if d < reach {
                    match creature.species {
                        Species::Grazer => {
                            if let Some(i) = plant_index {
                                eaten_plants[i] += 0.025;
                                creature.energy = (creature.energy + 0.011).min(1.5);
                            }
                        }
                        Species::Pollinator => {
                            if let Some(i) = plant_index {
                                pollinated[i] = true;
                                creature.energy = (creature.energy + 0.0035).min(1.4);
                            }
                        }
                        Species::Stalker => {
                            if let Some(id) = prey_id {
                                hunted.push(id);
                                creature.energy = (creature.energy + 0.38).min(1.55);
                            }
                        }
                    }
                } else {
                    let pace = match creature.species {
                        Species::Grazer => 0.85,
                        Species::Stalker => 1.15,
                        Species::Pollinator => 1.8,
                    } * dt;
                    creature.x += dx / d * pace;
                    creature.y += dy / d * pace;
                }
            } else if rng.random_bool(0.025) {
                creature.x += rng.random_range(-5.0..5.0) * dt;
                creature.y += rng.random_range(-3.0..3.0) * dt;
            }
            creature.x = creature.x.clamp(12.0, WORLD_W - 12.0);
            creature.y = creature.y.clamp(438.0, WORLD_H - 10.0);

            if creature.energy > 1.18
                && rng.random_bool(0.006 * dt as f64)
                && population_before_births + newborns.len() < 240
            {
                creature.energy *= 0.55;
                newborns.push(Creature {
                    id: 0,
                    species: creature.species,
                    x: creature.x + rng.random_range(-10.0..10.0),
                    y: creature.y + rng.random_range(-7.0..7.0),
                    energy: 0.68,
                    age: 0.0,
                    facing: creature.facing,
                    phase: 0.0,
                });
            }
        }

        // Применяем накопленное поедание и небольшую пользу от опыления.
        for (i, plant) in self.plants.iter_mut().enumerate() {
            plant.vigor = (plant.vigor - eaten_plants[i]
                + if pollinated[i] && rng.random_bool(0.001) {
                    0.003
                } else {
                    0.0
                })
            .clamp(0.0, 1.0);
        }
        // Удаляем умерших и съеденных, затем присваиваем ID появившимся детёнышам.
        let before = self.creatures.len();
        self.creatures
            .retain(|c| c.energy > 0.0 && c.age < c.species.lifespan() && !hunted.contains(&c.id));
        let deaths = before - self.creatures.len();
        for mut baby in newborns {
            baby.id = self.next_id;
            self.next_id += 1;
            self.creatures.push(baby);
        }
        if deaths > 0 && self.tick % 24 == 0 {
            self.note(format!("В биоме произошло естественных потерь: {deaths}"));
        }

        let weak = self.plants.iter().filter(|p| p.vigor < 0.02).count();
        if weak > 20 && self.tick % 180 == 0 {
            self.weather = "Почва истощена".into();
        }
        if self.tick % 3600 == 0 {
            self.note("Смена сезона: условия среды начинают меняться");
            self.temperature += rng.random_range(-3.0..3.0);
        }
    }
}

/// Квадрат евклидова расстояния: сравнивать его быстрее, чем вычислять корень.
fn dist2(x1: f32, y1: f32, x2: f32, y2: f32) -> f32 {
    let dx = x1 - x2;
    let dy = y1 - y2;
    dx * dx + dy * dy
}
