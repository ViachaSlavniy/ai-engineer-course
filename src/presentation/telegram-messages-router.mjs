import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";
import { showCommandsUseCase } from "../application/show-commands-use-case.mjs";
import { showJokeUseCase } from "../application/show-joke-use-case.mjs";
import { startMessageUseCase } from "../application/start-message-use-case.mjs";

// ---------------------------------------------------------------------
// PRESENTATION: Telegram messages router
// Разбирает текст сообщения и выбирает use case по команде.
// /start -> приветствие, /joke [категория] -> шутка, /help -> список
// команд, остальной текст -> эхо.
// ---------------------------------------------------------------------

const START_COMMAND = "/start";
const JOKE_COMMAND = "/joke";
const HELP_COMMAND = "/help";

export const telegramMessagesRouter = {
    async route({ chatId, text }) {
        if (typeof text !== "string") return null;

        // В группах команда может приходить как /start@bot_name.
        // Аргументы после команды передаём как есть: /joke Pun -> "Pun".
        const [rawCommand, ...args] = text.trim().split(/\s+/);
        const command = rawCommand.split("@")[0].toLowerCase();

        switch (command) {
            case START_COMMAND:
                return startMessageUseCase.execute({ chatId });
            case JOKE_COMMAND:
                return showJokeUseCase.execute({ chatId, category: args[0] });
            case HELP_COMMAND:
                return showCommandsUseCase.execute({ chatId });
            default:
                // Любой другой текст, включая неизвестные команды, уходит в эхо.
                return echoMessageUseCase.execute({ chatId, text });
        }
    },
};
