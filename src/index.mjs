import {serve} from "@hono/node-server";
import {httpApp} from "./presentation/http-app.mjs";
import {telegramApiClient} from "./adapters/telegram-api-client.mjs";

const PORT = Number(process.env.PORT ?? 3002);

serve({fetch: httpApp.fetch, port: PORT}, async (info) => {
  console.log(`Server is running on http://localhost:${info.port}`);

  const webhookUrl = "https://ede60b74246845.app.lhr.life" + "/telegram/webhook";
  const result = await telegramApiClient.setWebhook(webhookUrl)
  console.log("setWebhook:", result);
});