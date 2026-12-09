import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { defaultReplyPresenter } from "../presentation/default-reply-presenter.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Default reply use case
// Сценарий ответа на любое сообщение, не являющееся командой:
// обязательная фраза «Рад буду помочь» и список доступных команд.
// Текст собирает defaultReplyPresenter из Presentation.
// /start в списке не повторяется: приветствие уже было при первом обращении.
// ---------------------------------------------------------------------

export const defaultReplyUseCase = {
    async execute({ chatId }) {
        if (chatId === undefined || chatId === null) return null;

        // Ошибку не гасим: вебхук вернёт 500, и Telegram повторит доставку.
        await telegramApiClient.sendMessage(
            chatId,
            defaultReplyPresenter.buildCommandsText(),
        );

        return null;
    },
};
