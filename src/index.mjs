import { serve } from "@hono/node-server";
import { httpApp } from "./presentation/http-app.mjs";
import { telegramApiClient } from "./adapters/telegram-api-client.mjs";

const PORT = Number(process.env.PORT ?? 3002);

serve({ fetch: httpApp.fetch, port: PORT }, async (info) => {
    console.log(`Server is running on http://localhost:${info.port}`);

    // Адрес туннеля задаётся при запуске через WEBHOOK_URL;
    // путь /telegram/webhook добавляется здесь.
    const webhookBaseUrl = (
        process.env.WEBHOOK_URL ?? "https://7e8647d6e58a88.app.lhr.life"
    ).replace(/\/$/, "");
    const webhookUrl = `${webhookBaseUrl}/telegram/webhook`;
    const result = await telegramApiClient.setWebhook(webhookUrl);

    console.log("setWebhook:", result);
});
