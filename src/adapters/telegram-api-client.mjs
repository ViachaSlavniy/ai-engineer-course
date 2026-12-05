import { BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET } from "../../token.mjs";

// ---------------------------------------------------------------------
// ADAPTER: Telegram API client
// Единственный, кто знает про HTTP, URL и формат ответов Telegram.
// Наружу отдаёт DTO, поэтому остальные слои не видят update.* и result.*.
// ---------------------------------------------------------------------

export const telegramApiClient = {
    baseUrl: `https://api.telegram.org/bot${BOT_TOKEN}`,

    async sendMessage(chatId, text) {
        const response = await fetch(`${this.baseUrl}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text,
            }),
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Telegram API: sendMessage - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        if (!data.ok) {
            throw new Error(
                `Telegram API: sendMessage - ${data.description} (HTTP ${response.status})`,
            );
        }

        return { messageId: data.result.message_id };
    },

    async setWebhook(webhookUrl) {
        if (!webhookUrl) {
            console.log(
                "Telegram webhook registration skipped: WEBHOOK_URL is not set",
            );
            return;
        }

        try {
            const response = await fetch(`${this.baseUrl}/setWebhook`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    url: webhookUrl,
                    secret_token: TELEGRAM_WEBHOOK_SECRET,
                }),
            });
            const data = await response.json();

            if (!data.ok) {
                console.error(
                    `Telegram webhook registration failed: ${data.description}`,
                );

                return;
            }

            console.log(`Telegram webhook registered: ${webhookUrl}`);

            return data;
        } catch (error) {
            console.error(
                `Telegram webhook registration failed: ${error.message}`,
            );
        }
    },
};
