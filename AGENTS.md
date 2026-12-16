# Архитектура Telegram-бота: конвертер валют, погода, шутки и фото собак (вебхук)

Памятка для развития проекта: как устроен бот после реализации
`docs/specs/01-currency-exchange.md`, `docs/specs/02-weather.md`,
`docs/specs/03-joke.md`, `docs/specs/04-dog.md` и сценариев
`docs/use-cases/user/`.

Бот принимает апдейты **по вебхуку** (не polling): Hono-приложение слушает
порт, Telegram присылает `POST /telegram/webhook`. Бот:

- по `/start` приветствует пользователя по имени из профиля и показывает
  примеры `/convert`, `/weather`, `/joke` и `/dog`;
- по `/convert <сумма> <из валюты> <в валюту>` пересчитывает сумму по курсу
  Frankfurter;
- по `/weather <город>` показывает текущую погоду через WeatherAPI.com
  с описанием на русском (`lang=ru`);
- по `/joke [категория]` присылает случайную безопасную шутку через
  JokeAPI, без категории — из любой;
- по `/dog` присылает случайное фото собаки через Dog CEO картинкой,
  без подписи; слова после команды игнорируются;
- на любое другое сообщение, включая неизвестную команду и сообщение без
  текста, отвечает «Рад буду помочь, выбери команду:» и списком `/convert`,
  `/weather`, `/joke` и `/dog`.

Состояний, БД и очередей нет. Эха, задержки и `/help` больше нет.

## Границы задачи

- делать только то, что явно запрошено; не добавлять тесты, зависимости,
  файлы, скрипты и другие артефакты сверх задачи без явного согласования;
- если считаешь, что что-то полезно добавить, сначала предложить это
  отдельно, а не включать в реализацию молча;
- если в задаче не хватает информации (например, не указано, нужны ли
  тесты), сначала уточнить у пользователя, а не реализовывать догадку
  самостоятельно.

## Состав проекта

| Файл / папка | Роль |
| --- | --- |
| `src/index.mjs` | composition root: читает `PORT` и `PUBLIC_URL`, поднимает сервер, регистрирует вебхук |
| `src/presentation/http-app.mjs` | Hono-приложение: маршрут `GET /health`, монтирует роутер по `/telegram`, задаёт `notFound` |
| `src/presentation/telegram-webhook-router.mjs` | маршрут `POST /telegram/webhook`: проверка секрета, выбор `message`, `chatId`, `text`, `userName`, вызов диспетчера |
| `src/presentation/telegram-messages-router.mjs` | разбор команды и аргументов `/convert`, `/weather`, `/joke`, `/dog`, выбор use case: `/start`, `/convert`, `/weather`, `/joke`, `/dog`, иначе ответ по умолчанию |
| `src/presentation/convert-currency-presenter.mjs` | Presentation: тексты ответов `/convert` |
| `src/presentation/show-weather-presenter.mjs` | Presentation: тексты ответов `/weather` |
| `src/presentation/show-joke-presenter.mjs` | Presentation: тексты ответов `/joke` и оформление шуток |
| `src/presentation/show-dog-presenter.mjs` | Presentation: тексты ошибок `/dog` |
| `src/presentation/start-message-presenter.mjs` | Presentation: тексты ответа `/start` |
| `src/presentation/default-reply-presenter.mjs` | Presentation: текст ответа по умолчанию |
| `src/application/start-message-use-case.mjs` | Application: приветствие на `/start`, текст из презентера |
| `src/application/convert-currency-use-case.mjs` | Application: валидация полей и пересчёт суммы между валютами |
| `src/application/show-weather-use-case.mjs` | Application: текущая погода на `/weather` по готовому `city`, текст из презентера |
| `src/application/show-joke-use-case.mjs` | Application: шутка на `/joke` по необязательной `category`, текст из презентера |
| `src/application/show-dog-use-case.mjs` | Application: фото на `/dog` через Dog CEO и `sendPhoto`, текст ошибок из презентера |
| `src/application/default-reply-use-case.mjs` | Application: ответ на всё остальное, текст из презентера |
| `src/adapters/telegram-api-client.mjs` | Adapter: HTTP к Telegram API, `sendMessage`, `sendPhoto`, `setWebhook`, DTO наружу |
| `src/adapters/frankfurter-api-client.mjs` | Adapter: HTTP к Frankfurter, курс одной пары, `null` для неизвестной валюты |
| `src/adapters/weather-api-client.mjs` | Adapter: HTTP к WeatherAPI.com, `lang=ru`, `null` для неизвестного города |
| `src/adapters/joke-api-client.mjs` | Adapter: HTTP к JokeAPI, `safe-mode`, `null` для неизвестной категории и категории без безопасных шуток |
| `src/adapters/dog-api-client.mjs` | Adapter: HTTP к Dog CEO, `getRandomDogPhoto()`, DTO `{ imageUrl }`, `Error` при сбое сервиса |
| `src/config.mjs` | читает `BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `WEATHER_API_KEY`, `PUBLIC_URL` из окружения, экспортирует объект `config` и падает при отсутствии значений |
| `.env.example` | шаблон переменных окружения с пустыми значениями |
| `docs/specs/*.md` | ТЗ: команды, ошибки, формат ответов |
| `docs/use-cases/user/*.puml` | пользовательские сценарии |
| `docs/c4/*.puml` | C4-диаграммы целевой системы (источник истины по архитектуре) |
| `package.json` | скрипты `dev` и `start` (с `--env-file-if-exists=.env --env-file-if-exists=.env.local`; у `dev` ещё `--watch`), `tunnel`, зависимости Hono; пакетный менеджер — pnpm |

Имена папок и файлов — kebab-case. Точка сборки — `src/index.mjs`: здесь
и только здесь создаётся приложение, поднимается HTTP-сервер и регистрируется
вебхук.

## Слои и объекты

| Слой | Файл | Экспорт | Ответственность |
| --- | --- | --- | --- |
| Composition root | `src/index.mjs` | — | `PORT`, `PUBLIC_URL`, `serve()`, регистрация вебхука, логирование в `console` |
| Presentation | `src/presentation/http-app.mjs` | `httpApp` | Hono-экземпляр, маршрут `/health`, монтирование роутера, `notFound` |
| Presentation | `src/presentation/telegram-webhook-router.mjs` | `telegramWebhookRouter` | маршрут вебхука, проверка секрета, выбор `message`, вызов диспетчера |
| Presentation | `src/presentation/telegram-messages-router.mjs` | `telegramMessagesRouter` | разбор команды и аргументов `/convert`, `/weather`, `/joke`, `/dog`, выбор use case |
| Presentation | `src/presentation/convert-currency-presenter.mjs` | `convertCurrencyPresenter` | генерация текстов `/convert` |
| Presentation | `src/presentation/show-weather-presenter.mjs` | `showWeatherPresenter` | генерация текстов `/weather` |
| Presentation | `src/presentation/show-joke-presenter.mjs` | `showJokePresenter` | генерация текстов `/joke`, оформление шуток |
| Presentation | `src/presentation/show-dog-presenter.mjs` | `showDogPresenter` | генерация текстов ошибок `/dog` |
| Presentation | `src/presentation/start-message-presenter.mjs` | `startMessagePresenter` | генерация текста `/start` |
| Presentation | `src/presentation/default-reply-presenter.mjs` | `defaultReplyPresenter` | генерация текста ответа по умолчанию |
| Application | `src/application/start-message-use-case.mjs` | `startMessageUseCase` | приветствие на `/start`, текст из презентера + отправка сразу |
| Application | `src/application/convert-currency-use-case.mjs` | `convertCurrencyUseCase` | валидация `amount`, `from`, `to`, `frankfurterApiClient.getRate()`, текст из презентера + отправка сразу |
| Application | `src/application/show-weather-use-case.mjs` | `showWeatherUseCase` | погода по готовому `city`, `weatherApiClient.getCurrentWeather()`, текст из презентера + отправка сразу |
| Application | `src/application/show-joke-use-case.mjs` | `showJokeUseCase` | валидация `category`/`argsCount`, `jokeApiClient.getJoke()`, текст из презентера + отправка сразу |
| Application | `src/application/show-dog-use-case.mjs` | `showDogUseCase` | `dogApiClient.getRandomDogPhoto()`, `telegramApiClient.sendPhoto()`, текст ошибок из презентера |
| Application | `src/application/default-reply-use-case.mjs` | `defaultReplyUseCase` | ответ на всё остальное, текст из презентера + отправка сразу |
| Adapter | `src/adapters/telegram-api-client.mjs` | `telegramApiClient` | HTTP к Telegram API, DTO, `sendMessage`, `sendPhoto`, `setWebhook` |
| Adapter | `src/adapters/frankfurter-api-client.mjs` | `frankfurterApiClient` | HTTP к Frankfurter, DTO `{ base, quote, rate, date }`, `null` для 422 |
| Adapter | `src/adapters/weather-api-client.mjs` | `weatherApiClient` | HTTP к WeatherAPI.com, DTO погоды, `null` для 400 + 1006 |
| Adapter | `src/adapters/joke-api-client.mjs` | `jokeApiClient` | HTTP к JokeAPI, DTO `{ type, joke, setup, delivery }`, `null` для 400 + `error: true` |
| Adapter | `src/adapters/dog-api-client.mjs` | `dogApiClient` | HTTP к Dog CEO, DTO `{ imageUrl }`, `Error` при сбое сервиса |

## Правила зависимостей

Разрешённое направление: **Presentation → Application → Adapter**.

- `src/index.mjs` импортирует `serve` из `@hono/node-server`, `httpApp`
  и `telegramApiClient`; больше ничего;
- `presentation/http-app.mjs` импортирует `telegramWebhookRouter`;
- `presentation/telegram-webhook-router.mjs` импортирует
  `telegramMessagesRouter` и `config` из `src/config.mjs`;
- `presentation/telegram-messages-router.mjs` импортирует
  `startMessageUseCase`, `convertCurrencyUseCase`, `showWeatherUseCase`,
  `showJokeUseCase`, `showDogUseCase` и `defaultReplyUseCase`;
- `startMessageUseCase` импортирует `telegramApiClient`
  и `startMessagePresenter`;
- `defaultReplyUseCase` импортирует `telegramApiClient`
  и `defaultReplyPresenter`;
- `convertCurrencyUseCase` импортирует `frankfurterApiClient`,
  `telegramApiClient` и `convertCurrencyPresenter`;
- `showWeatherUseCase` импортирует `weatherApiClient`, `telegramApiClient`
  и `showWeatherPresenter`;
- `showJokeUseCase` импортирует `jokeApiClient`, `telegramApiClient`
  и `showJokePresenter`;
- `showDogUseCase` импортирует `dogApiClient`, `telegramApiClient`
  и `showDogPresenter`;
- `telegramApiClient` и `weatherApiClient` читают `config` из
  `src/config.mjs`, `frankfurterApiClient`, `jokeApiClient` и
  `dogApiClient` не импортируют ничего;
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

## Planned evolution

Планируемые шаги, которые уберут осознанные отклонения от направления
зависимостей. До их выполнения новые изменения не должны углублять эти
отклонения:

1. **Use cases возвращают результат, презентеры вызывает Presentation.**
   Сейчас каждый use case сам импортирует свой presenter и отправляет
   готовый текст через `telegramApiClient`. Цель: use case возвращает
   результат (DTO или доменный результат), Presentation выбирает presenter,
   формирует текст и отправляет его; импорт Presentation из Application
   исчезает.
2. **Секрет вебхука передаётся в роутер параметром.** Сейчас
   `telegram-webhook-router` импортирует `config` из `src/config.mjs`.
   Цель: `src/index.mjs` передаёт секрет в роутер, и Presentation больше
   не зависит от файла конфигурации.
3. **Логгер передаётся параметрами из `index.mjs`.** Сейчас диагностика
   в `index.mjs` и адаптерах идёт через `console`. Цель: `index.mjs`
   создаёт логгер и передаёт его адаптерам; в Application и Presentation
   `console` не появляется.

## Разбор и валидация входных данных

- **Валидация данных команды происходит только в use case, а не в
  Presentation.** Presentation не проверяет значения полей, их формат,
  количество аргументов или пустоту и не решает, валиден ли запрос;
- Presentation только разбирает транспортный вход: выделяет команду
  и аргументы, убирает лишние пробелы, нормализует представление полей
  (регистр, запятая → точка) и передаёт их в Application;
- в Application передаются поля, нужные сценарию
  (`{ chatId, amount, from, to, argsCount }`, `{ chatId, city }`,
  `{ chatId, category, argsCount }`, `{ chatId }`), а не сырой текст
  сообщения;
- use case валидирует поля через `validateRequest`:
  `convertCurrencyUseCase` — количество аргументов, сумму и коды валют,
  `showWeatherUseCase` — что город не пустой,
  `showJokeUseCase` — что аргументов не больше одного;
- у `/dog` нет `validateRequest`: слова после команды игнорируются,
  use case получает только `chatId`;
- если валидация не прошла, use case сам отвечает подсказкой;
- бизнес-проверки (существование валюты, доступность внешнего API)
  выполняет Application/Adapter, а не Presentation;
- транспортные проверки (secret-token, наличие `message`/`chat.id`)
  к валидации данных команды не относятся и остаются в Presentation.

## Контракты слоёв

Все HTTP-запросы адаптеров выполняются через `fetch` с таймаутом
`AbortSignal.timeout(this.requestTimeoutMs)`; `requestTimeoutMs` равен
`10_000` мс и задаётся свойством адаптера. По таймауту запрос отклоняется
с ошибкой и идёт по обычному пути обработки ошибок адаптера: внешние
сервисы дают `Error` → fallback в use case, `sendMessage`/`sendPhoto`
пробрасывают ошибку в Телеграм, `setWebhook` пишет в консоль и не бросает.

### Adapter — `telegramApiClient`

- `sendMessage(chatId, text) -> Promise<{ messageId }>`
  - тело запроса — `{ chat_id, text }`;
  - при не-JSON ответе или `!data.ok` бросает `Error`
    (`Telegram API: sendMessage - ...`).
- `sendPhoto(chatId, photoUrl) -> Promise<{ messageId }>`
  - тело запроса — `{ chat_id, photo }`, где `photo` — URL картинки;
  - при не-JSON ответе или `!data.ok` бросает `Error`
    (`Telegram API: sendPhoto - ...`).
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

### Adapter — `jokeApiClient`

- `baseUrl = "https://v2.jokeapi.dev"`; ключ не нужен, лимит —
  120 запросов в минуту.
- `getJoke(category) -> Promise<DTO | null>`
  - `GET /joke/<category>?safe-mode`, без категории подставляется `Any`;
    категория кодируется `encodeURIComponent`;
  - `null` означает «для категории нет шуток»: JokeAPI отвечает `400`
    с `error: true` (неизвестная категория или нет безопасных шуток);
  - прочие `!ok`, `error: true` без `400`, не-JSON ответ, отсутствие
    `joke`/`setup`/`delivery` или неизвестный `type` → `Error`
    (`Joke API: getJoke - ...`);
  - DTO: `{ type, joke, setup, delivery }`, где `type` — `single` или
    `twopart`, а неиспользуемые поля равны `null`;
  - шутка не переводится: текст показывается как есть, на языке источника.

### Adapter — `dogApiClient`

- `baseUrl = "https://dog.ceo/api"`; ключ не нужен.
- `getRandomDogPhoto() -> Promise<DTO>`
  - `GET /breeds/image/random`;
  - адрес картинки берётся из `message` при `status: "success"`;
  - не-JSON ответ, `!ok`, `status !== "success"`, пустой или нестроковый
    `message` → `Error` (`Dog API: getRandomDogPhoto - ...`);
  - DTO: `{ imageUrl }`;
  - пользовательского случая «нет фото» нет: любой сбой сервиса —
    `Error`, который use case превращает в fallback-текст.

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

### Application — `showJokeUseCase`

- `validateRequest({ category, argsCount }) -> object | null`: категория
  необязательна; `argsCount` должен быть `0` или `1`. При одном аргументе
  категория не должна быть пустой; иначе `null`.
- `execute({ chatId, category, argsCount }) -> null`: валидирует запрос,
  получает шутку и сразу отправляет её;
  - `chatId` нет — возвращает `null` и ничего не отправляет;
  - неверный формат (`/joke programming please`) →
    `showJokePresenter.buildInvalidRequestText()`;
  - `category` — уже разобранное роутером одно слово; без категории
    передаётся пустая строка и `argsCount: 0`;
  - `null` от `getJoke` →
    `showJokePresenter.buildNotFoundText(request.category)`;
  - сбой JokeAPI → `showJokePresenter.buildFallbackText()`;
  - успех → `showJokePresenter.buildJokeText(joke)`;
  - тексты и оформление шуток — в `showJokePresenter`;
    use case сам строки не собирает;
  - ошибку отправки в Telegram не гасит.

Разбор `/joke` — забота Presentation: роутер вызывает `parseJokeArgs`
и передаёт use case `category` и `argsCount`; проверка количества
аргументов — в use case (`validateRequest`).

### Application — `showDogUseCase`

- `execute({ chatId }) -> null`: получает случайное фото и сразу
  отправляет его;
  - `chatId` нет — возвращает `null` и ничего не отправляет;
  - сбой Dog CEO → `showDogPresenter.buildFallbackText()`;
  - успех → `telegramApiClient.sendPhoto(chatId, photo.imageUrl)`;
  - отказ Telegram принять картинку →
    `showDogPresenter.buildSendPhotoFailedText()`;
  - подписи у фото нет, текстовая ссылка не отправляется;
  - ошибку отправки текста в Telegram не гасит.
- Слова после `/dog` игнорируются: use case получает только `chatId`,
  валидации нет.
- Тексты ошибок — в `showDogPresenter`; use case сам строки не собирает.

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

### Presentation — `showJokePresenter`

- Чистый презентер: получает данные, возвращает строку, не отправляет
  сообщения и не знает про Telegram API.
- `withHint(text) -> string`: добавляет подсказку формата
  «Формат: /joke или /joke <категория>» и пример
  «Например: /joke programming»; используется в двух сообщениях.
- `buildInvalidRequestText() -> string`: «🤔 Не понял запрос.» + `withHint`.
- `buildNotFoundText(category) -> string`:
  «❌ Не нашёл шуток в категории «…».» + `withHint`; без категории
  остаётся «❌ Не нашёл шуток.» без подстановки.
- `buildFallbackText() -> string`: «⚠️ Сервис шуток сейчас недоступен,
  попробуй позже.».
- `buildJokeText(joke) -> string`:
  - `single` — `😄 <текст шутки>`;
  - `twopart` — `😄 <завязка>`, пустая строка, `<развязка>`.
- Шутка не переводится и не переформатируется: текст показывается как есть.
- `showJokeUseCase` импортирует презентер и вызывает нужный `build*`
  перед `sendMessage`; сам use case строки не собирает.

### Presentation — `showDogPresenter`

- Чистый презентер: возвращает строку, не отправляет сообщения и не знает
  про Telegram API.
- `buildFallbackText() -> string`: «⚠️ Сервис с фото собак сейчас
  недоступен, попробуй позже.».
- `buildSendPhotoFailedText() -> string`: «⚠️ Не получилось отправить фото,
  попробуй ещё раз.».
- Успешного текста нет: успешный ответ — само фото, без подписи.
- `showDogUseCase` импортирует презентер и вызывает нужный `build*`
  перед `sendPhoto` или `sendMessage`.

### Presentation — `startMessagePresenter`

- Чистый презентер: возвращает строку, не отправляет сообщения и не знает
  про Telegram API.
- `buildGreetingText(userName) -> string`:
  - имя есть — `👋 Привет, <имя>! Я умею конвертировать валюты, показывать
    погоду, шутить и присылать фото собак.`;
  - имени нет или оно пустое — `👋 Привет! …` без обращения;
  - далее «Попробуй, например:», `/convert 100 USD EUR`, `/weather Минск`,
    `/joke programming`, `/dog`.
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
  - `/joke [категория] — шутка, например /joke programming`;
  - `/dog — случайное фото собаки`;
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
- аргументы: `/convert` — весь массив, `/weather` — город из `args`,
  `/joke` — необязательная категория и количество аргументов,
  `/dog` — игнорируются;
- `parseConvertArgs(args)`: приводит сумму (trim, запятая → точка),
  коды валют (верхний регистр) и количество аргументов к полям
  `{ amount, from, to, argsCount }`; не валидирует;
- `parseWeatherCity(args)`: `args.join(" ")` с `trim`; возвращает город,
  в том числе пустую строку; не валидирует;
- `parseJokeArgs(args)`: берёт первое слово как `category` с `trim`
  и количество аргументов; не валидирует;
- ветвление — `switch` по `this.commands.start` / `convert` / `weather` /
  `joke` / `dog` и `default`;
- `/start` → `startMessageUseCase.execute({ chatId, userName })`;
- `/convert` → `convertCurrencyUseCase.execute` с полями `chatId`,
  `amount`, `from`, `to`, `argsCount`; валидация — внутри use case;
- `/weather` → `showWeatherUseCase.execute` с полями `chatId`, `city`;
  валидация города — внутри use case;
- `/joke` → `showJokeUseCase.execute` с полями `chatId`, `category`,
  `argsCount`; валидация категории — внутри use case;
- `/dog` → `showDogUseCase.execute({ chatId })`; слова после команды
  игнорируются;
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
            -> /joke [категория] -> parseJokeArgs(args)
                 -> { category, argsCount } -> showJokeUseCase.execute(...)
                      -> validateRequest
                           -> аргументов больше одного -> sendMessage(chatId, «Не понял запрос» + формат)
                           -> { category } -> getJoke(category | Any)
                                -> null (нет шуток в категории) -> sendMessage(chatId, «Не нашёл шуток» + формат)
                                -> сбой -> sendMessage(chatId, «Сервис шуток недоступен»)
                                -> DTO -> sendMessage(chatId, шутка)
            -> /dog -> showDogUseCase.execute({ chatId })
                 -> getRandomDogPhoto()
                      -> сбой -> sendMessage(chatId, «Сервис с фото собак недоступен»)
                      -> DTO -> sendPhoto(chatId, imageUrl)
                           -> отказ Telegram -> sendMessage(chatId, «Не получилось отправить фото»)
            -> иначе -> defaultReplyUseCase.execute({ chatId })
                 -> сразу -> sendMessage(chatId, «Рад буду помочь…» + список)
       -> 200 {}
```

## Ошибки

- внешние API бросают `Error` только на настоящий сбой; «неизвестная
  валюта», «город не найден» и «нет шуток в категории» — это `null`,
  пользовательские случаи; у Dog CEO пользовательского случая «нет фото»
  нет: любой сбой — `Error`;
- правило: сбой внешнего источника — не повод для `500`; use case сам
  отправляет fallback-сообщение из презентера, а `500` остаётся только
  для сбоя отправки в Telegram (тогда Telegram повторит доставку);
- сбой Dog CEO → fallback-текст; отказ Telegram принять картинку →
  текст «Не получилось отправить фото»; `500` остаётся только для сбоя
  отправки самого текста в Telegram;
- неверный формат `/convert` — не ошибка: `validateRequest` в use case
  возвращает `null`, use case отвечает подсказкой;
- отсутствующий город — не ошибка: `showWeatherUseCase.validateRequest`
  возвращает `null`, use case отвечает подсказкой;
- неверный формат `/joke` (лишние слова) — не ошибка:
  `showJokeUseCase.validateRequest` возвращает `null`, use case отвечает
  подсказкой;
- неизвестная валюта, неизвестный город, неизвестная категория и категория
  без безопасных шуток — не ошибки: use case отвечает подсказкой;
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
- `jokeApiClient` не требует ключа: `https://v2.jokeapi.dev`,
  `joke/<категория>?safe-mode`, без категории — `Any`;
- `dogApiClient` не требует ключа: `https://dog.ceo/api`,
  `breeds/image/random`, адрес картинки в `message`;
- порт: `PORT` из окружения, по умолчанию `3002`;
- адрес туннеля: `PUBLIC_URL` из окружения; путь `/telegram/webhook`
  добавляет `src/index.mjs`; переменная обязательна для регистрации
  вебхука;
- `pnpm dev` — `node --env-file-if-exists=.env --env-file-if-exists=.env.local --watch src/index.mjs`;
- `pnpm start` — `node --env-file-if-exists=.env --env-file-if-exists=.env.local src/index.mjs`;
- `pnpm tunnel` — SSH-туннель на `localhost:3002`;
- флаги `--env-file-if-exists` подхватывают `.env` и `.env.local`, если
  файлы существуют, и не падают, если их нет; пакетный менеджер — pnpm.

## Обновление C4-диаграмм

- при изменении существующей диаграммы сохранять её предыдущую версию
  рядом с суффиксом `-before` (`02-container-before.puml`), а в `@startuml`
  использовать `<имя>-before`, чтобы рендер не перезаписывал актуальную
  диаграмму;
- before-версии нужны только для сравнения «до/после» и не входят
  в актуальный набор; после подтверждения ревью их удалять или
  архивировать по просьбе пользователя;
- `docs/c4/README.md` описывает актуальный набор и, если before-версии
  оставлены, отдельно перечисляет их.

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
    `/convert 100 USD EUR`, `/weather Минск`, `/joke programming`, `/dog`;
  - `/start` без имени → `👋 Привет!` без обращения;
  - `startMessagePresenter`: `buildGreetingText` с именем и без имени
    даёт ожидаемые приветствия и примеры команд;
  - `defaultReplyPresenter`: `buildCommandsText` даёт обязательную фразу
    и список `/convert`, `/weather`, `/joke` и `/dog` без `/start`;
  - `привет`, `/foo`, стикер (сообщение без `text`) → «Рад буду помочь,
    выбери команду:» и список из `/convert`, `/weather`, `/joke` и `/dog`
    без `/start`;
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
  - `/joke`, `/joke programming`, `/Joke@Bot PROGRAMMING` → шутка;
  - шутка из одной части → текст, из двух частей → завязка, пустая
    строка, развязка;
  - `/joke programming please` → «Не понял запрос» + формат;
  - `/joke foo` (`400` + `error: true`) → «Не нашёл шуток в категории» +
    формат;
  - сбой JokeAPI (`5xx`, сеть, не-JSON) → «Сервис шуток сейчас недоступен…»;
  - `showJokePresenter`: `buildInvalidRequestText`, `buildNotFoundText`,
    `buildFallbackText`, `buildJokeText` дают ожидаемые тексты
    и не ходят в сеть;
  - `getJoke` `400` + `error: true` → `null`, прочие `!ok`/не-JSON/
    неизвестный `type` → `Error`;
  - `/dog`, `/Dog@Bot пожалуйста` → фото собаки картинкой без подписи;
  - `/dog` два раза подряд → два вызова `sendPhoto`, обычно разные фото;
  - сбой Dog CEO (`!ok`, `status !== "success"`, сеть, не-JSON) →
    «Сервис с фото собак сейчас недоступен…»;
  - отказ Telegram `sendPhoto` → «Не получилось отправить фото…»;
  - `showDogPresenter`: `buildFallbackText`, `buildSendPhotoFailedText`
    дают ожидаемые тексты и не ходят в сеть;
  - `getRandomDogPhoto`: успех → `{ imageUrl }`, `!ok`/`status !==
    "success"`/не-JSON/пустой `message` → `Error`;
  - `edited_message` и `channel_post` → `200 {}`, `sendMessage` не вызван;
  - битый JSON → `500` (текущее поведение);
  - `getRate` 422 → `null`, прочие `!ok`/не-JSON/`rate <= 0` → `Error`;
  - `getCurrentWeather` 400 + `1006` → `null`, `401`/`2006` и прочие
    ошибки → `Error`;
  - `sendMessage`: тело `{ chat_id, text }`, возвращённый `messageId`;
  - `sendPhoto`: тело `{ chat_id, photo }`, возвращённый `messageId`.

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
  (`parseConvertArgs`, `parseWeatherCity`, `parseJokeArgs`,
  `validateRequest`, `buildWeatherText`, `buildJokeText`), команды —
  вложенным объектом `telegramMessagesRouter.commands`;
- **именование presenter'ов**: presenter называется по своему use case:
  `<use-case>-use-case.mjs` → `<use-case>-presenter.mjs`, экспорт —
  `<useCase>Presenter` (например, `convert-currency-use-case.mjs` →
  `convert-currency-presenter.mjs` / `convertCurrencyPresenter`,
  `show-weather-use-case.mjs` → `show-weather-presenter.mjs` /
  `showWeatherPresenter`); один use case — один presenter;
- Hono-объекты настраиваются цепочкой в том же выражении:
  `new Hono().route(...).notFound(...)`, `new Hono().post(...)`;
- исключение — `src/index.mjs`: это скрипт-точка входа, он ничего
  не экспортирует;
- отступ 4 пробела, комментарии на русском, LF, UTF-8 без BOM;
- секреты импортируются только адаптерами и (пока) вебхук-роутером.

## История решений (чтобы не откатывать назад)

- polling заменён на вебхук; `getUpdates` удалён из адаптера как мёртвый код;
- команды сведены к `/start`, `/convert`, `/weather`; эхо и `/help`
  удалены;
- `/convert` принимает `<сумма> <из> <в>` и конвертирует в любую валюту,
  а не только в USD; старый формат `[сумма] <валюта> → USD` отменён;
- суммы и курсы форматируются в `en-US`: точка в дроби, запятые в тысячах,
  дата курса — `YYYY-MM-DD`, как в ТЗ;
- погода переведена с wttr.in на WeatherAPI.com: `lang=ru`, ключ
  `WEATHER_API_KEY`, `null` для `400` + `1006`;
- ответ по умолчанию заменил эхо: обязательная фраза и список `/convert`,
  `/weather`, `/joke` и `/dog` без `/start`;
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
  не должны закреплять этот импорт как постоянный;
- по ТЗ `docs/specs/03-joke.md` возвращена команда `/joke [категория]`:
  JokeAPI без ключа, `safe-mode`, без категории — `Any`, шутка показывается
  как есть; одно- и двухчастные шутки оформляет `showJokePresenter`;
- `jokeApiClient` отличает «нет шуток» (`400` + `error: true`) от сбоя
  сервиса (прочие ошибки → `Error` → fallback), чтобы не путать
  пользовательскую ситуацию с недоступностью JokeAPI;
- по ТЗ `docs/specs/04-dog.md` добавлена команда `/dog`: Dog CEO без ключа,
  случайное фото картинкой через `sendPhoto`, без подписи; слова после
  команды игнорируются; сбой сервиса и отказ Telegram дают текст из
  `showDogPresenter`, а не `500`;
- у Dog CEO нет пользовательского случая «нет фото»: любой сбой сервиса —
  `Error` → fallback-текст, в отличие от «нет шуток» у JokeAPI.
