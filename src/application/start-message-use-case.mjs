import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Start message use case
// Сценарий команды /start: приветствие пользователя.
// Отправка идёт сразу, без задержки: это ответ на команду, а не эхо.
// ---------------------------------------------------------------------

const GREETING_TEXT =
    "Привет! Я эхо-бот. Напиши любой текст — и я повторю его через 5 секунд. " +
    "А команда /joke пришлёт случайную шутку.";

export const startMessageUseCase = {
    async execute({ chatId }) {
        if (chatId === undefined || chatId === null) return null;

        // Ошибку не гасим: вебхук вернёт 500, и Telegram повторит доставку.
        await telegramApiClient.sendMessage(chatId, GREETING_TEXT);

        return null;
    },
};
