import { convertCurrencyUseCase } from "../application/convert-currency-use-case.mjs";
import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";
import { showCommandsUseCase } from "../application/show-commands-use-case.mjs";
import { showJokeUseCase } from "../application/show-joke-use-case.mjs";
import { showWeatherUseCase } from "../application/show-weather-use-case.mjs";
import { startMessageUseCase } from "../application/start-message-use-case.mjs";

// ---------------------------------------------------------------------
// PRESENTATION: Telegram messages router
// Разбирает текст сообщения и выбирает use case по команде.
// /start -> приветствие, /joke [категория] -> шутка,
// /weather [город] -> погода, /convert [сумма] <из> <в> -> конвертация,
// /help -> список команд, остальной текст -> эхо.
// ---------------------------------------------------------------------

export const telegramMessagesRouter = {
    // Все команды бота в одном месте: добавили команду — добавили сюда
    // и ветку в switch ниже.
    commands: {
        start: "/start",
        joke: "/joke",
        weather: "/weather",
        convert: "/convert",
        help: "/help",
    },

    async route({ chatId, text }) {
        if (typeof text !== "string") return null;

        // В группах команда может приходить как /start@bot_name.
        // Аргументы после команды передаём как есть: /joke Pun -> "Pun".
        const [rawCommand, ...args] = text.trim().split(/\s+/);
        const command = rawCommand.split("@")[0].toLowerCase();

        switch (command) {
            case this.commands.start:
                return startMessageUseCase.execute({ chatId });
            case this.commands.joke:
                return showJokeUseCase.execute({ chatId, category: args[0] });
            case this.commands.weather:
                // Город может быть из нескольких слов: /weather New York.
                return showWeatherUseCase.execute({
                    chatId,
                    city: args.join(" "),
                });
            case this.commands.convert:
                // Разбор «100 USD RUB» — забота use case, роутер отдаёт токены.
                return convertCurrencyUseCase.execute({ chatId, args });
            case this.commands.help:
                return showCommandsUseCase.execute({ chatId });
            default:
                // Любой другой текст, включая неизвестные команды, уходит в эхо.
                return echoMessageUseCase.execute({ chatId, text });
        }
    },
};
