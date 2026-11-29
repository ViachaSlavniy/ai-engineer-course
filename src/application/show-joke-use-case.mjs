import { jokeApiClient } from "../adapters/joke-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show joke use case
// Сценарий команды /joke: получить случайную шутку и отправить её в чат.
// Отправка идёт сразу, без задержки: это ответ на команду, а не эхо.
// ---------------------------------------------------------------------

export const showJokeUseCase = {
    async execute({ chatId }) {
        if (chatId === undefined || chatId === null) return null;

        const { text } = await jokeApiClient.getRandomJoke();

        // Ошибку не гасим: вебхук вернёт 500, и Telegram повторит доставку.
        await telegramApiClient.sendMessage(chatId, text);

        return null;
    },
};
