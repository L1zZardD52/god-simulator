//! HTTP-сервер сайта и WebSocket для отдельной старой демонстрации `/ecosystem`.
//! Главная карта `/` использует браузерную симуляцию из `static/js` и не синхронизирует миры между игроками.

use crate::{
    network::lan_ip,
    world::{Command, World},
};
use axum::{
    Router,
    extract::{
        State,
        ws::{Message, WebSocket, WebSocketUpgrade},
    },
    http::header,
    response::IntoResponse,
    routing::get,
};
use futures_util::{SinkExt, StreamExt};
use std::{
    net::{Ipv4Addr, SocketAddr},
    sync::Arc,
    time::Duration,
};
use tokio::{
    sync::{Mutex, broadcast},
    time,
};

#[derive(Clone)]
struct AppState {
    // Mutex защищает общий экземпляр старой модели, к которому обращаются WebSocket-клиенты.
    world: Arc<Mutex<World>>,
    // Sender рассылает подписанным клиентам JSON-снимки по мере обновления модели.
    updates: broadcast::Sender<String>,
}

/// Отдаёт уже встроенный при компиляции файл и запрещает браузеру держать устаревшую копию.
fn static_asset(content_type: &'static str, body: &'static str) -> impl IntoResponse {
    (
        [
            (header::CONTENT_TYPE, content_type),
            (header::CACHE_CONTROL, "no-store"),
        ],
        body,
    )
}

// Каждый обработчик связывает HTTP-путь с соответствующим файлом из папки static.
async fn app_css() -> impl IntoResponse {
    static_asset(
        "text/css; charset=utf-8",
        include_str!("../static/css/app.css"),
    )
}
async fn js_config() -> impl IntoResponse {
    static_asset(
        "text/javascript; charset=utf-8",
        include_str!("../static/js/config.js"),
    )
}
async fn js_world() -> impl IntoResponse {
    static_asset(
        "text/javascript; charset=utf-8",
        include_str!("../static/js/world.js"),
    )
}
async fn js_simulation() -> impl IntoResponse {
    static_asset(
        "text/javascript; charset=utf-8",
        include_str!("../static/js/simulation.js"),
    )
}
async fn js_input() -> impl IntoResponse {
    static_asset(
        "text/javascript; charset=utf-8",
        include_str!("../static/js/input.js"),
    )
}
async fn js_renderer() -> impl IntoResponse {
    static_asset(
        "text/javascript; charset=utf-8",
        include_str!("../static/js/renderer.js"),
    )
}
async fn js_ui() -> impl IntoResponse {
    static_asset(
        "text/javascript; charset=utf-8",
        include_str!("../static/js/ui.js"),
    )
}
async fn js_main() -> impl IntoResponse {
    static_asset(
        "text/javascript; charset=utf-8",
        include_str!("../static/js/main.js"),
    )
}
async fn index() -> impl IntoResponse {
    static_asset(
        "text/html; charset=utf-8",
        include_str!("../static/index.html"),
    )
}

async fn ecosystem() -> impl IntoResponse {
    static_asset(
        "text/html; charset=utf-8",
        include_str!("../static/ecosystem.html"),
    )
}

/// Переключает WebSocket-соединение на асинхронную обработку команд и обновлений.
async fn websocket(
    State(state): State<AppState>,
    ws: WebSocketUpgrade,
) -> axum::response::Response {
    ws.on_upgrade(move |socket| session(socket, state))
}

/// Старый экран `/ecosystem` получает начальное состояние, отправляет команды и слушает снимки.
async fn session(mut socket: WebSocket, state: AppState) {
    // Сначала клиенту нужен полный текущий мир для первичной отрисовки.
    let initial = {
        let world = state.world.lock().await;
        serde_json::to_string(&*world).unwrap_or_else(|_| "{}".into())
    };
    if socket.send(Message::Text(initial.into())).await.is_err() {
        return;
    }
    let (mut sender, mut receiver) = socket.split();
    let mut updates = state.updates.subscribe();
    loop {
        // Одновременно принимаем действия игрока и отправляем новые состояния модели.
        tokio::select! {
            incoming = receiver.next() => {
                match incoming {
                    Some(Ok(Message::Text(text))) => {
                        if let Ok(command) = serde_json::from_str::<Command>(&text) {
                            state.world.lock().await.command(command);
                        }
                    }
                    Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                    _ => {}
                }
            }
            update = updates.recv() => {
                if let Ok(json) = update {
                    if sender.send(Message::Text(json.into())).await.is_err() { break; }
                }
            }
        }
    }
}

pub async fn run() {
    // Серверная модель нужна только странице /ecosystem; основная игра создаёт мир в браузере.
    let world = Arc::new(Mutex::new(World::new()));
    let (updates, _) = broadcast::channel::<String>(8);
    let state = AppState {
        world: world.clone(),
        updates: updates.clone(),
    };

    // Фоновый цикл старой серверной модели: шаг и JSON раз в 100 мс только при подключённом клиенте.
    tokio::spawn(async move {
        let mut timer = time::interval(Duration::from_millis(100));
        loop {
            timer.tick().await;
            // Главная песочница работает в браузере. Без клиента старого режима
            // серверу незачем обновлять модель и собирать JSON.
            if updates.receiver_count() == 0 {
                continue;
            }
            let snapshot = {
                let mut current = world.lock().await;
                current.step();
                serde_json::to_string(&*current).unwrap_or_else(|_| "{}".into())
            };
            let _ = updates.send(snapshot);
        }
    });

    // HTTP-маршруты: стили и JS отдельными файлами, две страницы и WebSocket старого режима.
    let app = Router::new()
        .route("/css/app.css", get(app_css))
        .route("/js/config.js", get(js_config))
        .route("/js/world.js", get(js_world))
        .route("/js/simulation.js", get(js_simulation))
        .route("/js/input.js", get(js_input))
        .route("/js/renderer.js", get(js_renderer))
        .route("/js/ui.js", get(js_ui))
        .route("/js/main.js", get(js_main))
        .route("/", get(index))
        .route("/ecosystem", get(ecosystem))
        .route("/ws", get(websocket))
        .with_state(state);
    // 0.0.0.0 принимает подключения по localhost и по LAN-адресу компьютера.
    let addr = SocketAddr::from((Ipv4Addr::UNSPECIFIED, 8765));
    let lan_ip = lan_ip().unwrap_or_else(|| "узнайте через ipconfig".to_owned());
    println!(
        "\nBIOME LAB — живой симулятор экосистемы\n\
        На этом компьютере: http://127.0.0.1:8765\n\
        В локальной сети: http://{lan_ip}:8765\n\
        Остановить: Ctrl+C\n"
    );
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("не удалось открыть порт 8765");
    axum::serve(listener, app)
        .await
        .expect("ошибка веб-сервера");
}
