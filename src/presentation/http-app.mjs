import { Hono } from "hono";
import { telegramWebhookRouter } from "./telegram-webhook-router.mjs";

// Один объект на файл: приложение и его настройка — в одной цепочке.
export const httpApp = new Hono()
    .get("/health", (c) => c.json({ status: "ok" }))
    .route("/telegram", telegramWebhookRouter)
    .notFound((c) => c.json({ message: "Not Found ☕️", code: "404" }, 404));
