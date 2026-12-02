# C4-диаграммы Telegram Echo Bot

Четыре диаграммы в формате [PlantUML](https://plantuml.com/) с использованием
библиотеки [C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML).
Построены по коду `src/` и фактическому способу запуска проекта (вебхук, а не polling).

| Файл | Уровень C4 | Что показывает |
| --- | --- | --- |
| [`01-context.puml`](01-context.puml) | L1 — контекст | Пользователь, сам бот и Telegram Bot API; границы системы |
| [`02-container.puml`](02-container.puml) | L2 — контейнеры | Единственный контейнер — Hono-приложение на Node.js, плюс Telegram API и HTTPS-туннель |
| [`03-component.puml`](03-component.puml) | L3 — компоненты | `index.mjs` → `http-app.mjs` → `telegram-webhook-router.mjs` → `telegram-messages-router.mjs` → use cases → adapters, конфигурация `token.mjs`; слои выделены рамками и цветом: Presentation (синий), Application (зелёный), Adapters (коричневый), composition root и конфигурация (серый) |
| [`04-deployment.puml`](04-deployment.puml) | Deployment | Узлы: устройство пользователя, облако Telegram, туннель, машина с процессом Node.js на порту 3002 |

PNG в репозитории не лежат: диаграммы рендерятся из `.puml` любым из способов ниже.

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

Для SVG заменить `-tpng` на `-tsvg`. Флаг `-charset UTF-8` обязателен на Windows,
иначе кириллица может отобразиться некорректно.

> В файлах используется `!include <C4/C4_...>`. Это встроенная в PlantUML
> стандартная библиотека C4, поэтому интернет для рендера не нужен. Нужна
> достаточно свежая версия PlantUML (2020+).

## Что важно знать по коду

- **Один процесс.** `src/index.mjs` вызывает `serve({ fetch: httpApp.fetch, port })`
  из `@hono/node-server`; порт берётся из `PORT`, по умолчанию `3002`.
- **Слои внутри одного контейнера.** `http-app.mjs` монтирует
  `telegramWebhookRouter` по пути `/telegram`; маршрут передаёт `chatId`/`text`
  в `telegramMessagesRouter`, который выбирает use case. `/start` и `/help`
  отвечают сразу, `/joke`, `/weather` и `/convert` ходят во внешний API,
  `echoMessageUseCase` отвечает через 5 секунд. Отдельных контейнеров у слоёв нет.
- **Вебхук, а не polling.** При старте `index.mjs` вызывает
  `telegramApiClient.setWebhook(webhookUrl)`, поэтому `getUpdates()` в текущем
  сценарии не используется.
- **URL вебхука — плейсхолдер.** В `src/index.mjs` записано
  `"«АДРЕС_ТУННЕЛЯ»" + "/telegram/webhook"`; до замены на реальный HTTPS-адрес
  регистрация вебхука не сработает. Адаптер отправляет URL как есть, путь
  `/telegram/webhook` добавляет вызывающая сторона.
- **Секреты.** `BOT_TOKEN` и `TELEGRAM_WEBHOOK_SECRET` лежат в `token.mjs`
  в корне репозитория (`../../token.mjs` из `src/`), а не внутри `src/`.
  Адаптер читает оба, роутер — `TELEGRAM_WEBHOOK_SECRET`.
- **Проверка запроса.** Маршрут `POST /telegram/webhook` сверяет заголовок
  `X-Telegram-Bot-Api-Secret-Token` с секретом и при несовпадении отвечает
  `401 { "message": "Unauthorized" }`.
- **Команды.** `/start` — приветствие; `/joke [категория]` — шутка (категория
  сверяется без учёта регистра, неизвестная не ходит в API); `/weather [город]` —
  текущая погода; `/convert [сумма] <валюта>` — пересчёт в USD, например
  `/convert 100 RUB` (сумма по умолчанию 1); `/help` — список команд. Остальной
  текст, включая неизвестные команды, уходит в эхо. Суффикс `@bot_name`
  отбрасывается.
- **Конвертация всегда в USD.** `/convert` принимает сумму и одну валюту,
  use case вызывает `getRate(currency, "USD")`. Неизвестная валюта (`422` от
  Frankfurter) — пользовательский ответ, а не `500`.
- **Нет БД и очередей.** Состояние живёт только в памяти процесса.
- **`http-app.mjs` — действующее приложение**, а не мёртвый код: его импортирует
  `index.mjs`. Прежние `presentation/app.mjs` и `createApp`/`startApp` удалены.
- **Логирование — через `console`** в `index.mjs` и в адаптере (`setWebhook`);
  параметра `logger` в коде сейчас нет.
- **Апдейт без сообщения не ломает маршрут.** Берётся
  `update.message ?? edited_message`: правка обрабатывается как новое сообщение.
  Апдейты без `chat.id` (`channel_post`, `poll` и т.п.) подтверждаются `200 {}`
  и пропускаются. Битый JSON по-прежнему даёт `500`: `c.req.json()` не обёрнут
  в `try/catch`.
- **Корневой `README.md` устарел**: в нём указан порт `3000`, тогда как
  приложение по умолчанию слушает `3002`.

## Соответствие коду

| Элемент диаграмм | Файл |
| --- | --- |
| `index.mjs` | `src/index.mjs` |
| `presentation/http-app.mjs` | `src/presentation/http-app.mjs` |
| `presentation/telegram-webhook-router.mjs` | `src/presentation/telegram-webhook-router.mjs` |
| `presentation/telegram-messages-router.mjs` | `src/presentation/telegram-messages-router.mjs` |
| `application/echo-message-use-case.mjs` | `src/application/echo-message-use-case.mjs` |
| `application/start-message-use-case.mjs` | `src/application/start-message-use-case.mjs` |
| `application/show-joke-use-case.mjs` | `src/application/show-joke-use-case.mjs` |
| `application/show-weather-use-case.mjs` | `src/application/show-weather-use-case.mjs` |
| `application/convert-currency-use-case.mjs` | `src/application/convert-currency-use-case.mjs` |
| `application/show-commands-use-case.mjs` | `src/application/show-commands-use-case.mjs` |
| `adapters/telegram-api-client.mjs` | `src/adapters/telegram-api-client.mjs` |
| `adapters/joke-api-client.mjs` | `src/adapters/joke-api-client.mjs` |
| `adapters/weather-api-client.mjs` | `src/adapters/weather-api-client.mjs` |
| `adapters/frankfurter-api-client.mjs` | `src/adapters/frankfurter-api-client.mjs` |
| `token.mjs` | `token.mjs` (корень репозитория) |
