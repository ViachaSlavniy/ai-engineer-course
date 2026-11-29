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

export const telegramMessagesRouter = {
    // Все команды бота в одном месте: добавили команду — добавили сюда
    // и ветку в switch ниже.
    commands: {
        start: "/start",
        joke: "/joke",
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
            case this.commands.help:
                return showCommandsUseCase.execute({ chatId });
            default:
                // Любой другой текст, включая неизвестные команды, уходит в эхо.
                return echoMessageUseCase.execute({ chatId, text });
        }
    },
};
