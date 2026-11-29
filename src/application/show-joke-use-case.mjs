import { jokeApiClient } from "../adapters/joke-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show joke use case
// Сценарий команды /joke: получить случайную шутку и отправить её в чат.
// Категория приходит вторым словом команды: /joke Pun.
// Отправка идёт сразу, без задержки: это ответ на команду, а не эхо.
// ---------------------------------------------------------------------

export const showJokeUseCase = {
    // Если внешний API не ответил, пользователь всё равно получает ответ:
    // без шутки, но с понятным текстом вместо 500 и молчания.
    fallbackText:
        "Не получилось достать шутку 😔 Сервис шуток сейчас недоступен, " +
        "попробуй ещё раз чуть позже.",

    // Приводим ввод к канонической категории из списка адаптера.
    // Пустая категория и "any" — это "Any"; неизвестная даёт undefined.
    resolveCategory(rawCategory) {
        if (typeof rawCategory !== "string" || rawCategory.trim() === "") {
            return "Any";
        }

        const normalized = rawCategory.trim().toLowerCase();

        // Явное "any" — то же, что отсутствие категории.
        if (normalized === "any") return "Any";

        return jokeApiClient.categories.find(
            (name) => name.toLowerCase() === normalized,
        );
    },

    buildUnknownCategoryText(rawCategory) {
        return (
            `Шуток с категорией «${rawCategory.trim()}» нет. ` +
            `Доступные категории: ${jokeApiClient.categories.join(", ")}.`
        );
    },

    async execute({ chatId, category }) {
        if (chatId === undefined || chatId === null) return null;

        const resolvedCategory = this.resolveCategory(category);

        // Неизвестная категория: отвечаем сразу, внешний API не беспокоим.
        if (resolvedCategory === undefined) {
            await telegramApiClient.sendMessage(
                chatId,
                this.buildUnknownCategoryText(category),
            );

            return null;
        }

        let text = this.fallbackText;

        try {
            const joke = await jokeApiClient.getRandomJoke(resolvedCategory);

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
