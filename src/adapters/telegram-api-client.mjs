import { config } from "../config.mjs";

// ---------------------------------------------------------------------
// ADAPTER: Telegram API client
// Единственный, кто знает про HTTP, URL и формат ответов Telegram.
// Наружу отдаёт DTO, поэтому остальные слои не видят update.* и result.*.
// ---------------------------------------------------------------------

export const telegramApiClient = {
    baseUrl: `https://api.telegram.org/bot${config.botToken}`,

    // Таймаут HTTP-запросов, чтобы апдейт не ждал зависший Telegram бесконечно.
    requestTimeoutMs: 10_000,

    async sendMessage(chatId, text) {
        const response = await fetch(`${this.baseUrl}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text,
            }),
            signal: AbortSignal.timeout(this.requestTimeoutMs),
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

    async sendPhoto(chatId, photoUrl) {
        const response = await fetch(`${this.baseUrl}/sendPhoto`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                photo: photoUrl,
            }),
            signal: AbortSignal.timeout(this.requestTimeoutMs),
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Telegram API: sendPhoto - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        if (!data.ok) {
            throw new Error(
                `Telegram API: sendPhoto - ${data.description} (HTTP ${response.status})`,
            );
        }

        return { messageId: data.result.message_id };
    },

    async setWebhook(webhookUrl) {
        if (!webhookUrl) {
            console.log(
                "Telegram webhook registration skipped: PUBLIC_URL is not set",
            );
            return;
        }

        try {
            const response = await fetch(`${this.baseUrl}/setWebhook`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    url: webhookUrl,
                    secret_token: config.telegramWebhookSecret,
                }),
                signal: AbortSignal.timeout(this.requestTimeoutMs),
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
