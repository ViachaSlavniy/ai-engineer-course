import { Hono } from "hono";
import { TELEGRAM_WEBHOOK_SECRET } from "../../token.mjs";
import { telegramMessagesRouter } from "./telegram-messages-router.mjs";

// Один объект на файл: роутер и его маршрут — в одной цепочке.
// В составе httpApp этот путь смонтирован под /telegram,
// то есть принимает POST /telegram/webhook.
export const telegramWebhookRouter = new Hono().post("/webhook", async (c) => {
    if (
        c.req.header("X-Telegram-Bot-Api-Secret-Token") !==
        TELEGRAM_WEBHOOK_SECRET
    ) {
        return c.json({ message: "Unauthorized" }, 401);
    }

    const update = await c.req.json();

    // Обрабатываем только новое сообщение. Правки (edited_message)
    // и прочие апдейты без нового сообщения подтверждаем и пропускаем:
    // пользователю на них отвечать не нужно.
    const message = update?.message;

    if (message?.chat?.id === undefined) {
        return c.json({});
    }

    await telegramMessagesRouter.route({
        chatId: message.chat.id,
        text: message.text,
        userName: message.from?.first_name,
    });

    return c.json({});
});
