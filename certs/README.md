# Сертификаты Минцифры

Здесь лежит корневой сертификат **НУЦ Минцифры России** — без него TLS-соединение с GigaChat падает с ошибкой `SELF_SIGNED_CERT_IN_CHAIN`.

| Файл | Назначение |
|---|---|
| `russian_trusted_root_ca.crt` | Корневой сертификат. Скачан с `https://gu-st.ru/content/lending/russian_trusted_root_ca_pem.crt` 05.12.2026 |

## Когда нужен

- Если приложение запускается в Node.js и обращается к `https://ngw.devices.sberbank.ru:9443` или `https://api.giga.chat`.
- Если вы запускаете `node scripts/gigachat-check.mjs` и получаете ошибку сертификата.

Приложение само находит сертификат по пути `certs/russian_trusted_root_ca.crt` (или `certs/ca_bundle.pem`, или путь из `GIGACHAT_CA_BUNDLE`).

## Как обновить

1. Скачайте актуальный сертификат с https://www.gosuslugi.ru/crt.
2. Сохраните как `russian_trusted_root_ca.crt` в этой папке.
3. Перезапустите приложение.

Сертификат публичный: это корневой сертификат удостоверяющего центра, а не секрет. Проверку TLS отключать нельзя (`rejectUnauthorized: false` и подобное запрещено): правильное решение — доверять сертификату, а не игнорировать проверку.
