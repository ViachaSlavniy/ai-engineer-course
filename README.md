# Telegram-бот: конвертер валют и погода

Hono-приложение на Node.js 22+, принимающее апдейты Telegram по вебхуку.
Бот умеет:

- `/start` — приветствие с обращением по имени и примерами команд;
- `/convert <сумма> <из валюты> <в валюту>` — пересчёт по курсу Frankfurter;
- `/weather <город>` — текущая погода по данным WeatherAPI.com;
- на любое другое сообщение отвечает «Рад буду помочь, выбери команду:»
  и списком доступных команд.

## Запуск

1. Скопируйте шаблон секретов и заполните значения:

   ```bash
   cp token.example.mjs token.mjs
   ```

   В `token.mjs` нужны `BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` и
   `WEATHER_API_KEY`. Файл `token.mjs` находится в `.gitignore` и в
   репозиторий не попадает.

2. Установите зависимости и запустите:

   ```bash
   npm install
   npm run dev
   ```

3. Приложение слушает порт `3002` (можно переопределить через `PORT`).
   Адрес публичного HTTPS-туннеля задайте через `WEBHOOK_URL`, например:

   ```bash
   WEBHOOK_URL=https://example.ngrok.app npm start
   ```

   В PowerShell:

   ```powershell
   $env:WEBHOOK_URL = "https://example.ngrok.app"
   npm start
   ```

   При старте бот зарегистрирует вебхук на
   `<WEBHOOK_URL>/telegram/webhook`. Без `WEBHOOK_URL` используется
   плейсхолдер «АДРЕС_ТУННЕЛЯ», и регистрация не сработает.
