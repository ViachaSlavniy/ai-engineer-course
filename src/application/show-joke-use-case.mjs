import { jokeApiClient } from "../adapters/joke-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { showJokePresenter } from "../presentation/show-joke-presenter.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show joke use case
// Сценарий команды /joke [категория]: случайная безопасная шутка.
// Роутер разбирает необязательную категорию, use case проверяет
// количество аргументов. Тексты собирает showJokePresenter.
// Шутка показывается как есть, без перевода.
// ---------------------------------------------------------------------

export const showJokeUseCase = {
    // Без chatId отправлять сообщение некуда — общая проверка для методов.
    isValidChatId(chatId) {
        return chatId !== undefined && chatId !== null;
    },

    // Валидирует /joke: категория необязательна, но если указана,
    // то должна быть одним словом. Возвращает запрос или null.
    validateRequest({ category, argsCount }) {
        if (argsCount === 0) return { category: null };

        if (argsCount !== 1) return null;

        const requestedCategory =
            typeof category === "string" ? category.trim() : "";

        if (requestedCategory === "") return null;

        return { category: requestedCategory };
    },

    async execute({ chatId, category, argsCount }) {
        if (!this.isValidChatId(chatId)) return null;

        const request = this.validateRequest({ category, argsCount });

        if (request === null) {
            await telegramApiClient.sendMessage(
                chatId,
                showJokePresenter.buildInvalidRequestText(),
            );

            return null;
        }

        let joke;

        try {
            joke = await jokeApiClient.getJoke(request.category);
        } catch {
            // Сбой сервиса шуток не превращаем в 500: отправляем заглушку.
            await telegramApiClient.sendMessage(
                chatId,
                showJokePresenter.buildFallbackText(),
            );

            return null;
        }

        // null от адаптера означает «для категории нет шуток».
        if (joke === null) {
            await telegramApiClient.sendMessage(
                chatId,
                showJokePresenter.buildNotFoundText(request.category),
            );

            return null;
        }

        await telegramApiClient.sendMessage(
            chatId,
            showJokePresenter.buildJokeText(joke),
        );

        return null;
    },
};
