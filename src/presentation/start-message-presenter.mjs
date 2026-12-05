// ---------------------------------------------------------------------
// PRESENTATION: Start message presenter
// Собирает приветствие с обращением по имени.
// Ничего не отправляет и не знает про Telegram API.
// ---------------------------------------------------------------------

export const startMessagePresenter = {
    buildGreetingText(userName) {
        const name = typeof userName === "string" ? userName.trim() : "";
        const greetingText =
            "Я умею конвертировать валюты и показывать погоду.";
        const greeting = name
            ? `👋 Привет, ${name}! ${greetingText}`
            : `👋 Привет! ${greetingText}`;

        return [
            greeting,
            "Попробуй, например:",
            "/convert 100 USD EUR",
            "/weather Минск",
        ].join("\n");
    },
};
