# Архитектура Telegram echo bot на Hono (вебхук)

Памятка для развития проекта: как устроен бот сейчас и каких правил
придерживаться, чтобы слои не начали «протекать» друг в друга.

Проект принимает апдейты **по вебхуку** (не polling): Hono-приложение слушает
порт, Telegram присылает `POST /telegram/webhook`, приложение отвечает эхом
с задержкой 5 секунд, приветствием на `/start`, шуткой с jokeapi.dev
на `/joke`, погодой с wttr.in на `/weather`, пересчётом суммы в USD через
frankfurter.dev на `/convert` или списком команд на `/help`.
Состояния, БД и очередей нет.

## Состав проекта

| Файл / папка | Роль |
| --- | --- |
| `src/index.mjs` | composition root: читает `PORT`, поднимает сервер, задаёт `webhookUrl`, регистрирует вебхук |
| `src/presentation/http-app.mjs` | Hono-приложение: монтирует роутер по `/telegram`, задаёт `notFound` |
| `src/presentation/telegram-webhook-router.mjs` | маршрут `POST /telegram/webhook`: проверка секрета, разбор `message`/`edited_message`, передача в диспетчер |
| `src/presentation/telegram-messages-router.mjs` | выбор use case по команде: `/start` → приветствие, `/joke [категория]` → шутка, `/weather [город]` → погода, `/convert [сумма] <валюта>` → пересчёт в USD, `/help` → список команд, остальной текст → эхо |
| `src/application/echo-message-use-case.mjs` | Application: сценарий «ответить тем же текстом» с задержкой |
| `src/application/start-message-use-case.mjs` | Application: сценарий команды `/start` — приветствие без задержки |
| `src/application/show-joke-use-case.mjs` | Application: сценарий команды `/joke` — шутка в категории или `Any`, без задержки |
| `src/application/show-weather-use-case.mjs` | Application: сценарий команды `/weather` — текущая погода по городу, без задержки |
| `src/application/convert-currency-use-case.mjs` | Application: сценарий команды `/convert` — пересчёт суммы в USD, без задержки |
| `src/application/show-commands-use-case.mjs` | Application: сценарий команды `/help` — статический список команд без задержки |
| `src/adapters/telegram-api-client.mjs` | Adapter: HTTP к Telegram API, маппинг ответов в DTO, регистрация вебхука |
| `src/adapters/joke-api-client.mjs` | Adapter: HTTP к jokeapi.dev, список категорий, маппинг single/twopart в `{ text }` |
| `src/adapters/weather-api-client.mjs` | Adapter: HTTP к wttr.in, маппинг `current_condition` в DTO погоды |
| `src/adapters/frankfurter-api-client.mjs` | Adapter: HTTP к frankfurter.dev, маппинг курса в DTO, `null` для неизвестной валюты |
| `token.mjs` | конфигурация в корне репозитория: `BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` |
| `docs/c4/*.puml` | C4-диаграммы (контекст, контейнеры, компоненты, развёртывание) |
| `package.json` | скрипты `dev` (`node --watch src/index.mjs`) и `start`, зависимости Hono |

Имена папок — kebab-case (`adapters`, `application`, `presentation`); по тому же
правилу называем все новые папки и файлы.

Точка сборки — `src/index.mjs`. Здесь и только здесь создаётся приложение,
поднимается HTTP-сервер и регистрируется вебхук.

## Слои и объекты

| Слой | Файл | Экспорт | Ответственность |
| --- | --- | --- | --- |
| Composition root | `src/index.mjs` | — | `PORT`, `webhookUrl`, `serve()`, регистрация вебхука, логирование в `console` |
| Presentation | `src/presentation/http-app.mjs` | `httpApp` | Hono-экземпляр, монтирование роутера, `notFound` |
| Presentation | `src/presentation/telegram-webhook-router.mjs` | `telegramWebhookRouter` | маршрут вебхука, проверка секрета, выбор `message`/`edited_message`, вызов диспетчера |
| Presentation | `src/presentation/telegram-messages-router.mjs` | `telegramMessagesRouter` | разбор команды и выбор use case |
| Application | `src/application/echo-message-use-case.mjs` | `echoMessageUseCase` | решение «кому и что ответить», отложенная отправка через `replyDelayMs` |
| Application | `src/application/start-message-use-case.mjs` | `startMessageUseCase` | приветствие на `/start`, отправка сразу |
| Application | `src/application/show-joke-use-case.mjs` | `showJokeUseCase` | шутка на `/joke`: категория из аргумента или `Any`, `jokeApiClient.getRandomJoke()` + отправка сразу |
| Application | `src/application/show-weather-use-case.mjs` | `showWeatherUseCase` | погода на `/weather [город]`: подсказка без города, `weatherApiClient.getCurrentWeather()` + отправка сразу |
| Application | `src/application/convert-currency-use-case.mjs` | `convertCurrencyUseCase` | пересчёт в USD на `/convert [сумма] <валюта>`: разбор аргументов, `frankfurterApiClient.getRate(from, USD)` + отправка сразу |
| Application | `src/application/show-commands-use-case.mjs` | `showCommandsUseCase` | статический список команд на `/help`, отправка сразу |
| Adapter | `src/adapters/telegram-api-client.mjs` | `telegramApiClient` | HTTP к Telegram API, маппинг ответов в DTO, `setWebhook` |
| Adapter | `src/adapters/joke-api-client.mjs` | `jokeApiClient` | HTTP к jokeapi.dev, маппинг ответа в `{ text }`, без токена |
| Adapter | `src/adapters/weather-api-client.mjs` | `weatherApiClient` | HTTP к wttr.in, маппинг погоды в DTO, `null` для неизвестного города |
| Adapter | `src/adapters/frankfurter-api-client.mjs` | `frankfurterApiClient` | HTTP к frankfurter.dev, DTO `{ base, quote, rate, date }`, `null` для неизвестной валюты |

## Правила зависимостей

Разрешённое направление: **Presentation → Application → Adapter**.

- `src/index.mjs` импортирует `serve` из `@hono/node-server`, `httpApp`
  и `telegramApiClient`; больше ничего;
- `presentation/http-app.mjs` импортирует `telegramWebhookRouter`;
- `presentation/telegram-webhook-router.mjs` импортирует `telegramMessagesRouter`
  и `TELEGRAM_WEBHOOK_SECRET` из `token.mjs`;
- `presentation/telegram-messages-router.mjs` импортирует `startMessageUseCase`,
  `showJokeUseCase`, `showWeatherUseCase`, `convertCurrencyUseCase`,
  `showCommandsUseCase` и `echoMessageUseCase`;
- `startMessageUseCase`, `showCommandsUseCase` и `echoMessageUseCase`
  импортируют только `telegramApiClient`; `showJokeUseCase` импортирует
  `jokeApiClient` и `telegramApiClient`; `showWeatherUseCase` —
  `weatherApiClient` и `telegramApiClient`; `convertCurrencyUseCase` —
  `frankfurterApiClient` и `telegramApiClient`;
- `telegramApiClient` не импортирует ничего из слоёв (только `BOT_TOKEN`
  и `TELEGRAM_WEBHOOK_SECRET` из `../../token.mjs`);
- `jokeApiClient`, `weatherApiClient` и `frankfurterApiClient` не импортируют
  ничего: ни слоёв, ни `token.mjs` — внешние API не требуют ключа;
- Application не знает про Presentation, Adapter не знает ни про Application,
  ни про Presentation;
- создание и связывание объектов — только в `src/index.mjs`.

Текущее отклонение: Presentation импортирует `token.mjs` напрямую. По-хорошему
секрет должен приходить в роутер параметром из `index.mjs`, чтобы Presentation
не зависел от файла конфигурации.

Это осознанно трёхслойная архитектура, а не чистая: портов/интерфейсов и DI нет,
границы держатся на нескольких объектах и дисциплине импортов. Если проект
вырастет, инверсию зависимостей можно вводить постепенно (передавать секрет,
адаптер и `logger` параметрами), не ломая текущие контракты.

## Контракты слоёв

### Adapter — `telegramApiClient`

- `getUpdates(offset) -> Promise<Array<{ updateId, chatId, text }>>`
  - оставлен для polling-режима, в текущем вебхук-сценарии **не вызывается**;
  - `text === null` у не-текстовых апдейтов (стикер, фото и т.п.);
- `sendMessage(chatId, text) -> Promise<{ messageId }>`
  - тело запроса — `{ chat_id, text }`;
- `setWebhook(webhookUrl) -> Promise<object | undefined>`
  - URL используется **как есть**: путь `/telegram/webhook` должен быть уже
    включён вызывающей стороной (`src/index.mjs`);
  - если `webhookUrl` не задан — пишет в консоль и возвращает `undefined`;
  - отправляет `{ url, secret_token: TELEGRAM_WEBHOOK_SECRET }`;
  - пишет в консоль «webhook registered» до проверки ответа;
  - возвращает разобранный JSON ответа Telegram, не проверяя `ok`;
  - при ошибке сети или разборе ответа пишет в консоль и возвращает `undefined`.
- `baseUrl` собирается из `BOT_TOKEN` внутри модуля.

Правила адаптера:

- наружу выходит только DTO; `update.message.*`, `ok`, `result` не покидают
  адаптер (исключение — `setWebhook`, который отдаёт сырой ответ как есть);
- токен живёт только внутри модуля (`baseUrl`), в интерфейсе не фигурирует —
  поэтому методы вида `describe()` для логов не нужны;
- новый вызов Telegram API добавляется методом адаптера, а не `fetch`-ем
  в другом слое;
- `getUpdates`/`sendMessage` бросают `Error` с методом и описанием
  (`Telegram API: sendMessage - ...`) при не-JSON ответе или `!data.ok`.

### Adapter — `jokeApiClient`

- `baseUrl = "https://v2.jokeapi.dev/joke"` — хост в модуле, ключ не нужен;
- `categories = ["Programming", "Miscellaneous", "Dark", "Pun", "Spooky", "Christmas"]`
  — канонический список категорий jokeapi.dev, это контракт внешнего API,
  поэтому он живёт в адаптере, а не в Presentation;
- `getRandomJoke(category = "Any") -> Promise<{ text }>`
  - URL собирается из категории: `/joke/<category>?safe-mode`,
    `encodeURIComponent` страхует путь; `safe-mode` отсекает шутки для взрослых;
  - категорию присылают уже канонической: сопоставление с `categories`
    и обработка неизвестной категории — в `showJokeUseCase`;
  - запрос `GET` без тела и без заголовков: jokeapi.dev отвечает JSON по
    умолчанию, язык — английский (параметр `language` не передаём);
  - `type: "single"` → `text = joke`;
  - `type: "twopart"` → `text = setup + "\n\n" + delivery` (два абзаца);
  - наружу уходит только `{ text }`: `type`, `setup`, `delivery`, `flags`, `id`
    не покидают адаптер;
  - при не-JSON ответе или `data.error === true` бросает `Error`
    (`Joke API: getRandomJoke - ...`).

Правила адаптера распространяются и на `jokeApiClient`: только DTO наружу,
`fetch` — только внутри адаптера, новый вызов внешнего API — новый метод.

### Adapter — `weatherApiClient`

- `baseUrl = "https://wttr.in"` — ключ не нужен, город идёт прямо в путь;
  `notFoundMarker = "location not found"` — маркер ответа «город не найден»;
- `getCurrentWeather(city) -> Promise<DTO | null>`
  - `GET /<city>?format=j1`, город кодируется `encodeURIComponent`;
    заголовок `User-Agent: telegram-echo-bot` — wttr.in просит представляться
    и не любит анонимные частые запросы;
  - `null` означает «город не найден»: wttr.in отвечает на это `500`
    с текстом `location not found`, а не `404`, поэтому отличаем по телу;
  - прочие `!response.ok`, не-JSON ответ или отсутствие `current_condition`
    → `Error` (`Weather API: getCurrentWeather - ...`);
  - наружу уходит DTO `{ city, country, temperatureC, feelsLikeC, description,
    humidity, windKmph, windDirection }`; `current_condition.*`,
    `nearest_area.*`, `weather[]` не покидают адаптер;
  - `areaName`, `country`, `weatherDesc` в ответе — массивы `[{ value }]`,
    адаптер разворачивает первое значение и обрезает пробелы;
  - `Content-Type: text/plain` при JSON-теле — особенность wttr.in,
    `response.json()` её игнорирует.

Правила адаптера распространяются и на `weatherApiClient`: только DTO наружу,
`fetch` — только внутри адаптера.

### Adapter — `frankfurterApiClient`

- `baseUrl = "https://api.frankfurter.dev/v2"` — справочные курсы центральных
  банков, без ключа и без квот; курс обновляется примерно раз в день;
- `getRate(base, quote) -> Promise<DTO | null>`
  - `GET /rate/<base>/<quote>`, коды кодируются `encodeURIComponent`,
    регистр нормализует use case;
  - `null` означает «такой валюты нет»: Frankfurter отвечает `422`
    с `{ status, message: "invalid currency: XXX" }`;
  - прочие `!ok` и не-JSON ответ → `Error`
    (`Frankfurter API: getRate - ...`);
  - `NaN`, `0` и отрицательный `rate` трактуются как некорректный ответ
    (тоже `Error`);
  - DTO: `{ base, quote, rate, date }`, где `date` — `YYYY-MM-DD`;
    `status`, `message` наружу не выходят;
  - одна и та же валюта (`usd/usd`) — валидный запрос, API возвращает `rate: 1`.

Правила адаптера распространяются и на `frankfurterApiClient`: только DTO наружу,
`fetch` — только внутри адаптера.

### Application — `echoMessageUseCase`

- `execute({ chatId, text }) -> null`: отправка планируется таймером
  `replyDelayMs` (5000 мс)
  - полный `update` НЕ передаётся: use case получает только то, что ему нужно;
  - если `text` пустой/отсутствует — возвращает `null` и ничего не отправляет;
  - сам вызывает `telegramApiClient.sendMessage(...)`: сценарий «решить
    и отправить» принадлежит прикладному слою, презентация его не дублирует;
  - текст ответа — `prefixText` («Я повторяю за тобой:») и исходный текст
    на следующей строке; `prefixText` — свойство объекта, доступно тестам;
  - ответ уходит не сразу: через `replyDelayMs` после получения, чтобы запрос
    вебхука не ждал отправки.

Правила use case:

- никакого HTTP и `console`; таймер допустим только для `replyDelayMs`;
  знание про структуру апдейта тоже запрещено;
- параметры — плоские значения (`chatId`, `text`), а не сущности транспорта;
- возвращаемое значение всегда `null`: результат сценария (отправка) придёт
  позже по таймеру;
- ошибку отложенной отправки гасит сам (`.catch(() => {})`): запрос вебхука её
  уже не ждёт.

### Application — `startMessageUseCase`

- `execute({ chatId }) -> null`: сразу отправляет приветствие через
  `telegramApiClient.sendMessage(chatId, this.greetingText)`;
  - параметр только `chatId`: use case не знает про `text` и про структуру
    апдейта;
  - если `chatId` отсутствует — возвращает `null` и ничего не отправляет;
  - текст приветствия — свойство `greetingText` самого use case (не константа
    модуля): массив строк,
    склеенный через `join("\n")`, — приветствие, объяснение эха, пустая строка
    и по строке на каждую команду
    (`/start`, `/joke [категория]`, `/weather [город]`,
    `/convert [сумма] <валюта>`, `/help`);
  - задержки нет: приветствие — ответ на команду, а не эхо;
  - ошибку отправки не гасит: она уходит в Presentation, вебхук вернёт `500`
    и Telegram повторит доставку.

### Application — `showJokeUseCase`

- `execute({ chatId, category }) -> null`: получает шутку и сразу отправляет её;
  - `category` — необязательный аргумент команды (второе слово после `/joke`):
    `"/joke Pun"` → `"Pun"`; приходит строкой как есть, проверка — здесь;
  - пустая/отсутствующая категория → `"Any"` (шутка из любой категории);
    явное `any`/`ANY` — то же самое;
  - сопоставление с `jokeApiClient.categories` без учёта регистра:
    `"pun"` → `"Pun"`, `"CHRISTMAS"` → `"Christmas"`;
  - **неизвестная категория** → сразу отправляет
    `«Шуток с категорией «<ввод>» нет. Доступные категории: …»`
    со списком из адаптера и не обращается к jokeapi.dev;
  - `chatId` нет — возвращает `null` и ничего не отправляет;
  - задержки нет: шутка — ответ на команду, а не эхо;
  - **сбой jokeapi.dev не превращается в `500`**: ошибка сети, не-JSON ответ,
    `data.error === true` или пустой текст перехватываются в `try/catch`,
    и пользователю уходит `this.fallbackText` («Не получилось достать шутку 😔 …»);
    наружу он выставлен свойством `fallbackText` для тестов, как `replyDelayMs`
    у эха;
  - ошибку отправки в Telegram по-прежнему не гасит: она уходит
    в Presentation, вебхук вернёт `500`, и Telegram повторит доставку
    (шутка может оказаться дубликатом, идемпотентности нет);
  - сбой внешнего API нигде не логируется: в слоях нет `logger` —
    известное расхождение.

### Application — `showWeatherUseCase`

- `execute({ chatId, city }) -> null`: отправляет текущую погоду без задержки;
  - `city` — весь хвост после команды (`/weather New York` → `"New York"`),
    обрезается по краям; пусто → отправляет `hintText`
    («Укажи город, например: /weather Москва»);
  - `null` от `weatherApiClient.getCurrentWeather` → `buildNotFoundText(city)`
    («Не нашёл город «…»…»), внешнего повтора нет;
  - **сбой wttr.in не превращается в `500`**: сеть, не-JSON, `5xx` без маркера
    «location not found» → `fallbackText`; `hintText` и `fallbackText` —
    свойства объекта, доступны тестам;
  - текст ответа собирает `buildWeatherText`: место (`Город (Страна)`),
    «Сейчас +21 °C, ощущается как +19 °C», описание и строка
    «Влажность 64%, ветер 12 км/ч NW»; положительные температуры со знаком `+`,
    `NaN` → `—`; пустые поля не выводятся;
  - описания wttr.in приходят на английском: словарь `descriptions`
    переводит частые условия, незнакомые остаются как есть;
  - параметр `chatId` обязателен: без него возвращает `null`;
  - ошибку отправки в Telegram не гасит: `500` и повтор доставки.

### Application — `convertCurrencyUseCase`

- `execute({ chatId, args }) -> null`: пересчитывает сумму в USD и сразу
  отправляет;
  - `args` — массив слов после команды (`["100", "RUB"]`);
    разбор — здесь, Presentation токены не интерпретирует;
  - форматы: `[сумма, валюта]` или `[валюта]` (сумма по умолчанию `1`);
    цель всегда одна — свойство `targetCurrency = "USD"`, второй валюты
    в команде нет;
  - `parseAmount`: принимает запятую (`100,5` → `100.5`), только конечные
    положительные числа, иначе `invalidRequestText`;
  - код валюты приводится к верхнему регистру и проверяется на `[A-Z]{3}`;
    существование валюты проверяет API; лишние слова, число вместо кода
    или больше двух аргументов → `invalidRequestText`;
  - пустые `args` → `hintText`; неверная форма → `invalidRequestText`;
  - `null` от `frankfurterApiClient.getRate(from, USD)` →
    `buildUnknownCurrencyText(from)` («Не знаю валюту «XYZ»…»);
  - **сбой Frankfurter не превращается в `500`**: сеть, не-JSON, `5xx` →
    `fallbackText`; `hintText`, `invalidRequestText`, `fallbackText` —
    свойства объекта, доступны тестам;
  - текст ответа собирает `buildRateText`: итог (`100 RUB = 1,05 USD`),
    курс за единицу (`1 RUB = 0,01 USD`) и строка
    «Курс на 29.11.2026, источник: frankfurter.dev»; при сумме `1` строка
    итога не дублирует строку курса и опускается;
  - числа форматируются `Intl.NumberFormat("ru-RU")`: пробелы в разрядах,
    запятая как десятичный разделитель; сумма — 2 знака, курс — от 2 до 4;
  - ошибку отправки в Telegram не гасит: `500` и повтор доставки.

### Application — `showCommandsUseCase`

- `execute({ chatId }) -> null`: сразу отправляет список команд через
  `telegramApiClient.sendMessage(chatId, this.commandsText)`;
  - параметр только `chatId`: use case не знает про `text` и про структуру
    апдейта;
  - если `chatId` отсутствует — возвращает `null` и ничего не отправляет;
  - текст списка — свойство `commandsText` самого use case (не константа
    модуля); это единственное место, где перечислены команды бота;
  - формат: заголовок «Доступные команды:», пустая строка, по строке на команду
    (`/start`, `/joke [категория]`, `/weather [город]`,
    `/convert [сумма] <валюта>`, `/help`) с описанием;
  - задержки нет: список — ответ на команду, а не эхо; это статический текст,
    внешний API не вызывается;
  - ошибку отправки не гасит: она уходит в Presentation, вебхук вернёт `500`
    и Telegram повторит доставку.

### Presentation — `httpApp`, роутеры вебхука и сообщений

`presentation/http-app.mjs`:

- `httpApp = new Hono()`;
- `httpApp.route("/telegram", telegramWebhookRouter)` — роутер получает префикс
  `/telegram`;
- `notFound` — `404 { message: "Not Found ☕️", code: "404" }`.

`presentation/telegram-webhook-router.mjs`:

- `telegramWebhookRouter = new Hono()`;
- `POST /webhook` (в составе `httpApp` — `POST /telegram/webhook`):
  1. если заголовок `X-Telegram-Bot-Api-Secret-Token` не равен
     `TELEGRAM_WEBHOOK_SECRET` — `401 { message: "Unauthorized" }`;
  2. `await c.req.json()` без `try/catch` (битый JSON → `500`);
  3. сообщение берётся как `update.message ?? update.edited_message`:
     правка предыдущего сообщения обрабатывается тем же маршрутом;
  4. если у сообщения нет `chat.id` (или его нет вовсе — `channel_post`,
     `poll` и т.п.) — `200 {}` без вызова диспетчера, чтобы Telegram
     не повторял апдейт;
  5. `await telegramMessagesRouter.route({ chatId, text })` — без проверки
     наличия `text` (не-текстовые сообщения отсекает use case);
  6. ответ `200 {}`.

`presentation/telegram-messages-router.mjs`:

- `route({ chatId, text }) -> Promise<null>`;
- если `text` не строка — возвращает `null`;
- команда берётся из первого слова, приводится к нижнему регистру,
  суффикс `@bot_name` отбрасывается (`/start@MyBot` → `/start`);
- остальные слова после команды — аргументы: в `/joke` уходит `args[0]`
  (категория), в `/weather` — `args.join(" ")` (город может быть из нескольких
  слов: `/weather New York`), в `/convert` — весь массив `args`
  (`/convert 100 RUB`); лишние слова в `/joke` игнорируются;
- ветвление — `switch (command)` по `this.commands.start` / `this.commands.joke`
  / `this.commands.weather` / `this.commands.convert` / `this.commands.help`
  и `default` для эха;
  сами команды — свойство `commands` объекта роутера;
- `/start` → `startMessageUseCase.execute({ chatId })`;
- `/joke [категория]` → `showJokeUseCase.execute({ chatId, category: args[0] })`
  — роутер не проверяет категорию, это делает use case;
- `/weather [город]` → `showWeatherUseCase.execute({ chatId, city: args.join(" ") })`
  — роутер не проверяет город, это делает use case;
- `/convert [сумма] <валюта>` → `convertCurrencyUseCase.execute({ chatId, args })`
  — роутер не разбирает сумму и код, это делает use case; цель всегда USD;
- `/help` → `showCommandsUseCase.execute({ chatId })`;
- любой другой текст, включая неизвестные команды →
  `echoMessageUseCase.execute({ chatId, text })`;
- получает плоские `chatId`/`text`, не читает `update.*` и не делает HTTP.

Правила Presentation:

- маршрут и проверка секрета — в `telegram-webhook-router.mjs`; выбор сценария
  по команде — в `telegram-messages-router.mjs`; бизнес-решение «что ответить» —
  в use case;
- к Telegram обращается только через адаптер (`setWebhook` в `index.mjs`)
  и через use case (`execute`), своего `fetch` не содержит;
- Presentation не должен создавать конфигурацию сам: секрет — параметр,
  а не прямой импорт `token.mjs` (текущий код это правило нарушает);
- `await` на вызове use case остаётся; управление возвращается сразу только
  у эха (отправка по таймеру). `/start`, `/joke`, `/weather`, `/convert`
  и `/help` ждут своей отправки, поэтому запрос вебхука блокируется на время
  запроса к Telegram, jokeapi.dev, wttr.in и frankfurter.dev.

### Composition root — `src/index.mjs`

1. `PORT = Number(process.env.PORT ?? 3002)`;
2. `webhookUrl = "<АДРЕС_ТУННЕЛЯ>" + "/telegram/webhook"` — плейсхолдер,
   который нужно заменить на реальный HTTPS-адрес туннеля;
3. `serve({ fetch: httpApp.fetch, port: PORT }, callback)` из
   `@hono/node-server`;
4. в колбэке старта: лог порта, `telegramApiClient.setWebhook(webhookUrl)`,
   лог результата;
5. секрет и `logger` в Presentation не передаются: секрет роутер импортирует
   сам, а логирование идёт через `console` в `index.mjs` и адаптере.

## Поток обработки апдейта

```
Telegram Bot API
  -> POST /telegram/webhook                       // http-app.mjs + webhook router
       -> проверка X-Telegram-Bot-Api-Secret-Token -> 401 при несовпадении
       -> c.req.json()
       -> telegramMessagesRouter.route({ chatId, text })  // выбор по команде
            -> /start -> startMessageUseCase.execute({ chatId })
                 -> сразу -> telegramApiClient.sendMessage(chatId, startMessageUseCase.greetingText)
            -> /joke [категория] -> showJokeUseCase.execute({ chatId, category })
                 -> категория не из списка -> sendMessage(chatId, "Шуток с такой категорией нет…")
                 -> иначе (нет категории -> Any) -> jokeApiClient.getRandomJoke(category)
                      -> сразу -> sendMessage(chatId, шутка | showJokeUseCase.fallbackText)
            -> /weather [город] -> showWeatherUseCase.execute({ chatId, city })
                 -> города нет -> sendMessage(chatId, showWeatherUseCase.hintText)
                 -> weatherApiClient.getCurrentWeather(city)
                      -> null (город не найден) -> sendMessage(chatId, «Не нашёл город …»)
                      -> сбой -> sendMessage(chatId, showWeatherUseCase.fallbackText)
                      -> DTO -> sendMessage(chatId, buildWeatherText)
            -> /convert [сумма] <валюта> -> convertCurrencyUseCase.execute({ chatId, args })
                 -> args пустые -> sendMessage(chatId, hintText)
                 -> форма не наша -> sendMessage(chatId, invalidRequestText)
                 -> frankfurterApiClient.getRate(from, USD)
                      -> null (неизвестная валюта) -> sendMessage(chatId, «Не знаю валюту …»)
                      -> сбой -> sendMessage(chatId, fallbackText)
                      -> DTO -> sendMessage(chatId, buildRateText)
            -> /help -> showCommandsUseCase.execute({ chatId })
                 -> сразу -> telegramApiClient.sendMessage(chatId, showCommandsUseCase.commandsText)
            -> иначе -> echoMessageUseCase.execute({ chatId, text })
                 -> через replyDelayMs -> telegramApiClient.sendMessage(chatId, "Я повторяю за тобой:\n" + text)
       -> 200 {}
```

## Вебхук: доставка и подтверждение

- Telegram считает апдейт доставленным после `200 OK`; при ошибке, `5xx`
  или таймауте он повторит запрос — возможны дубликаты эха;
- `update_id` не сохраняется, `offset` не используется, идемпотентности нет;
- апдейт берётся как `update.message ?? update.edited_message`: правка
  предыдущего сообщения обрабатывается так же, как новое сообщение —
  команды и эхо работают, `200 {}` уходит в обоих случаях;
- прочие типы апдейтов (`channel_post`, `edited_channel_post`, `poll` и т.п.)
  подтверждаются `200 {}` и молча пропускаются: раньше чтение
  `update.message.chat.id` давало `500`, и Telegram повторял запрос бесконечно;
- апдейт с `message`/`edited_message` без `text` безопасен: в use case
  сработает `if (!text)`, ответа не будет;
- апдейт без `message`, `edited_message` или без `chat.id` не ломает маршрут:
  проверка `message?.chat?.id === undefined` возвращает `200 {}`;
- `setWebhook` вызывается на каждом старте; URL сейчас — плейсхолдер
  «АДРЕС_ТУННЕЛЯ», поэтому до замены вебхук не зарегистрируется;
- адаптер не добавляет `/telegram/webhook` к URL: путь уже входит в `webhookUrl`;
- вебхук и `getUpdates` взаимоисключающие: пока зарегистрирован вебхук,
  `getUpdates` вернёт ошибку. Для возврата к polling нужно снять вебхук
  (`deleteWebhook`) и вернуть цикл опроса;
- публичный URL должен быть HTTPS и живым на момент доставки.

## Ошибки

- адаптер бросает `Error` с методом и описанием в `getUpdates`/`sendMessage`;
- `jokeApiClient.getRandomJoke` бросает `Error` при не-JSON ответе и при
  `data.error === true`; адаптер ошибку не гасит, это делает `showJokeUseCase`:
  пользователю уходит заглушка, вебхук отвечает `200`, повторов Telegram нет;
- `weatherApiClient.getCurrentWeather` бросает `Error` при не-JSON ответе,
  прочих `!ok` и пустом `current_condition`; `null` — это не ошибка,
  а «город не найден» (`500` + `location not found` от wttr.in);
- `frankfurterApiClient.getRate` бросает `Error` при не-JSON ответе, прочих `!ok`
  и некорректном `rate`; `null` — это не ошибка, а «такой валюты нет» (`422`
  от Frankfurter);
- правило для внешних API: сбой источника — не повод для `500`; use case сам
  решает, что показать пользователю (у `/joke`, `/weather` и `/convert` —
  `showJokeUseCase.fallbackText` / `showWeatherUseCase.fallbackText` /
  `convertCurrencyUseCase.fallbackText`), и только сбой отправки в Telegram
  даёт `500` и повтор доставки;
- неизвестная категория — не ошибка: `showJokeUseCase` сам отвечает
  «Шуток с категорией «…» нет» и не идёт в jokeapi.dev; `500` не возникает;
- неизвестный город — не ошибка: `showWeatherUseCase` отвечает «Не нашёл город
  «…»», `500` не возникает;
- неизвестная валюта — не ошибка: `convertCurrencyUseCase` отвечает
  «Не знаю валюту «…»», `500` не возникает;
- `setWebhook` ошибки не бросает: пишет в консоль и возвращает `undefined`;
  успех логируется до проверки ответа, `data.ok` не проверяется;
- роутер не оборачивает `c.req.json()` в `try/catch`: битый JSON даёт `500`,
  после чего Telegram повторит доставку; прочие типы апдейтов больше не
  ломают маршрут — они подтверждаются `200 {}` и игнорируются;
- несовпадение secret-token даёт `401` — Telegram будет повторять запрос;
- отложенная отправка в use case гасит ошибку (`.catch(() => {})`) — диагностики
  по ней сейчас нет;
- не глотать ошибку молча в новых слоях: если понадобится диагностика, добавлять
  явный порт (`onError`/`logger`), а не `console` внутри слоёв.

## Логирование

- `src/index.mjs` логирует порт и результат `setWebhook` через `console`;
- адаптер в `setWebhook` пишет в `console.log`/`console.error` напрямую —
  это известное расхождение с правилом «в слоях нет `console`»;
- роутер и use case не логируют;
- параметра `logger` в коде сейчас нет; при доработке его нужно принимать
  в `index.mjs` и передавать в Presentation, а адаптеру — `logger`/`onError`.

## Конфигурация и запуск

- `token.mjs` лежит в корне репозитория и экспортирует `BOT_TOKEN`
  и `TELEGRAM_WEBHOOK_SECRET`; импортируют его адаптер (оба значения)
  и роутер (`TELEGRAM_WEBHOOK_SECRET`);
- `jokeApiClient` не требует ключа и переменных окружения: адрес
  `https://v2.jokeapi.dev/joke` зашит в модуле, категория подставляется в путь,
  язык — английский;
- `weatherApiClient` тоже без ключа: `https://wttr.in`, город в пути,
  `User-Agent: telegram-echo-bot`; ограничений по количеству запросов
  не публикуется, но wttr.in — сервис одного мейнтейнера, частые опросы
  не приветствуются;
- `frankfurterApiClient` без ключа: `https://api.frankfurter.dev/v2`, курс одной
  пары в пути; квот нет, курсы справочные и обновляются раз в день;
- секреты закоммичены в git — для продакшена их нужно вынести в переменные
  окружения и убрать из репозитория;
- порт: `PORT` из окружения, по умолчанию `3002`;
- `webhookUrl` — плейсхолдер в `src/index.mjs`; правильнее брать из окружения;
- `npm run dev` — `node --watch src/index.mjs`, `npm start` — `node src/index.mjs`;
- корневой `README.md` устарел: в нём указан порт `3000`;
- `tsconfig.json` и `typescript`/`tsx` в devDependencies есть, но TS-исходников
  нет и сборка не используется: весь код — ESM `.mjs`.

## Известные расхождения (что подтянуть при рефакторинге)

1. `telegram-webhook-router.mjs` импортирует `token.mjs` — Presentation знает
   про файл конфигурации; секрет должен приходить параметром из `index.mjs`.
2. Presentation читает `update.message.*`/`update.edited_message.*` — знание
   о транспорте протекло из адаптера; идеал — адаптер/схема отдаёт DTO,
   а маршрут работает с ним.
3. Нет валидации тела: битый JSON даёт `500` вместо `400`; остальные типы
   апдейтов теперь подтверждаются `200 {}`, но по-прежнему не разбираются.
4. `console.*` в `index.mjs` и адаптере; параметра `logger` нет.
5. `getUpdates` — мёртвый код в вебхук-режиме; либо удалить, либо явно
   документировать как альтернативный режим.
6. `setWebhook` не проверяет `data.ok`, логирует успех заранее (до разбора
   ответа) и возвращает сырой JSON вместо DTO.
7. `webhookUrl` — плейсхолдер «АДРЕС_ТУННЕЛЯ», секреты закоммичены; корневой
   `README.md` всё ещё говорит про порт `3000`.
8. Тестов нет, тестовый раннер не настроен.

## Как добавлять функциональность (чек-лист)

1. Новое правило ответа → новый use case-объект в `src/application/`,
   метод принимает только нужные значения (например, `{ chatId, text }`).
2. Новая команда → ветка в `src/presentation/telegram-messages-router.mjs`
   плюс use case в `src/application/`; саму команду в текст ответа не превращать,
   а в `showCommandsUseCase.commandsText` дописать строку и завести имя команды
   в `telegramMessagesRouter.commands`.
3. Новый вызов Telegram → новый метод `telegramApiClient` с DTO наружу;
   новый внешний сервис (не Telegram) → отдельный адаптер в `src/adapters/`
   по образцу `jokeApiClient`, а не метод в `telegramApiClient`; в use case
   сразу решить, что показать пользователю при сбое этого сервиса
   (заглушка, как `showJokeUseCase.fallbackText`, а не `500`).
4. Новый маршрут или изменение валидации вебхука →
   `src/presentation/telegram-webhook-router.mjs` (или `http-app.mjs`);
   бизнес-решения туда не переносить.
5. Конфигурация, связывание и запуск → `src/index.mjs`.
6. Проверить: нет ли в Application/Presentation прямых `fetch`, нет ли `console`
   в слоях, нет ли импортов Presentation из нижних слоёв и `token.mjs` вне
   адаптера/`index.mjs`.

## Тестирование

- тестового раннера и тестов в репозитории сейчас нет (`package.json` не содержит
  `test`-скрипта); при добавлении подойдёт встроенный `node:test` + `node:assert`;
- модули импортируются напрямую
  (`import ... from "../src/application/echo-message-use-case.mjs"`);
- сеть подменяется до импорта: `globalThis.fetch = fakeFetch`,
  фейк отвечает `Response.json({ ok: true, result: ... })` для Telegram,
  `Response.json({ error: false, type, ... })` для jokeapi.dev
  и JSON с `current_condition`/`nearest_area` для wttr.in;
- маршрут удобно проверять через `app.request(...)` у `httpApp`, без реального
  порта, с заголовком `X-Telegram-Bot-Api-Secret-Token`;
- обязательные сценарии:
  - `POST /telegram/webhook` без/с неверным secret-token → `401`;
  - текстовый апдейт → `200 {}`, вызван `route({ chatId, text })`, дальше эхо;
  - `/start` → `200 {}`, `sendMessage` с приветствием уходит сразу, без задержки;
  - `/start@MyBot` и `/START` → тоже приветствие;
  - `/joke` → `200 {}`, `sendMessage` с текстом шутки уходит сразу;
  - `/joke@MyBot` и `/JOKE` → тоже шутка;
  - `/joke Pun` → запрос на `/joke/Pun?safe-mode`; `/joke pun` и `/joke PUN`
    дают тот же путь — регистр не важен;
  - `/joke@somesBot Christmas` → `/joke/Christmas?safe-mode`;
  - `/joke music` → `200`, `sendMessage` с «Шуток с категорией «music» нет…»,
    jokeapi.dev не вызывается;
  - `/joke` без категории → `/joke/Any?safe-mode`; `/joke any` — тот же путь;
  - `/weather Москва` → `200 {}`, `sendMessage` с городом, температурой,
    описанием, влажностью и ветром; запрос на `wttr.in/Москва?format=j1`;
  - `/weather New York` → город склеен из двух слов;
  - `/weather` без города → `200`, `sendMessage` с `showWeatherUseCase.hintText`,
    wttr.in не вызывается;
  - неизвестный город (`500` + `location not found`) → `200`,
    «Не нашёл город «…»»;
  - сбой wttr.in (сеть, не-JSON, `5xx` без маркера) → `200`,
    `showWeatherUseCase.fallbackText`;
  - `/convert 100 RUB` → `200`, «100 RUB = 1,05 USD» + курс + дата,
    запрос на `/v2/rate/RUB/USD`;
  - `/convert RUB` → сумма по умолчанию 1; `/convert 100,5 rub` —
    запятая и строчные коды работают;
  - `/convert` → `200`, `convertCurrencyUseCase.hintText`;
  - `/convert abc RUB`, `/convert 100 US`, `/convert 1 2 3` →
    `200`, `invalidRequestText` (старые три аргумента тоже невалидны);
  - неизвестная валюта (`422`) → `200`, «Не знаю валюту «…»»;
  - сбой Frankfurter (сеть, не-JSON, `5xx`) → `200`,
    `convertCurrencyUseCase.fallbackText`;
  - `/help` → `200 {}`, `sendMessage` со списком команд уходит сразу;
  - `/help@MyBot` и `/HELP` → тоже список команд;
  - список команд содержит `/start`, `/joke`, `/weather`, `/convert` и `/help`;
  - неизвестная команда → сейчас уходит в эхо;
  - апдейт с `message` без `text` → `200`, `sendMessage` не вызывается;
  - `edited_message` с командой (`/help`, `/joke`) → `200 {}`,
    обрабатывается как обычное сообщение;
  - `edited_message` без `text` → `200`, `sendMessage` не вызывается;
  - апдейт без `message`/`edited_message` (`channel_post`, `poll`) → `200 {}`,
    диспетчер не вызывается, повторов нет;
  - битый JSON → `500` (текущее поведение);
  - маппинг `getUpdates` в DTO (включая `text: null`);
  - `sendMessage`: тело запроса `{ chat_id, text }`, возвращённый `messageId`;
  - `setWebhook`: URL отправляется как есть, в теле есть `secret_token`;
  - `getRandomJoke`: `type: "single"` → `{ text: joke }`,
    `type: "twopart"` → `{ text: setup + "\n\n" + delivery }`;
  - `getRandomJoke("Pun")` → URL `/joke/Pun?safe-mode`,
    `getRandomJoke()` → `/joke/Any?safe-mode`;
  - `getRandomJoke` при `error: true` бросает `Error` (проверяется адаптер);
  - `getCurrentWeather`: маппинг `current_condition`/`nearest_area` в DTO
    (числа — `Number`, описание обрезано, названия развёрнуты из `[{ value }]`);
  - `getCurrentWeather` при `500` + `location not found` → `null`,
    при прочих `!ok` и не-JSON → `Error`;
  - `buildWeatherText`: положительная температура с `+`, отрицательная без,
    `NaN` → `—`, пустые влажность/ветер не выводятся;
  - `getRate("USD", "RUB")` → URL `/v2/rate/USD/RUB`, DTO
    `{ base, quote, rate, date }`; `getRate` при `422` → `null`,
    при прочих `!ok`/не-JSON/`rate <= 0` → `Error`;
  - `parseArgs`: `["100","RUB"]` → сумма 100 и `to: "USD"`,
    `["RUB"]` → сумма 1, `["100,5","rub"]` → 100.5 и верхний регистр;
  - `buildRateText`: формат `ru-RU` (пробел в разрядах, запятая), дата
    `29.11.2026`;
  - `/joke` при сбое jokeapi.dev (ошибка сети, не-JSON, `error: true`,
    пустой текст) → `200`, `sendMessage` с `showJokeUseCase.fallbackText`;
  - `/joke` при нормальном ответе → `200`, `sendMessage` с текстом шутки;
  - отложенный ответ: сразу после `execute` запроса нет, через `replyDelayMs` —
    есть (в тесте `replyDelayMs` можно уменьшить); текст начинается
    с `echoMessageUseCase.prefixText`, исходное сообщение — следующей строкой.

## Соглашения кода

- ESM, `.mjs`, Node 22+ (`fetch`, `Response.json`), без сборки;
- Hono 4 + `@hono/node-server` 2;
- все папки проекта — kebab-case (`adapters`, `application`, `presentation`),
  имена файлов — тоже kebab-case (`telegram-webhook-router.mjs`);
  новые папки и файлы создаём только в этом стиле;
- объекты экспортируются как `const` с camelCase-именем и названием слоя
  (`telegramApiClient`, `echoMessageUseCase`, `httpApp`, `telegramWebhookRouter`);
- **один объект на файл**: файл экспортирует ровно один объект, а всё остальное
  живёт внутри него — тексты и списки свойствами (`greetingText`,
  `commandsText`, `fallbackText`, `categories`), вспомогательные функции
  методами (`resolveCategory`, `buildUnknownCategoryText`), команды —
  вложенным объектом `telegramMessagesRouter.commands`; на уровне модуля
  остаются только импорты и комментарии;
  - Hono-объекты настраиваются цепочкой в том же выражении:
    `new Hono().route(...).notFound(...)`, `new Hono().post(...)`;
  - исключение — `src/index.mjs`: это скрипт-точка входа (composition root),
    он ничего не экспортирует, поэтому правило к нему не применяется;
- отступ 4 пробела (в `src/index.mjs` сейчас 2 — выравнивать при правках),
  комментарии на русском, LF, UTF-8 без BOM;
- токен берётся из `token.mjs` в корне репозитория и импортируется только
  адаптером; секрет вебхука — адаптером и (пока) роутером.

## История решений (чтобы не откатывать назад)

- polling заменён на вебхук: `telegramPollingServer` удалён, `getUpdates` остался
  в адаптере неиспользуемым;
- слои переехали в `src/` (`src/adapters`, `src/application`, `src/presentation`),
  `index.mjs` — в `src/index.mjs`;
- Presentation разбит на `http-app.mjs` (Hono-экземпляр и `notFound`) и
  `telegram-webhook-router.mjs` (маршрут `/webhook` под префиксом `/telegram`);
  прежние `presentation/app.mjs` с `createApp`/`startApp` удалены;
- `index.mjs` сам вызывает `serve()` и регистрирует вебхук; параметры
  `secret`/`logger` в Presentation больше не передаются — отсюда прямые
  импорты `token.mjs` и `console` в слоях;
- метод адаптера переименован в `setWebhook` и больше не добавляет
  `/telegram/webhook` к URL — путь передаёт `index.mjs`;
- порт по умолчанию изменён с `3000` на `3002`;
- URL вебхука стал плейсхолдером «АДРЕС_ТУННЕЛЯ» вместо захардкоженного
  адреса туннеля;
- `token.mjs` переехал в корень репозитория, добавлен `TELEGRAM_WEBHOOK_SECRET`
  для проверки заголовка вебхука;
- команды разбираются в `telegram-messages-router.mjs`: `/start` вызывает
  `startMessageUseCase` (приветствие сразу), остальной текст — `echoMessageUseCase`;
  вебхук-роутер больше сам не выбирает use case;
- добавлены C4-диаграммы в `docs/c4/`;
- эхо-логика сначала жила в Presentation, затем перенесена в `echoMessageUseCase`
  вместе с отправкой: сценарий принадлежит прикладному слою;
- зеркальный ответ (переворот текста) делался и удалён — текущее правило: эхо;
- `buildReply` заменён на `execute({ chatId, text })`, чтобы use case не зависел
  от формы апдейта;
- `describe()` удалён вместе с логированием в консоль: адаптер не светит токен
  и не обслуживает нужды Presentation;
- лог-методы Presentation (`logStarted`, `logUpdate`, `logError`) удалены;
- папки слоёв переименованы в kebab-case (`adapters`, `application`, `presentation`)
  — это правило для всех будущих папок;
- ответ стал отложенным: `echoMessageUseCase.replyDelayMs = 5000`; отправка
  планируется таймером, запрос вебхука не блокируется;
- добавлена команда `/joke`: `showJokeUseCase` + отдельный адаптер
  `jokeApiClient` (`src/adapters/joke-api-client.mjs`) к jokeapi.dev;
  источник — `https://v2.jokeapi.dev/joke/Any?safe-mode`, шутки на английском,
  `single`/`twopart` сводятся к одному тексту;
- новые внешние API заводятся отдельным адаптером (`jokeApiClient`), а не
  методом внутри `telegramApiClient`: адаптер остаётся про один сервис;
- `/joke` отправляет ответ сразу, как `/start`, и не гасит ошибки —
  в отличие от эха с таймером;
- добавлена команда `/help` (`showCommandsUseCase`): статический список команд
  из свойства `commandsText`, без вызова внешних API; список — единственное
  место перечисления команд, новую команду нужно дописывать туда;
- сбой jokeapi.dev больше не даёт `500`: `showJokeUseCase` ловит ошибку
  адаптера и отправляет `fallbackText`, вебхук отвечает `200`; сама ошибка
  при этом не логируется — `logger` в слоях так и не появился;
- шутки стали категоризированными: `/joke <категория>` подставляет категорию
  в путь `/joke/<category>?safe-mode` вместо `Any`; список категорий живёт
  в `jokeApiClient.categories` (контракт API), а проверка и текст «шуток
  с такой категорией нет» — в `showJokeUseCase`;
- добавлена команда `/weather [город]`: адаптер `weatherApiClient` к wttr.in
  (`format=j1`, без ключа) и use case `showWeatherUseCase`; город берётся
  из всего хвоста команды, ответ — только текущая погода;
- «город не найден» отдан адаптером как `null`, а не `Error`: wttr.in отвечает
  `500` с текстом `location not found`, и это не сбой сервиса, а нормальный
  пользовательский случай;
- описания погоды приходят на английском, частые условия переводит словарь
  `showWeatherUseCase.descriptions`, незнакомые остаются как есть;
- добавлена команда `/convert` (тогда — в формате `[сумма] <из> <в>`):
  адаптер `frankfurterApiClient`
  к Frankfurter v2 (курс одной пары, без ключа) и use case
  `convertCurrencyUseCase`; разбор аргументов — в use case,
  роутер передаёт массив токенов;
- «неизвестная валюта» отдана адаптером как `null` (Frankfurter отвечает
  `422`), по образцу «города не найдено» у погоды: это пользовательский
  случай, а не сбой;
- вебхук понимает и `message`, и `edited_message`: правка сообщения идёт тем же
  путём (команды, эхо), а не падает на `update.message.chat.id`; апдейты
  без сообщения подтверждаются `200 {}` и не зацикливают повторы Telegram;
- суммы и курсы форматируются `Intl.NumberFormat("ru-RU")`, дата курса
  показывается в `ДД.ММ.ГГГГ` вместе с источником frankfurter.dev;
- логика `/convert` упрощена: команда принимает сумму и одну валюту
  (`/convert 100 RUB`), цель всегда USD (свойство `targetCurrency`);
  старый формат `<из> <в>` больше не поддерживается, адаптер вызывается как
  `getRate(from, "USD")`, а «неизвестная валюта» относится только к валюте
  пользователя;
- эхо приходит с подписью `echoMessageUseCase.prefixText`
  («Я повторяю за тобой:»), исходный текст — следующей строкой.
