const env = {
    BOT_TOKEN: process.env.BOT_TOKEN,
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
    WEATHER_API_KEY: process.env.WEATHER_API_KEY,
    PUBLIC_URL: process.env.PUBLIC_URL,
};

const missingVariables = [];

for (const [name, value] of Object.entries(env)) {
    const normalized = value?.trim();

    if (!normalized) {
        missingVariables.push(name);
        continue;
    }

    env[name] = normalized;
}

if (missingVariables.length > 0) {
    throw new Error(
        `Не заданы переменные окружения: ${missingVariables.join(", ")}`,
    );
}

const config = {
    botToken: env.BOT_TOKEN,
    telegramWebhookSecret: env.TELEGRAM_WEBHOOK_SECRET,
    weatherApiKey: env.WEATHER_API_KEY,
    publicUrl: env.PUBLIC_URL,
};

export { config };
