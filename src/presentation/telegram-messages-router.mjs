import { convertCurrencyUseCase } from "../application/convert-currency-use-case.mjs";
import { defaultReplyUseCase } from "../application/default-reply-use-case.mjs";
import { showDogUseCase } from "../application/show-dog-use-case.mjs";
import { showJokeUseCase } from "../application/show-joke-use-case.mjs";
import { showWeatherUseCase } from "../application/show-weather-use-case.mjs";
import { startMessageUseCase } from "../application/start-message-use-case.mjs";

// ---------------------------------------------------------------------
// PRESENTATION: Telegram messages router
// Разбирает текст сообщения и выбирает use case по команде.
// /start -> приветствие, /convert <сумма> <из> <в> -> конвертация,
// /weather <город> -> погода, /joke [категория] -> шутка,
// /dog -> фото собаки, всё остальное -> ответ по умолчанию.
// ---------------------------------------------------------------------

export const telegramMessagesRouter = {
    // Все команды бота в одном месте: добавили команду — добавили сюда
    // и ветку в switch ниже.
    commands: {
        start: "/start",
        convert: "/convert",
        weather: "/weather",
        joke: "/joke",
        dog: "/dog",
    },

    // Приводит аргументы /convert к полям; валидация — в use case.
    parseConvertArgs(args) {
        return {
            amount: String(args[0] ?? "").trim().replace(",", "."),
            from: String(args[1] ?? "").toUpperCase(),
            to: String(args[2] ?? "").toUpperCase(),
            argsCount: args.length,
        };
    },

    // Город — весь хвост команды; пустую строку проверяет use case.
    parseWeatherCity(args) {
        return args.join(" ").trim();
    },

    // Категория — необязательное одно слово; количество аргументов
    // проверяет use case.
    parseJokeArgs(args) {
        return {
            category: String(args[0] ?? "").trim(),
            argsCount: args.length,
        };
    },

    async route({ chatId, text, userName }) {
        // Сообщение без текста (стикер, фото) тоже получает ответ —
        // поэтому здесь не выходим, а уходим в default.
        const normalized = typeof text === "string" ? text.trim() : "";
        const [rawCommand, ...args] = normalized.split(/\s+/);

        // В группах команда может приходить как /start@bot_name;
        // регистр команды не важен.
        const command = rawCommand.split("@")[0].toLowerCase();

        switch (command) {
            case this.commands.start:
                return startMessageUseCase.execute({ chatId, userName });
            case this.commands.convert:
                // Роутер разбирает поля, проверяет их use case.
                return convertCurrencyUseCase.execute({
                    chatId,
                    ...this.parseConvertArgs(args),
                });
            case this.commands.weather:
                // Город может быть из нескольких слов: /weather New York.
                // Пустой город проверяет use case.
                return showWeatherUseCase.execute({
                    chatId,
                    city: this.parseWeatherCity(args),
                });
            case this.commands.joke:
                // Категория необязательна, лишние слова проверяет use case.
                return showJokeUseCase.execute({
                    chatId,
                    ...this.parseJokeArgs(args),
                });
            case this.commands.dog:
                // Слова после команды игнорируются:
                // use case нужен только chatId.
                return showDogUseCase.execute({ chatId });
            default:
                // Обычный текст, неизвестная команда и сообщения без текста.
                return defaultReplyUseCase.execute({ chatId });
        }
    },
};
