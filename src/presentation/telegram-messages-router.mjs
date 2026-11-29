import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";
import { startMessageUseCase } from "../application/start-message-use-case.mjs";

// ---------------------------------------------------------------------
// PRESENTATION: Telegram messages router
// Разбирает текст сообщения и выбирает use case по команде.
// /start -> приветствие, остальной текст -> эхо.
// ---------------------------------------------------------------------

const START_COMMAND = "/start";

export const telegramMessagesRouter = {
    async route({ chatId, text }) {
        if (typeof text !== "string") return null;

        // В группах команда может приходить как /start@bot_name.
        const [rawCommand] = text.trim().split(/\s+/);
        const command = rawCommand.split("@")[0].toLowerCase();

        if (command === START_COMMAND) {
            return startMessageUseCase.execute({ chatId });
        }

        return echoMessageUseCase.execute({ chatId, text });
    },
};
