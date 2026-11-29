import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Echo message use case
// Сценарий "ответить на сообщение": решает, что и кому отправить,
// и сам отправляет через порт telegramApiClient.
// ---------------------------------------------------------------------

export const echoMessageUseCase = {
    // Задержка ответа: сообщение уходит через 5 секунд после получения.
    replyDelayMs: 5000,

    // Эхо с задержкой: на текст отвечаем тем же текстом в тот же чат.
    // Отправка планируется таймером, чтобы опрос не блокировался на 5 секунд.
    // Если текста нет (стикер, фото и т.п.) - ответа нет, возвращаем null.
    execute({ chatId, text }) {
        if (!text) return null;

        setTimeout(() => {
            telegramApiClient.sendMessage(chatId, text).catch(() => {});
        }, this.replyDelayMs);

        return null;
    },
};