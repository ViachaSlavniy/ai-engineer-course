# Архитектура Telegram-бота: конвертер валют и погода (вебхук)

Памятка для развития проекта: как устроен бот после реализации
`docs/specs/01-currency-exchange.md`, `docs/specs/02-weather.md`
и сценариев `docs/use-cases/user/`.

Бот принимает апдейты **по вебхуку** (не polling): Hono-приложение слушает
порт, Telegram присылает `POST /telegram/webhook`. Бот:

- по `/start` приветствует пользователя по имени из профиля и показывает
  примеры `/convert` и `/weather`;
- по `/convert <сумма> <из валюты> <в валюту>` пересчитывает сумму по курсу
  Frankfurter;
- по `/weather <город>` показывает текущую погоду через WeatherAPI.com
  с описанием на русском (`lang=ru`);
- на любое другое сообщение, включая неизвестную команду и сообщение без
  текста, отвечает «Рад буду помочь, выбери команду:» и списком `/convert`
  и `/weather`.

Состояний, БД и очередей нет. Эха, задержки, `/joke` и `/help` больше нет.

## Состав проекта

| Файл / папка | Роль |
| --- | --- |
| `src/index.mjs` | composition root: читает `PORT` и `PUBLIC_URL`, поднимает сервер, регистрирует вебхук |
| `src/presentation/http-app.mjs` | Hono-приложение: маршрут `GET /health`, монтирует роутер по `/telegram`, задаёт `notFound` |
| `src/presentation/telegram-webhook-router.mjs` | маршрут `POST /telegram/webhook`: проверка секрета, выбор `message`, `chatId`, `text`, `userName`, вызов диспетчера |
| `src/presentation/telegram-messages-router.mjs` | разбор команды и аргументов `/convert`, `/weather`, выбор use case: `/start`, `/convert`, `/weather`, иначе ответ по умолчанию |
| `src/presentation/convert-currency-presenter.mjs` | Presentation: тексты ответов `/convert` |
| `src/presentation/show-weather-presenter.mjs` | Presentation: тексты ответов `/weather` |
| `src/presentation/start-message-presenter.mjs` | Presentation: тексты ответа `/start` |
| `src/presentation/default-reply-presenter.mjs` | Presentation: текст ответа по умолчанию |
| `src/application/start-message-use-case.mjs` | Application: приветствие на `/start`, текст из презентера |
| `src/application/convert-currency-use-case.mjs` | Application: валидация полей и пересчёт суммы между валютами |
| `src/application/show-weather-use-case.mjs` | Application: текущая погода на `/weather` по готовому `city`, текст из презентера |
| `src/application/default-reply-use-case.mjs` | Application: ответ на всё остальное, текст из презентера |
| `src/adapters/telegram-api-client.mjs` | Adapter: HTTP к Telegram API, `sendMessage`, `setWebhook`, DTO наружу |
| `src/adapters/frankfurter-api-client.mjs` | Adapter: HTTP к Frankfurter, курс одной пары, `null` для неизвестной валюты |
| `src/adapters/weather-api-client.mjs` | Adapter: HTTP к WeatherAPI.com, `lang=ru`, `null` для неизвестного города |
| `src/config.mjs` | читает `BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `WEATHER_API_KEY`, `PUBLIC_URL` из окружения, экспортирует объект `config` и падает при отсутствии значений |
| `.env.example` | шаблон переменных окружения с пустыми значениями |
| `docs/specs/*.md` | ТЗ: команды, ошибки, формат ответов |
| `docs/use-cases/user/*.puml` | пользовательские сценарии |
| `docs/c4/*.puml` | C4-диаграммы целевой системы (источник истины по архитектуре) |
| `package.json` | скрипты `dev` (`node --watch src/index.mjs`) и `start`, зависимости Hono |

Имена папок и файлов — kebab-case. Точка сборки — `src/index.mjs`: здесь
и только здесь создаётся приложение, поднимается HTTP-сервер и регистрируется
вебхук.

## Слои и объекты

| Слой | Файл | Экспорт | Ответственность |
| --- | --- | --- | --- |
| Composition root | `src/index.mjs` | — | `PORT`, `PUBLIC_URL`, `serve()`, регистрация вебхука, логирование в `console` |
| Presentation | `src/presentation/http-app.mjs` | `httpApp` | Hono-экземпляр, маршрут `/health`, монтирование роутера, `notFound` |
| Presentation | `src/presentation/telegram-webhook-router.mjs` | `telegramWebhookRouter` | маршрут вебхука, проверка секрета, выбор `message`, вызов диспетчера |
| Presentation | `src/presentation/telegram-messages-router.mjs` | `telegramMessagesRouter` | разбор команды и аргументов `/convert`, `/weather`, выбор use case |
| Presentation | `src/presentation/convert-currency-presenter.mjs` | `convertCurrencyPresenter` | генерация текстов `/convert` |
| Presentation | `src/presentation/show-weather-presenter.mjs` | `showWeatherPresenter` | генерация текстов `/weather` |
| Presentation | `src/presentation/start-message-presenter.mjs` | `startMessagePresenter` | генерация текста `/start` |
| Presentation | `src/presentation/default-reply-presenter.mjs` | `defaultReplyPresenter` | генерация текста ответа по умолчанию |
| Application | `src/application/start-message-use-case.mjs` | `startMessageUseCase` | приветствие на `/start`, текст из презентера + отправка сразу |
| Application | `src/application/convert-currency-use-case.mjs` | `convertCurrencyUseCase` | валидация `amount`, `from`, `to`, `frankfurterApiClient.getRate()`, текст из презентера + отправка сразу |
| Application | `src/application/show-weather-use-case.mjs` | `showWeatherUseCase` | погода по готовому `city`, `weatherApiClient.getCurrentWeather()`, текст из презентера + отправка сразу |
| Application | `src/application/default-reply-use-case.mjs` | `defaultReplyUseCase` | ответ на всё остальное, текст из презентера + отправка сразу |
| Adapter | `src/adapters/telegram-api-client.mjs` | `telegramApiClient` | HTTP к Telegram API, DTO, `sendMessage`, `setWebhook` |
| Adapter | `src/adapters/frankfurter-api-client.mjs` | `frankfurterApiClient` | HTTP к Frankfurter, DTO `{ base, quote, rate, date }`, `null` для 422 |
| Adapter | `src/adapters/weather-api-client.mjs` | `weatherApiClient` | HTTP к WeatherAPI.com, DTO погоды, `null` для 400 + 1006 |

## Правила зависимостей

Разрешённое направление: **Presentation → Application → Adapter**.

- `src/index.mjs` импортирует `serve` из `@hono/node-server`, `httpApp`
  и `telegramApiClient`; больше ничего;
- `presentation/http-app.mjs` импортирует `telegramWebhookRouter`;
- `presentation/telegram-webhook-router.mjs` импортирует
  `telegramMessagesRouter` и `config` из `src/config.mjs`;
- `presentation/telegram-messages-router.mjs` импортирует
  `startMessageUseCase`, `convertCurrencyUseCase`, `showWeatherUseCase`
  и `defaultReplyUseCase`;
- `startMessageUseCase` импортирует `telegramApiClient`
  и `startMessagePresenter`;
- `defaultReplyUseCase` импортирует `telegramApiClient`
  и `defaultReplyPresenter`;
- `convertCurrencyUseCase` импортирует `frankfurterApiClient`,
  `telegramApiClient` и `convertCurrencyPresenter`;
- `showWeatherUseCase` импортирует `weatherApiClient`, `telegramApiClient`
  и `showWeatherPresenter`;
- `telegramApiClient` и `weatherApiClient` читают `config` из
  `src/config.mjs`, `frankfurterApiClient` не импортирует ничего;
- Application не знает про Presentation, кроме своих презентеров: все
  use cases импортируют соответствующий presenter (см. ниже); Adapter
  не знает ни про Application, ни про Presentation;
- создание и связывание объектов — только в `src/index.mjs`.

Текущее отклонение: Presentation импортирует `config` из `src/config.mjs`
напрямую. Секрет должен приходить в роутер параметром из `index.mjs`,
чтобы Presentation не зависел от файла конфигурации. Пока это осознанное
исключение.

Текущее отклонение — **временное решение**: все use cases импортируют
свои презентеры из Presentation. Так отправка остаётся в use case,
а тексты живут в презентерах. Направление Application → Presentation
нарушено осознанно и рассматривается как временное: как только use case
начнёт возвращать результат, вызывать презентеры будет Presentation,
а импорт Presentation из Application убирается. Новые use cases не должны
закреплять этот импорт как постоянный.

## Разбор и валидация входных данных

- **Валидация данных команды происходит только в use case, а не в
  Presentation.** Presentation не проверяет значения полей, их формат,
  количество аргументов или пустоту и не решает, валиден ли запрос;
- Presentation только разбирает транспортный вход: выделяет команду
  и аргументы, убирает лишние пробелы, нормализует представление полей
  (регистр, запятая → точка) и передаёт их в Application;
- в Application передаются поля, нужные сценарию
  (`{ chatId, amount, from, to, argsCount }`, `{ chatId, city }`),
  а не сырой текст сообщения;
- use case валидирует поля через `validateRequest`:
  `convertCurrencyUseCase` — количество аргументов, сумму и коды валют,
  `showWeatherUseCase` — что город не пустой;
- если валидация не прошла, use case сам отвечает подсказкой;
- бизнес-проверки (существование валюты, доступность внешнего API)
  выполняет Application/Adapter, а не Presentation;
- транспортные проверки (secret-token, наличие `message`/`chat.id`)
  к валидации данных команды не относятся и остаются в Presentation.

## Контракты слоёв

### Adapter — `telegramApiClient`

- `sendMessage(chatId, text) -> Promise<{ messageId }>`
  - тело запроса — `{ chat_id, text }`;
  - при не-JSON ответе или `!data.ok` бросает `Error`
    (`Telegram API: sendMessage - ...`).
- `setWebhook(webhookUrl) -> Promise<object | undefined>`
  - URL используется **как есть**: путь `/telegram/webhook` добавляет
    `src/index.mjs`;
  - если `webhookUrl` не задан — пишет в консоль и возвращает `undefined`;
  - отправляет `{ url, secret_token: config.telegramWebhookSecret }`;
  - при `!data.ok`, ошибке сети или разборе ответа пишет в консоль
    и возвращает `undefined`, ошибку не бросает;
  - при успехе пишет в консоль и возвращает разобранный JSON.
- `baseUrl` собирается из `config.botToken` внутри модуля.

Правила адаптера: наружу выходит только DTO; токен живёт только внутри
модуля; новый вызов Telegram API добавляется методом адаптера, а не
`fetch`-ем в другом слое.

### Adapter — `frankfurterApiClient`

- `baseUrl = "https://api.frankfurter.dev/v2"`; ключ не нужен, курс
  справочный и обновляется примерно раз в день.
- `getRate(base, quote) -> Promise<DTO | null>`
  - `GET /rate/<base>/<quote>`, коды кодируются `encodeURIComponent`,
    регистр нормализует use case;
  - `null` означает «такой валюты нет»: Frankfurter отвечает `422`
    с `{ status, message: "invalid currency: XXX" }`;
  - прочие `!ok` и не-JSON ответ → `Error`
    (`Frankfurter API: getRate - ...`);
  - `NaN`, `0` и отрицательный `rate` — некорректный ответ (тоже `Error`);
  - DTO: `{ base, quote, rate, date }`, где `date` — `YYYY-MM-DD`;
  - одна и та же валюта (`usd/usd`) — валидный запрос, API возвращает
    `rate: 1`.

### Adapter — `weatherApiClient`

- `baseUrl = "https://api.weatherapi.com/v1"`; нужен
  `config.weatherApiKey`, ключ не покидает адаптер и не попадает в ответы.
- `getCurrentWeather(city) -> Promise<DTO | null>`
  - `GET /current.json?key=...&q=<город>&lang=ru`; город кодируется
    `encodeURIComponent`, описание приходит на русском;
  - `null` означает «город не найден»: WeatherAPI отвечает `400`
    с `error.code = 1006`;
  - неверный ключ (`401`, коды `1002`/`2006`), прочие `!ok`, не-JSON
    ответ или отсутствие `location`/`current` → `Error`
    (`Weather API: getCurrentWeather - ...`);
  - DTO: `{ city, country, localtime, temperatureC, feelsLikeC,
    description, windKph, humidity }`;
  - поля ответа `location.*` и `current.*` не покидают адаптер.

### Application — `startMessageUseCase`

- `execute({ chatId, userName }) -> null`: сразу отправляет приветствие;
  - текст — `startMessagePresenter.buildGreetingText(userName)`;
  - `chatId` нет — возвращает `null` и ничего не отправляет;
  - ошибку отправки не гасит: `500` и повтор доставки.

### Application — `convertCurrencyUseCase`

- `execute({ chatId, amount, from, to, argsCount }) -> null`: валидирует
  поля, пересчитывает сумму и сразу отправляет;
  - `amount`, `from`, `to` — поля после нормализации роутером: сумма
    с точкой вместо запятой, коды в верхнем регистре;
  - `argsCount` — количество аргументов после команды, должно быть 3;
  - `validateRequest`: ровно три аргумента, положительная сумма,
    коды валют по маске `[A-Z]{3}`; иначе
    `convertCurrencyPresenter.buildInvalidRequestText()`;
  - существование валюты проверяет API;
  - `null` от `getRate` → `buildUnknownCurrencyText(request.to)`;
  - сбой Frankfurter (сеть, не-JSON, `5xx`) → `buildFallbackText()`;
  - успех → `buildRateText(request, rate)`;
  - тексты и форматирование чисел — в `convertCurrencyPresenter`;
    use case сам строки не собирает;
  - совпадение валют — не ошибка: API возвращает курс 1;
  - ошибку отправки в Telegram не гасит.

Presentation разбирает `/convert` (`parseConvertArgs`) и нормализует поля,
а их валидация — в use case (`validateRequest`). Отдельного
`executeInvalidRequest` больше нет: неверные значения обрабатывает
`execute`.

### Application — `showWeatherUseCase`

- `validateRequest({ city }) -> string | null`: проверяет, что город —
  непустая строка; `null` означает «не указан».
- `execute({ chatId, city }) -> null`: валидирует город, отправляет
  текущую погоду сразу;
  - `chatId` нет — возвращает `null` и ничего не отправляет;
  - пустой город → `showWeatherPresenter.buildMissingCityText()`;
  - `city` — уже разобранный и обрезанный роутером город
    (`/weather New York` → `"New York"`);
  - `null` от `getCurrentWeather` →
    `showWeatherPresenter.buildNotFoundText(city)`;
  - сбой WeatherAPI → `showWeatherPresenter.buildFallbackText()`;
  - успех → `showWeatherPresenter.buildWeatherText(weather)`;
  - тексты и форматирование чисел — в `showWeatherPresenter`;
    use case сам строки не собирает;
  - ошибку отправки в Telegram не гасит.

Разбор `/weather` — забота Presentation: роутер вызывает `parseWeatherCity`
и передаёт use case готовый `city`; проверка пустоты — в use case
(`validateRequest`).

### Application — `defaultReplyUseCase`

- `execute({ chatId }) -> null`: сразу отправляет
  `defaultReplyPresenter.buildCommandsText()`;
  - состав текста описан в контракте презентера;
  - `chatId` нет — возвращает `null` и ничего не отправляет;
  - ошибку отправки не гасит.

### Presentation — `convertCurrencyPresenter`

- Чистый презентер: получает данные, возвращает строку, не отправляет
  сообщения и не знает про Telegram API.
- `withHint(text) -> string`: добавляет подсказку формата; используется
  в нескольких сообщениях, поэтому текст подсказки живёт здесь.
- `buildInvalidRequestText() -> string`: «🤔 Не понял запрос.»
  + `withHint`.
- `buildUnknownCurrencyText(currency) -> string`:
  «❌ Не знаю такую валюту (…)» + `withHint`.
- `buildFallbackText() -> string`: «⚠️ Сервис курсов сейчас недоступен,
  попробуй позже.».
- `buildRateText(request, { rate, date }) -> string`:
  `💱 100 USD = 89.318 EUR` и
  `Курс на 2026-11-10: 1 USD = 0.89318 EUR`.
- Числа форматируются `Intl.NumberFormat("en-US")`: точка как десятичный
  разделитель, запятая в разрядах тысяч; результат — не более 4 знаков,
  курс — не более 6.
- Текст, который используется только в одном методе, остаётся внутри
  этого метода; в отдельное свойство выносится только общий текст.
- `convertCurrencyUseCase` импортирует презентер и вызывает нужный
  `build*` перед `sendMessage`; сам use case строки не собирает.

### Presentation — `showWeatherPresenter`

- Чистый презентер: получает данные, возвращает строку, не отправляет
  сообщения и не знает про Telegram API.
- `withHint(text) -> string`: добавляет подсказку формата; используется
  в сообщениях про отсутствующий и ненайденный город.
- `buildMissingCityText() -> string`: «🤔 Не указан город.» + `withHint`.
- `buildFallbackText() -> string`: «⚠️ Сервис погоды сейчас недоступен,
  попробуй позже.».
- `buildNotFoundText(city) -> string`:
  «❌ Не нашёл город «…».» + `withHint`.
- `buildWeatherText(weather) -> string`:
  `🌤 Минск, Belarus (2026-11-11 14:30)`,
  `Пасмурно, 3°C (ощущается как -0.4°C)`,
  `Ветер 14.4 км/ч, влажность 81%`.
- Числа форматируются до одного знака; отрицательные температуры без плюса,
  положительные тоже без `+`; `NaN` в поле — поле опускается.
- Текст, который используется только в одном методе, остаётся внутри
  этого метода; в отдельное свойство выносится только общий текст.
- `showWeatherUseCase` импортирует презентер и вызывает нужный `build*`
  перед `sendMessage`; сам use case строки не собирает.

### Presentation — `startMessagePresenter`

- Чистый презентер: возвращает строку, не отправляет сообщения и не знает
  про Telegram API.
- `buildGreetingText(userName) -> string`:
  - имя есть — `👋 Привет, <имя>! Я умею конвертировать валюты и показывать
    погоду.`;
  - имени нет или оно пустое — `👋 Привет! …` без обращения;
  - далее «Попробуй, например:», `/convert 100 USD EUR`, `/weather Минск`.
- Общий фрагмент приветствия используется в двух ветках, поэтому лежит
  в локальной переменной; примеры команд используются один раз и остаются
  внутри метода.

### Presentation — `defaultReplyPresenter`

- Чистый презентер: возвращает строку, не отправляет сообщения и не знает
  про Telegram API.
- `buildCommandsText() -> string`:
  - «Рад буду помочь, выбери команду:»;
  - `/convert <сумма> <из валюты> <в валюту> — конвертация, например
    /convert 100 USD EUR`;
  - `/weather <город> — погода сейчас, например /weather Минск`;
  - `/start` в списке не повторяется: приветствие уже было.
- Текст используется в одном методе, поэтому остаётся внутри него.

### Presentation — `httpApp`, роутеры вебхука и сообщений

`presentation/http-app.mjs`:

- `httpApp = new Hono()`;
- `GET /health` — `200 { status: "ok" }`; используется для проверки
  живости сервиса, Telegram и внешние API не задействует;
- `httpApp.route("/telegram", telegramWebhookRouter)`;
- `notFound` — `404 { message: "Not Found ☕️", code: "404" }`.

`presentation/telegram-webhook-router.mjs`:

- `POST /webhook` (в составе `httpApp` — `POST /telegram/webhook`):
  1. секрет из `X-Telegram-Bot-Api-Secret-Token` не совпал — `401`;
  2. `await c.req.json()` без `try/catch` (битый JSON → `500`);
  3. берётся только `update.message` — новое сообщение;
  4. `edited_message` и все прочие апдейты без нового сообщения
     подтверждаются `200 {}` и игнорируются (ТЗ FR-1.4);
  5. если у сообщения нет `chat.id` — `200 {}` без вызова диспетчера;
  6. `await telegramMessagesRouter.route({ chatId, text,
     userName: message.from?.first_name })`;
  7. ответ `200 {}`.

`presentation/telegram-messages-router.mjs`:

- `route({ chatId, text, userName }) -> Promise<null>`;
- если `text` не строка или пустой — уходит в ответ по умолчанию,
  а не игнорируется: сообщение без текста тоже получает ответ;
- команда — первое слово, нижний регистр, суффикс `@bot_name`
  отбрасывается (`/START@MyBot` → `/start`);
- лишние пробелы в начале, конце и между словами не влияют;
- аргументы: `/convert` — весь массив, `/weather` — город из `args`;
- `parseConvertArgs(args)`: приводит сумму (trim, запятая → точка),
  коды валют (верхний регистр) и количество аргументов к полям
  `{ amount, from, to, argsCount }`; не валидирует;
- `parseWeatherCity(args)`: `args.join(" ")` с `trim`; возвращает город,
  в том числе пустую строку; не валидирует;
- ветвление — `switch` по `this.commands.start` / `convert` / `weather`
  и `default`;
- `/start` → `startMessageUseCase.execute({ chatId, userName })`;
- `/convert` → `convertCurrencyUseCase.execute` с полями `chatId`,
  `amount`, `from`, `to`, `argsCount`; валидация — внутри use case;
- `/weather` → `showWeatherUseCase.execute` с полями `chatId`, `city`;
  валидация города — внутри use case;
- всё остальное, включая неизвестные команды и сообщения без текста, →
  `defaultReplyUseCase.execute({ chatId })`;
- Presentation не читает `update.*` и не делает HTTP.

## Поток обработки апдейта

```
Telegram Bot API
  -> POST /telegram/webhook
       -> проверка X-Telegram-Bot-Api-Secret-Token -> 401 при несовпадении
       -> update.message; edited_message и прочее -> 200 {}
       -> telegramMessagesRouter.route({ chatId, text, userName })
            -> /start -> startMessageUseCase.execute({ chatId, userName })
                 -> сразу -> sendMessage(chatId, приветствие)
            -> /convert <сумма> <из> <в> -> parseConvertArgs(args)
                 -> { amount, from, to, argsCount } -> convertCurrencyUseCase.execute(...)
                      -> validateRequest
                           -> поля не наши -> sendMessage(chatId, «Не понял запрос» + формат)
                           -> { amount, from, to } -> getRate(from, to)
                                -> null (неизвестная валюта) -> sendMessage(chatId, «Не знаю такую валюту» + формат)
                                -> сбой -> sendMessage(chatId, «Сервис курсов недоступен»)
                                -> DTO -> sendMessage(chatId, результат + курс + дата)
            -> /weather <город> -> parseWeatherCity(args)
                 -> city -> showWeatherUseCase.execute({ chatId, city })
                      -> validateRequest
                           -> города нет -> sendMessage(chatId, «Не указан город» + формат)
                           -> city -> getCurrentWeather(city)
                                -> null (город не найден) -> sendMessage(chatId, «Не нашёл город» + формат)
                                -> сбой -> sendMessage(chatId, «Сервис погоды недоступен»)
                                -> DTO -> sendMessage(chatId, погода)
            -> иначе -> defaultReplyUseCase.execute({ chatId })
                 -> сразу -> sendMessage(chatId, «Рад буду помочь…» + список)
       -> 200 {}
```

## Ошибки

- внешние API бросают `Error` только на настоящий сбой; «неизвестная
  валюта» и «город не найден» — это `null`, пользовательские случаи;
- правило: сбой внешнего источника — не повод для `500`; use case сам
  отправляет fallback-сообщение из презентера, а `500` остаётся только
  для сбоя отправки в Telegram (тогда Telegram повторит доставку);
- неверный формат `/convert` — не ошибка: `validateRequest` в use case
  возвращает `null`, use case отвечает подсказкой;
- отсутствующий город — не ошибка: `showWeatherUseCase.validateRequest`
  возвращает `null`, use case отвечает подсказкой;
- неизвестная валюта и неизвестный город — не ошибки: use case отвечает
  подсказкой;
- `setWebhook` ошибки не бросает: пишет в консоль и возвращает `undefined`;
- роутер не оборачивает `c.req.json()` в `try/catch`: битый JSON даёт `500`;
- несовпадение secret-token даёт `401`;
- в Application и Presentation нет `console`; диагностика — только
  в `index.mjs` и адаптерах.

## Логирование

- `src/index.mjs` логирует порт и результат `setWebhook`;
- `telegramApiClient.setWebhook` пишет в `console.log`/`console.error`;
- use case и роутеры не логируют;
- при доработке `logger` нужно принимать в `index.mjs` и передавать
  параметрами, а не добавлять `console` в слои.

## Конфигурация и запуск

- `src/config.mjs` читает `BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
  `WEATHER_API_KEY` и `PUBLIC_URL` из `process.env`, экспортирует объект
  `config` с полями `botToken`, `telegramWebhookSecret`, `weatherApiKey`,
  `publicUrl` и бросает `Error`, если хотя бы одна переменная не задана;
  значения обрезаются в проверке;
- реальные значения хранятся в `.env`/окружении; шаблон — `.env.example`;
  `.env` не коммитится;
- `frankfurterApiClient` не требует ключа: `https://api.frankfurter.dev/v2`,
  курс одной пары в пути, квот нет;
- `weatherApiClient` требует ключ: `https://api.weatherapi.com/v1`,
  `current.json?key=...&q=<город>&lang=ru`;
- порт: `PORT` из окружения, по умолчанию `3002`;
- адрес туннеля: `PUBLIC_URL` из окружения; путь `/telegram/webhook`
  добавляет `src/index.mjs`; переменная обязательна для регистрации
  вебхука;
- `npm run dev` — `node --watch src/index.mjs`, `npm start` — `node src/index.mjs`.

## Обновление C4-диаграмм

- при изменении существующей диаграммы сохранять её предыдущую версию
  рядом с суффиксом `-before` (`02-container-before.puml`), а в `@startuml`
  использовать `<имя>-before`, чтобы рендер не перезаписывал актуальную
  диаграмму;
- before-версии нужны только для сравнения «до/после» и не входят
  в актуальный набор; после подтверждения ревью их удалять или
  архивировать по просьбе пользователя;
- `docs/c4/README.md` описывает актуальный набор и отдельно перечисляет
  before-версии.

## Тестирование

- тестового раннера в репозитории нет; для новых тестов подойдёт встроенный
  `node:test` + `node:assert`;
- модули импортируются напрямую; сеть подменяется до импорта:
  `globalThis.fetch = fakeFetch`;
- маршрут удобно проверять через `app.request(...)` у `httpApp`
  с заголовком `X-Telegram-Bot-Api-Secret-Token`;
- обязательные сценарии:
  - `GET /health` → `200 { "status": "ok" }`;
  - webhook без/с неверным secret-token → `401`, сообщение не отправлено;
  - `/start` и `/START@MyBot` → приветствие с именем и примерами
    `/convert 100 USD EUR`, `/weather Минск`;
  - `/start` без имени → `👋 Привет!` без обращения;
  - `startMessagePresenter`: `buildGreetingText` с именем и без имени
    даёт ожидаемые приветствия и примеры команд;
  - `defaultReplyPresenter`: `buildCommandsText` даёт обязательную фразу
    и список `/convert` и `/weather` без `/start`;
  - `привет`, `/foo`, стикер (сообщение без `text`) → «Рад буду помочь,
    выбери команду:» и список из `/convert` и `/weather` без `/start`;
  - `/convert 100 usd eur` → `💱 100 USD = … EUR` и курс с датой;
  - `/convert@Bot 12,5 EUR RUB` → запятая и суффикс работают;
  - `/convert`, `/convert abc USD EUR`, `/convert 100 USD`,
    `/convert 1 2 3` → «Не понял запрос» + формат;
  - `/convert 100 USD XXX` → «Не знаю такую валюту» + формат;
  - сбой Frankfurter → «Сервис курсов сейчас недоступен…»;
  - `convertCurrencyPresenter`: `buildInvalidRequestText`,
    `buildUnknownCurrencyText`, `buildFallbackText`, `buildRateText`
    дают ожидаемые тексты и не ходят в сеть;
  - `/weather Минск`, `/Weather@Bot New York` → погода с городом, страной,
    местным временем, описанием, температурой, ветром и влажностью;
  - `/weather` → «Не указан город» + формат;
  - `/weather Nowhereville` (`400` + `1006`) → «Не нашёл город» + формат;
  - сбой WeatherAPI (`401`/`2006`, сеть, не-JSON) → «Сервис погоды сейчас
    недоступен…»;
  - `showWeatherPresenter`: `buildMissingCityText`, `buildFallbackText`,
    `buildNotFoundText`, `buildWeatherText` дают ожидаемые тексты
    и не ходят в сеть;
  - `edited_message` и `channel_post` → `200 {}`, `sendMessage` не вызван;
  - битый JSON → `500` (текущее поведение);
  - `getRate` 422 → `null`, прочие `!ok`/не-JSON/`rate <= 0` → `Error`;
  - `getCurrentWeather` 400 + `1006` → `null`, `401`/`2006` и прочие
    ошибки → `Error`;
  - `sendMessage`: тело `{ chat_id, text }`, возвращённый `messageId`.

## Соглашения кода

- ESM, `.mjs`, Node 22+ (`fetch`, `Response.json`), без сборки;
- Hono 4 + `@hono/node-server` 2;
- все папки и файлы — kebab-case;
- объекты экспортируются как `const` с camelCase-именем и названием слоя
  (`telegramApiClient`, `convertCurrencyUseCase`, `httpApp`,
  `telegramWebhookRouter`);
- **один объект на файл**: файл экспортирует ровно один объект, а всё
  остальное живёт внутри него — общий текст выносится в helper-метод
  (например, `withHint`) или свойство, одноразовый текст остаётся внутри
  своего метода; вспомогательные функции методами
  (`parseConvertArgs`, `validateRequest`, `buildWeatherText`), команды —
  вложенным объектом `telegramMessagesRouter.commands`;
- Hono-объекты настраиваются цепочкой в том же выражении:
  `new Hono().route(...).notFound(...)`, `new Hono().post(...)`;
- исключение — `src/index.mjs`: это скрипт-точка входа, он ничего
  не экспортирует;
- отступ 4 пробела, комментарии на русском, LF, UTF-8 без BOM;
- секреты импортируются только адаптерами и (пока) вебхук-роутером.

## История решений (чтобы не откатывать назад)

- polling заменён на вебхук; `getUpdates` удалён из адаптера как мёртвый код;
- команды сведены к `/start`, `/convert`, `/weather`; эхо, `/joke`
  и `/help` удалены вместе с адаптером jokeapi.dev;
- `/convert` принимает `<сумма> <из> <в>` и конвертирует в любую валюту,
  а не только в USD; старый формат `[сумма] <валюта> → USD` отменён;
- суммы и курсы форматируются в `en-US`: точка в дроби, запятые в тысячах,
  дата курса — `YYYY-MM-DD`, как в ТЗ;
- погода переведена с wttr.in на WeatherAPI.com: `lang=ru`, ключ
  `WEATHER_API_KEY`, `null` для `400` + `1006`;
- ответ по умолчанию заменил эхо: обязательная фраза и список `/convert`
  и `/weather` без `/start`;
- `edited_message` больше не обрабатывается как новое сообщение: правки
  игнорируются, `200 {}`;
- сообщение без текста больше не теряется: оно уходит в ответ по умолчанию;
- приветствие обращается по имени из `message.from.first_name`, без имени
  работает без обращения;
- секреты вынесены в переменные окружения; `src/config.mjs` экспортирует
  объект `config`, проверяет наличие `BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
  `WEATHER_API_KEY`, `PUBLIC_URL` и падает при отсутствии, шаблон —
  `.env.example`;
- адрес вебхука берётся из `PUBLIC_URL`, путь `/telegram/webhook`
  добавляет `index.mjs`;
- разбор аргументов `/convert` остаётся в `telegramMessagesRouter`,
  а валидация перенесена в `convertCurrencyUseCase.validateRequest`:
  use case получает `amount`, `from`, `to`, `argsCount` и сам отвечает
  на неверный формат;
- тексты `/convert` вынесены в `convertCurrencyPresenter` (Presentation):
  use case остаётся отправителем, импортирует презентер и вызывает
  `buildInvalidRequestText`, `buildUnknownCurrencyText`,
  `buildFallbackText` или `buildRateText`;
- разбор города `/weather` остаётся в `telegramMessagesRouter`, а проверка
  пустого города перенесена в `showWeatherUseCase.validateRequest`;
- тексты `/weather` вынесены в `showWeatherPresenter` (Presentation):
  use case остаётся отправителем, импортирует презентер и вызывает
  `buildMissingCityText`, `buildFallbackText`, `buildNotFoundText`
  или `buildWeatherText`;
- тексты `/start` и ответа по умолчанию вынесены в `startMessagePresenter`
  и `defaultReplyPresenter`: use cases остаются отправителями и вызывают
  `buildGreetingText` и `buildCommandsText`;
- зафиксировано правило: Presentation только разбирает и нормализует вход,
  а валидация данных команды выполняется в use case через
  `validateRequest`;
- импорт презентеров из Application помечен как **временное решение**:
  use case остаётся отправителем, пока не начнёт возвращать результат,
  после чего презентеры будет вызывать Presentation; новые use cases
  не должны закреплять этот импорт как постоянный.
