# C4-диаграммы Telegram-бота

Четыре диаграммы в формате [PlantUML](https://plantuml.com/) с библиотекой
[C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML). Описывают
**целевое состояние** бота по ТЗ `docs/specs/01-currency-exchange.md`,
`docs/specs/02-weather.md` и сценариям `docs/use-cases/user/`: команды
`/start`, `/convert`, `/weather` и ответ по умолчанию.

Текущая реализация в `src/` пока описывает старое поведение (эхо, `/joke`,
`/help`, wttr.in, конвертация только в USD) — диаграммы служат ориентиром
для доработки, а не зеркалом кода.

| Файл | Уровень C4 | Что показывает | Источник |
| --- | --- | --- | --- |
| [`01-context.puml`](01-context.puml) | L1 — контекст | Пользователь, бот-конвертер с погодой, Telegram Bot API, Frankfurter и WeatherAPI.com | FR-1…FR-4 обоих ТЗ |
| [`02-container.puml`](02-container.puml) | L2 — контейнеры | Hono-приложение в одном процессе, внешние сервисы, HTTPS-туннель и секреты окружения | оба ТЗ |
| [`03-component.puml`](03-component.puml) | L3 — компоненты | Маршруты → use cases `/start`, `/convert`, `/weather`, ответ по умолчанию → адаптеры Telegram, Frankfurter и WeatherAPI.com; слои Presentation / Application / Adapters | `docs/specs`, `docs/use-cases/user` |
| [`04-deployment.puml`](04-deployment.puml) | Deployment | Устройство пользователя, облако Telegram, туннель, сервисы Frankfurter и WeatherAPI.com, машина с процессом Node.js на порту 3002, секреты вне репозитория | оба ТЗ, NFR-2 |

## Что заложено в диаграммы

- Команды: `/start`, `/convert <сумма> <из> <в>`, `/weather <город>`.
  Эха, `/joke` и `/help` нет.
- Любое сообщение вне трёх команд (включая неизвестную команду и стикер)
  получает ответ по умолчанию: «Рад буду помочь, выбери команду:» и список
  из двух команд — без строки `/start`.
- `/convert` пересчитывает из одной валюты в другую (`/convert 100 USD EUR`),
  а не только в USD.
- `/start` обращается к пользователю по имени из профиля Telegram.
- Погода берётся из WeatherAPI.com (`current.json`, `lang=ru`) с персональным
  API-ключом; описание приходит уже на русском.
- Секреты (`BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `WEATHER_API_KEY`) хранятся
  вне репозитория, в репозитории — только шаблон с заглушками.
- Отредактированные сообщения и прочие апдейты без нового сообщения
  игнорируются (`200 {}`), а сообщение без текста уходит в ответ по умолчанию.
- Архитектура прежняя: один процесс Node.js, вебхук вместо polling,
  слои Presentation → Application → Adapters, без БД и очередей.

## Чем код пока отличается от диаграмм

| Сейчас в `src/` | На диаграммах |
| --- | --- |
| Эхо с задержкой 5 секунд | Ответ по умолчанию со списком команд |
| Есть `/joke` и `/help` | Только `/start`, `/convert`, `/weather` |
| `/convert [сумма] <валюта>` → USD | `/convert <сумма> <из> <в>` |
| Погода из wttr.in | Погода из WeatherAPI.com, `lang=ru` |
| `token.mjs` с секретами в рабочей копии | Секреты вне репозитория, в git только заглушки |
| `edited_message` обрабатывается как новое сообщение | Правки игнорируются, `200 {}` |

## Как отрендерить

### VS Code

Установить расширение **PlantUML** (jebbs.plantuml), открыть `.puml` и нажать
`Alt+D` (или `Ctrl+Shift+P` → `PlantUML: Export Current Diagram`).

### IntelliJ IDEA / WebStorm

Установить плагин **PlantUML Integration** и открыть файл — превью появится справа.

### CLI

```bash
java -jar plantuml.jar -charset UTF-8 -tpng docs/c4/*.puml
```

Для SVG или PNG заменить `-tpng` на `-tsvg` (или наоборот). Результат
рендера — временный артефакт, в репозиторий его не коммитим.

Сценарии из `docs/use-cases/user/` рендерятся теми же командами:

```bash
java -jar plantuml.jar -charset UTF-8 -tpng docs/use-cases/user/*.puml
```

PlantUML называет готовый файл по имени из `@startuml`, а не по имени `.puml`:
рядом с `uc-start-message.puml` появится `UC_StartMessage.svg` / `.png`.

Флаг `-charset UTF-8` обязателен на Windows,
иначе кириллица может отобразиться некорректно.

> В файлах используется `!include <C4/C4_...>`. Это встроенная в PlantUML
> стандартная библиотека C4, поэтому интернет для рендера не нужен. Нужна
> достаточно свежая версия PlantUML (2020+).

## Соответствие ТЗ и сценариям

| Элемент диаграмм | Источник требований |
| --- | --- |
| `/start` с обращением по имени и примерами `/convert`, `/weather` | `docs/specs/01-currency-exchange.md` FR-2, `docs/specs/02-weather.md` FR-3, `docs/use-cases/user/uc-start-message.puml` |
| `/convert <сумма> <из> <в>`, результат, курс и дата | `docs/specs/01-currency-exchange.md` FR-3, `docs/use-cases/user/uc-convert-currency.puml` |
| `/weather <город>`, WeatherAPI.com, `lang=ru` | `docs/specs/02-weather.md` FR-2 и раздел интеграции, `docs/use-cases/user/uc-show-weather.puml` |
| Ответ по умолчанию со списком `/convert` и `/weather` | `docs/specs/02-weather.md` FR-4, `docs/use-cases/user/uc-default-reply.puml` |
| Игнорирование `edited_message` и прочих апдейтов без нового сообщения | `docs/specs/01-currency-exchange.md` FR-1.4 |
| Ответ по умолчанию на сообщение без текста | `docs/specs/01-currency-exchange.md` AC-4 |
| Секреты вне репозитория, в репозитории только заглушки | `docs/specs/01-currency-exchange.md` NFR-2, `docs/specs/02-weather.md` NFR-2 |

Имена файлов компонентов в `03-component.puml` — целевая раскладка по слоям
(`presentation/`, `application/`, `adapters/`) по тем же правилам, что
и в текущем коде. Часть из них ещё не существует в `src/`; диаграмма
показывает, как целевое поведение ложится на трёхслойную архитектуру.

### Имена use case: код и документы

Имена файлов в `docs/use-cases/user/` повторяют имя use case из
application-слоя, а `@startuml` — то же имя в CamelCase:

| Use case (application) | Документ |
| --- | --- |
| `start-message-use-case.mjs` | [`uc-start-message.puml`](../use-cases/user/uc-start-message.puml) |
| `convert-currency-use-case.mjs` | [`uc-convert-currency.puml`](../use-cases/user/uc-convert-currency.puml) |
| `show-weather-use-case.mjs` | [`uc-show-weather.puml`](../use-cases/user/uc-show-weather.puml) |
| `default-reply-use-case.mjs` | [`uc-default-reply.puml`](../use-cases/user/uc-default-reply.puml) |
