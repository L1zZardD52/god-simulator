//! Поиск IP-адреса компьютера внутри локальной сети для стартовой подсказки в консоли.

use network_interface::{NetworkInterface, NetworkInterfaceConfig};
use std::net::IpAddr;

/// Возвращает предпочтительный частный IPv4-адрес (Wi-Fi и типичная домашняя подсеть выше).
pub fn lan_ip() -> Option<String> {
    let interfaces = NetworkInterface::show().ok()?;
    let mut candidates = Vec::new();
    for interface in interfaces {
        // Виртуальные и loopback-интерфейсы не подходят для подключения другого устройства.
        if interface.internal {
            continue;
        }
        for address in interface.addr {
            // Сайт показывает IPv4; IPv6 здесь не используется.
            let IpAddr::V4(ip) = address.ip() else {
                continue;
            };
            if !ip.is_private() || ip.is_loopback() || ip.is_link_local() {
                continue;
            }
            // При нескольких сетях домашний Wi-Fi обычно является самым ожидаемым адресом.
            let name = interface.name.to_lowercase();
            let wifi = name.contains("wi-fi")
                || name.contains("wifi")
                || name.contains("wireless")
                || name.contains("wlan")
                || name.contains("беспровод");
            let subnet_rank = if ip.octets()[0] == 192 && ip.octets()[1] == 168 {
                0
            } else if ip.octets()[0] == 10 {
                1
            } else {
                2
            };
            candidates.push((!wifi, subnet_rank, ip));
        }
    }
    // Первый адрес после сортировки становится ссылкой, напечатанной сервером.
    candidates.sort_by_key(|(not_wifi, subnet_rank, _)| (*not_wifi, *subnet_rank));
    candidates.first().map(|(_, _, ip)| ip.to_string())
}

// Главная игра поставляется как встроенный в бинарник HTML-файл.
