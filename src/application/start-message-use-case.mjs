import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Start message use case
// Сценарий команды /start: приветствие пользователя.
// Отправка идёт сразу, без задержки: это ответ на команду, а не эхо.
// ---------------------------------------------------------------------

export const startMessageUseCase = {
    // Каждая команда — с новой строки.
    greetingText: [
        "Привет! Я эхо-бот.",
        "Напиши любой текст — и я повторю его через 5 секунд.",
        "",
        "Доступные команды:",
        "/start — приветствие",
        "/joke [категория] — случайная шутка",
        "/weather [город] — погода сейчас",
        "/convert [сумма] USD RUB — конвертация валюты",
        "/help — список команд",
    ].join("\n"),

    async execute({ chatId }) {
        if (chatId === undefined || chatId === null) return null;

        // Ошибку не гасим: вебхук вернёт 500, и Telegram повторит доставку.
        await telegramApiClient.sendMessage(chatId, this.greetingText);

        return null;
    },
};
