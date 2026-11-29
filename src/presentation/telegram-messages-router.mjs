import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";
import { showJokeUseCase } from "../application/show-joke-use-case.mjs";
import { startMessageUseCase } from "../application/start-message-use-case.mjs";

// ---------------------------------------------------------------------
// PRESENTATION: Telegram messages router
// Разбирает текст сообщения и выбирает use case по команде.
// /start -> приветствие, /joke -> шутка, остальной текст -> эхо.
// ---------------------------------------------------------------------

const START_COMMAND = "/start";
const JOKE_COMMAND = "/joke";

export const telegramMessagesRouter = {
    async route({ chatId, text }) {
        if (typeof text !== "string") return null;

        // В группах команда может приходить как /start@bot_name.
        const [rawCommand] = text.trim().split(/\s+/);
        const command = rawCommand.split("@")[0].toLowerCase();

        if (command === START_COMMAND) {
            return startMessageUseCase.execute({ chatId });
        }

        if (command === JOKE_COMMAND) {
            return showJokeUseCase.execute({ chatId });
        }

        return echoMessageUseCase.execute({ chatId, text });
    },
};
