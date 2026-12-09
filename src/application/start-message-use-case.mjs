import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { startMessagePresenter } from "../presentation/start-message-presenter.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Start message use case
// Сценарий команды /start: приветствие с обращением по имени.
// Текст собирает startMessagePresenter из Presentation.
// Отправка идёт сразу, без задержки: это ответ на команду.
// ---------------------------------------------------------------------

export const startMessageUseCase = {
    async execute({ chatId, userName }) {
        if (chatId === undefined || chatId === null) return null;

        // Ошибку не гасим: вебхук вернёт 500, и Telegram повторит доставку.
        await telegramApiClient.sendMessage(
            chatId,
            startMessagePresenter.buildGreetingText(userName),
        );

        return null;
    },
};
