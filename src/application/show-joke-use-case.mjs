import { jokeApiClient } from "../adapters/joke-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show joke use case
// Сценарий команды /joke: получить случайную шутку и отправить её в чат.
// Отправка идёт сразу, без задержки: это ответ на команду, а не эхо.
// ---------------------------------------------------------------------

// Если внешний API не ответил, пользователь всё равно получает ответ:
// без шутки, но с понятным текстом вместо 500 и молчания.
const FALLBACK_TEXT =
    "Не получилось достать шутку 😔 Сервис шуток сейчас недоступен, " +
    "попробуй ещё раз чуть позже.";

export const showJokeUseCase = {
    fallbackText: FALLBACK_TEXT,

    async execute({ chatId }) {
        if (chatId === undefined || chatId === null) return null;

        let text = FALLBACK_TEXT;

        try {
            const joke = await jokeApiClient.getRandomJoke();

            // Пустой ответ считаем таким же сбоем, как ошибку сети.
            if (joke.text) text = joke.text;
        } catch {
            // Сбой jokeapi.dev не гасим молча в пустоту: ниже уйдёт заглушка.
            // Диагностики пока нет — в слоях нет logger, это известное расхождение.
        }

        // Ошибку отправки в Telegram не гасим: вебхук вернёт 500,
        // и Telegram повторит доставку.
        await telegramApiClient.sendMessage(chatId, text);

        return null;
    },
};
