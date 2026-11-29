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

    // Telegram присылает либо новое сообщение (message), либо правку
    // предыдущего (edited_message). Для бота это один и тот же текст,
    // поэтому дальше работает обычный диспетчер команд.
    const message = update.message ?? update.edited_message;

    // Остальные типы апдейтов (channel_post, edited_channel_post и т.п.)
    // нам не нужны: подтверждаем доставку и молча их пропускаем,
    // чтобы Telegram не повторял запрос бесконечно.
    if (message?.chat?.id === undefined) {
        return c.json({});
    }

    await telegramMessagesRouter.route({
        chatId: message.chat.id,
        text: message.text,
    });

    return c.json({});
});
