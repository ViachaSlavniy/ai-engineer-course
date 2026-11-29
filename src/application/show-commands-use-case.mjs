import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show commands use case
// Сценарий команды /help: отправляет список доступных команд бота.
// Отправка идёт сразу, без задержки: это ответ на команду, а не эхо.
// ---------------------------------------------------------------------

// Единственное место, где перечислены команды бота: добавили команду —
// дописали строку здесь, и она сразу попадёт в ответ на /help.
const COMMANDS_TEXT = [
    "Доступные команды:",
    "",
    "/start — приветствие",
    "/joke — случайная шутка",
    "/help — список команд",
].join("\n");

export const showCommandsUseCase = {
    async execute({ chatId }) {
        if (chatId === undefined || chatId === null) return null;

        // Ошибку не гасим: вебхук вернёт 500, и Telegram повторит доставку.
        await telegramApiClient.sendMessage(chatId, COMMANDS_TEXT);

        return null;
    },
};
