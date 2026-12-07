import { serve } from "@hono/node-server";
import { httpApp } from "./presentation/http-app.mjs";
import { telegramApiClient } from "./adapters/telegram-api-client.mjs";
import { config } from "./config.mjs";

const PORT = Number(process.env.PORT ?? 3002);

serve({ fetch: httpApp.fetch, port: PORT }, async (info) => {
    console.log(`Server is running on http://localhost:${info.port}`);

    // Адрес туннеля задаётся при запуске через PUBLIC_URL;
    // путь /telegram/webhook добавляется здесь.
    const webhookBaseUrl = config.publicUrl.replace(/\/$/, "");
    const webhookUrl = `${webhookBaseUrl}/telegram/webhook`;
    const result = await telegramApiClient.setWebhook(webhookUrl);

    console.log("setWebhook:", result);
});
