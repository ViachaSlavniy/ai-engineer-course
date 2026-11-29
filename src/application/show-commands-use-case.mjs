import { jokeApiClient } from "../adapters/joke-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show commands use case
// Сценарий команды /help: отправляет список доступных команд бота.
// Отправка идёт сразу, без задержки: это ответ на команду, а не эхо.
// ---------------------------------------------------------------------

export const showCommandsUseCase = {
    // Единственное место, где перечислены команды бота: добавили команду —
    // дописали строку здесь, и она сразу попадёт в ответ на /help.
    // Категории не дублируем: берём их из адаптера, он знает контракт API.
    commandsText: [
        "Доступные команды:",
        "",
        "/start — приветствие",
        "/joke [категория] — случайная шутка",
        "/weather [город] — погода сейчас",
        "/convert [сумма] USD RUB — конвертация валюты",
        "/help — список команд",
        "",
        `Категории шуток: ${jokeApiClient.categories.join(", ")}`,
        "Например: /joke Pun",
    ].join("\n"),

    async execute({ chatId }) {
        if (chatId === undefined || chatId === null) return null;

        // Ошибку не гасим: вебхук вернёт 500, и Telegram повторит доставку.
        await telegramApiClient.sendMessage(chatId, this.commandsText);

        return null;
    },
};
