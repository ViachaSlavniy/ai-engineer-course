import {Hono} from "hono";
import {TELEGRAM_WEBHOOK_SECRET} from "../../token.mjs";
import {telegramMessagesRouter} from "./telegram-messages-router.mjs";

// Один объект на файл: роутер и его маршрут — в одной цепочке.
// В составе httpApp этот путь смонтирован под /telegram,
// то есть принимает POST /telegram/webhook.
export const telegramWebhookRouter = new Hono().post("/webhook", async (c) => {
    if (c.req.header("X-Telegram-Bot-Api-Secret-Token") !== TELEGRAM_WEBHOOK_SECRET) {
        return c.json({message: "Unauthorized"}, 401);
    }

    const update = await c.req.json();

    await telegramMessagesRouter.route({
        chatId: update.message.chat.id,
        text: update.message.text,
    });

    return c.json({});
});
