# C4-диаграммы Telegram-бота

Набор диаграмм в формате [PlantUML](https://plantuml.com/) с библиотекой
[C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML). Описывают
архитектуру бота по ТЗ `docs/specs/01-currency-exchange.md`,
`docs/specs/02-weather.md`, `docs/specs/03-joke.md`,
`docs/specs/04-dog.md`, сценариям `docs/use-cases/user/` и реализации
в `src/`: команды `/start`, `/convert`, `/weather`, `/joke`, `/dog`
и ответ по умолчанию. Текущая реализация совпадает с целевым
состоянием по ТЗ.

L3 разбит на отдельные диаграммы по сценариям, чтобы не перегружать одну
схему всеми стрелками и адаптерами. `/start` и ответ по умолчанию
объединены в одну диаграмму: у них мало логики и общий путь до Telegram.
`/convert`, `/weather`, `/joke` и `/dog` показаны отдельно, каждая
со своим адаптером внешнего сервиса.
Deployment разбит на две диаграммы: локальная разработка через публичный
HTTPS-туннель и production на Render.com, где туннель не нужен.

| Файл | Уровень C4 | Что показывает | Источник |
| --- | --- | --- | --- |
| [`01-context.puml`](01-context.puml) | L1 — контекст | Пользователь, бот с валютой, погодой, шутками и фото собак, Telegram Bot API, Frankfurter, WeatherAPI.com, JokeAPI и Dog CEO | FR-1…FR-4 ТЗ `01`…`04` |
| [`02-container.puml`](02-container.puml) | L2 — контейнеры | Hono-приложение в одном процессе, внешние сервисы (включая JokeAPI и Dog CEO), публичный HTTPS-вход (Render.com или локальный туннель) и конфигурация | все четыре ТЗ |
| [`03-component-start-message-default-reply.puml`](03-component-start-message-default-reply.puml) | L3 — `/start` и ответ по умолчанию | Общий путь вебхука и два простых сценария: `startMessageUseCase` → `startMessagePresenter` и `defaultReplyUseCase` → `defaultReplyPresenter` → Telegram; в текстах уже есть `/joke` и `/dog` | `docs/specs`, `uc-start-message.puml`, `uc-default-reply.puml`, `03-joke.md` FR-3 и FR-4, `04-dog.md` FR-3 и FR-4 |
| [`03-component-convert-currency.puml`](03-component-convert-currency.puml) | L3 — `/convert` | Путь команды `/convert`: вебхук → роутер → `convertCurrencyUseCase` → Frankfurter + `convertCurrencyPresenter` → Telegram | `docs/specs`, `uc-convert-currency.puml` |
| [`03-component-show-weather.puml`](03-component-show-weather.puml) | L3 — `/weather` | Путь команды `/weather`: вебхук → роутер → `showWeatherUseCase` → WeatherAPI.com + `showWeatherPresenter` → Telegram | `docs/specs`, `uc-show-weather.puml` |
| [`03-component-show-joke.puml`](03-component-show-joke.puml) | L3 — `/joke` | Путь команды `/joke`: вебхук → роутер → `showJokeUseCase` → JokeAPI + `showJokePresenter` → Telegram; одно- и двухчастные шутки, безопасный режим, ошибки категории и сервиса | `docs/specs/03-joke.md` FR-2, `uc-show-joke.puml` |
| [`03-component-show-dog.puml`](03-component-show-dog.puml) | L3 — `/dog` | Путь команды `/dog`: вебхук → роутер → `showDogUseCase` → Dog CEO + `showDogPresenter` → Telegram `sendPhoto`; фото картинкой без подписи, сбои сервиса и отправки | `docs/specs/04-dog.md` FR-2, `uc-show-dog.puml` |
| [`04-deployment-local.puml`](04-deployment-local.puml) | Deployment — локальная разработка | Устройство пользователя, облако Telegram, публичный HTTPS-туннель, машина разработчика с процессом Node.js на порту 3002, локальные `.env`/`.env.local`, сервисы Frankfurter, WeatherAPI.com, JokeAPI и Dog CEO | все четыре ТЗ, NFR-2 |
| [`04-deployment-production.puml`](04-deployment-production.puml) | Deployment — production | Устройство пользователя, облако Telegram, Render.com Web Service с процессом Node.js, Render Secret File и Environment Variables, сервисы Frankfurter, WeatherAPI.com, JokeAPI и Dog CEO | все четыре ТЗ, NFR-2, `render.yaml` |

## Что заложено в диаграммы

- Команды: `/start`, `/convert <сумма> <из> <в>`, `/weather <город>`,
  `/joke [категория]`, `/dog`. Эха и `/help` нет.
- Любое сообщение вне пяти команд (включая неизвестную команду и стикер)
  получает ответ по умолчанию: «Рад буду помочь, выбери команду:» и список
  из четырёх команд — без строки `/start`.
- `/dog` присылает одно случайное фото собаки из Dog CEO картинкой,
  без подписи и без текстовой ссылки. Слова после команды игнорируются,
  каждый запрос получает новое фото. Сбой сервиса даёт
  «Сервис с фото собак сейчас недоступен, попробуй позже», отказ Telegram
  принять картинку — «Не получилось отправить фото, попробуй ещё раз».
- `/joke` берёт шутку из JokeAPI в безопасном режиме (`safe-mode`):
  без категории — из любой (`Any`), с категорией — из указанной.
  Категория — одно слово, регистр не важен; лишние слова после неё —
  неверный формат. Текст показывается как есть, на английском.
- Шутка из одной части показывается текстом, из двух — завязкой,
  пустой строкой и развязкой. Неизвестная категория и категория без
  безопасных шуток дают «Не нашёл шуток в категории …» и подсказку формата,
  сбой сервиса — «Сервис шуток сейчас недоступен, попробуй позже».
- `/start` и ответ по умолчанию упоминают `/joke` и `/dog`: приветствие
  добавляет «и присылать фото собак» и примеры `/joke programming` и `/dog`,
  список команд — строки о шутках и фото собак.
- `/convert` пересчитывает из одной валюты в другую (`/convert 100 USD EUR`),
  а не только в USD.
- `/start` обращается к пользователю по имени из профиля Telegram.
- Погода берётся из WeatherAPI.com (`current.json`, `lang=ru`) с персональным
  API-ключом; описание приходит уже на русском.
- Секреты (`BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `WEATHER_API_KEY`)
  и `PUBLIC_URL` читаются из окружения; `src/config.mjs` собирает их в объект
  `config` и проверяет наличие значений. Шаблон — `.env.example`.
  `PORT` тоже читается из окружения. Frankfurter, JokeAPI и Dog CEO
  ключа не требуют.
- Отредактированные сообщения и прочие апдейты без нового сообщения
  игнорируются (`200 {}`), а сообщение без текста уходит в ответ по умолчанию.
- Валидация входных данных команд выполняется в use case
  (`validateRequest`), а не в Presentation.
- Тексты ответов всех команд формируют presenters в Presentation;
  use cases импортируют их и отправляют готовый текст.
- Один процесс Node.js, вебхук вместо polling, без БД и очередей.
- Локальная разработка: процесс на машине разработчика, `PUBLIC_URL`
  указывает на публичный HTTPS-туннель (ngrok или localhost.run,
  `npm run tunnel`), секреты — в `.env`/`.env.local`, которые не коммитятся.
- Production: Render.com Web Service (`cat-crm-bot`, Node.js 24), TLS
  и `PORT` предоставляет Render, сборка — `pnpm install --frozen-lockfile`,
  запуск — `node --env-file=/etc/secrets/.env src/index.mjs`, секреты —
  Render Secret File и Environment Variables, настройка — `render.yaml`.
- Направление зависимостей — Presentation → Application → Adapters.
  Осознанное исключение: все use cases импортируют свои presenters
  из Presentation.

## Состояние реализации

Таблица отражает текущий `src/`: все пять команд и ответ по умолчанию
реализованы.

| Требование | Где реализовано |
| --- | --- |
| `/start`, `/convert`, `/weather`, `/joke`, `/dog` и ответ по умолчанию | `src/presentation/telegram-messages-router.mjs`, `src/application/` |
| `/joke [категория]` через JokeAPI | `src/application/show-joke-use-case.mjs`, `src/adapters/joke-api-client.mjs`, `src/presentation/show-joke-presenter.mjs` |
| `/dog` через Dog CEO | `src/application/show-dog-use-case.mjs`, `src/adapters/dog-api-client.mjs`, `src/presentation/show-dog-presenter.mjs`, `sendPhoto` в `src/adapters/telegram-api-client.mjs` |
| Разбор команд и аргументов без валидации значений | `src/presentation/telegram-messages-router.mjs` |
| Валидация `/convert`, `/weather` и `/joke` | `convertCurrencyUseCase.validateRequest`, `showWeatherUseCase.validateRequest`, `showJokeUseCase.validateRequest` |
| Тексты `/convert` | `src/presentation/convert-currency-presenter.mjs` |
| Тексты `/weather` | `src/presentation/show-weather-presenter.mjs` |
| Тексты `/joke` | `src/presentation/show-joke-presenter.mjs` |
| Тексты `/start` | `src/presentation/start-message-presenter.mjs` |
| Текст ответа по умолчанию | `src/presentation/default-reply-presenter.mjs` |
| `/convert <сумма> <из> <в>` через Frankfurter | `src/application/convert-currency-use-case.mjs`, `src/adapters/frankfurter-api-client.mjs` |
| `/weather` через WeatherAPI.com, `lang=ru` | `src/application/show-weather-use-case.mjs`, `src/adapters/weather-api-client.mjs` |
| Правки и прочие апдейты без нового сообщения игнорируются | `src/presentation/telegram-webhook-router.mjs` |
| Ответ по умолчанию на сообщение без текста | `src/presentation/telegram-messages-router.mjs` |
| Секреты в окружении, в git только шаблон | `.env.example`, `.gitignore` |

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
| `/start` с обращением по имени и примерами `/convert`, `/weather`, `/joke`, `/dog` | `docs/specs/01-currency-exchange.md` FR-2, `docs/specs/02-weather.md` FR-3, `docs/specs/03-joke.md` FR-3, `docs/specs/04-dog.md` FR-3, `docs/use-cases/user/uc-start-message.puml` |
| `/convert <сумма> <из> <в>`, результат, курс и дата | `docs/specs/01-currency-exchange.md` FR-3, `docs/use-cases/user/uc-convert-currency.puml` |
| `/weather <город>`, WeatherAPI.com, `lang=ru` | `docs/specs/02-weather.md` FR-2 и раздел интеграции, `docs/use-cases/user/uc-show-weather.puml` |
| `/joke [категория]`, JokeAPI, `safe-mode`, одно- и двухчастные шутки | `docs/specs/03-joke.md` FR-2 и раздел интеграции, `docs/use-cases/user/uc-show-joke.puml` |
| Ошибки `/joke`: неверный формат, неизвестная категория, сбой сервиса | `docs/specs/03-joke.md` FR-2, AC-6…AC-8, NFR-2 |
| `/dog`, Dog CEO, фото картинкой без подписи, случайное фото на запрос | `docs/specs/04-dog.md` FR-2 и раздел 6 «Интеграция с сервисом фото», `docs/use-cases/user/uc-show-dog.puml` |
| Ошибки `/dog`: сбой Dog CEO и отказ Telegram отправить картинку | `docs/specs/04-dog.md` FR-2, AC-5 и AC-6, NFR-2, `docs/use-cases/user/uc-show-dog.puml` |
| Ответ по умолчанию со списком `/convert`, `/weather`, `/joke` и `/dog` | `docs/specs/02-weather.md` FR-4, `docs/specs/03-joke.md` FR-4, `docs/specs/04-dog.md` FR-4, `docs/use-cases/user/uc-default-reply.puml` |
| Игнорирование `edited_message` и прочих апдейтов без нового сообщения | `docs/specs/01-currency-exchange.md` FR-1.4 |
| Ответ по умолчанию на сообщение без текста | `docs/specs/01-currency-exchange.md` AC-4 |
| Секреты вне репозитория, в репозитории только заглушки | `docs/specs/01-currency-exchange.md` NFR-2, `docs/specs/02-weather.md` NFR-2, `docs/specs/03-joke.md` NFR-2, `docs/specs/04-dog.md` NFR-2 |

Имена файлов компонентов в `03-component-*.puml` совпадают с раскладкой
по слоям в `src/` (`presentation/`, `application/`, `adapters/`),
включая `/joke`: `show-joke-use-case.mjs`, `joke-api-client.mjs`,
`show-joke-presenter.mjs`, и `/dog`: `show-dog-use-case.mjs`,
`dog-api-client.mjs`, `show-dog-presenter.mjs`.
На каждой L3-диаграмме показан только путь своего сценария; на
объединённой диаграмме — два простых сценария. Общие `index.mjs`
и конфигурация остаются на L2 и двух deployment-диаграммах.

### Имена use case: код и документы

Имена файлов в `docs/use-cases/user/` повторяют имя use case из
application-слоя, а `@startuml` — то же имя в CamelCase:

| Use case (application) | Документ |
| --- | --- |
| `start-message-use-case.mjs` | [`uc-start-message.puml`](../use-cases/user/uc-start-message.puml) |
| `convert-currency-use-case.mjs` | [`uc-convert-currency.puml`](../use-cases/user/uc-convert-currency.puml) |
| `show-weather-use-case.mjs` | [`uc-show-weather.puml`](../use-cases/user/uc-show-weather.puml) |
| `default-reply-use-case.mjs` | [`uc-default-reply.puml`](../use-cases/user/uc-default-reply.puml) |
| `show-joke-use-case.mjs` | [`uc-show-joke.puml`](../use-cases/user/uc-show-joke.puml) |
| `show-dog-use-case.mjs` | [`uc-show-dog.puml`](../use-cases/user/uc-show-dog.puml) |

Для `/joke` документ сценария добавлен по ТЗ `docs/specs/03-joke.md`
и совпадает с реализацией в `src/`. Для `/dog` документ сценария
добавлен по ТЗ `docs/specs/04-dog.md` и совпадает с реализацией.

### Presenters

| Use case | Presenter |
| --- | --- |
| `start-message-use-case.mjs` | `src/presentation/start-message-presenter.mjs` |
| `convert-currency-use-case.mjs` | `src/presentation/convert-currency-presenter.mjs` |
| `show-weather-use-case.mjs` | `src/presentation/show-weather-presenter.mjs` |
| `default-reply-use-case.mjs` | `src/presentation/default-reply-presenter.mjs` |
| `show-joke-use-case.mjs` | `src/presentation/show-joke-presenter.mjs` |
| `show-dog-use-case.mjs` | `src/presentation/show-dog-presenter.mjs` |

Use case вызывает presenter перед `sendMessage` (для `/dog` — перед
`sendPhoto`); presenter только формирует текст и не знает про Telegram API.
