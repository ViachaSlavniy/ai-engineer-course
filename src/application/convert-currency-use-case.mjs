import { frankfurterApiClient } from "../adapters/frankfurter-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { convertCurrencyPresenter } from "../presentation/convert-currency-presenter.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Convert currency use case
// Сценарий команды /convert: пересчёт суммы из одной валюты в другую.
// Роутер разбирает аргументы, use case валидирует amount, from, to.
// Тексты собирает convertCurrencyPresenter из Presentation.
// Ответ отправляется сразу, без задержки: это ответ на команду.
// ---------------------------------------------------------------------

export const convertCurrencyUseCase = {
    // Без chatId отправлять сообщение некуда — общая проверка для методов.
    isValidChatId(chatId) {
        return chatId !== undefined && chatId !== null;
    },

    // Валидирует поля /convert: ровно три аргумента, положительная сумма
    // и коды валют из трёх латинских букв.
    // Возвращает нормализованный запрос или null, если формат не наш.
    validateRequest({ amount, from, to, argsCount }) {
        if (argsCount !== 3) return null;

        // Не даём Number() принять «1e3», пустую строку и прочие вольности.
        if (!/^\d+(?:\.\d+)?$/.test(amount)) return null;

        const parsedAmount = Number(amount);

        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return null;

        // Код валюты — три латинские буквы; существование проверит API.
        if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) return null;

        return { amount: parsedAmount, from, to };
    },

    async execute({ chatId, amount, from, to, argsCount }) {
        if (!this.isValidChatId(chatId)) return null;

        const request = this.validateRequest({
            amount,
            from,
            to,
            argsCount,
        });

        if (request === null) {
            await telegramApiClient.sendMessage(
                chatId,
                convertCurrencyPresenter.buildInvalidRequestText(),
            );

            return null;
        }

        let rate;

        try {
            rate = await frankfurterApiClient.getRate(request.from, request.to);
        } catch {
            // Сбой сервиса курсов не превращаем в 500: отправляем заглушку.
            await telegramApiClient.sendMessage(
                chatId,
                convertCurrencyPresenter.buildFallbackText(),
            );

            return null;
        }

        // null от адаптера означает «такой валюты нет».
        if (rate === null) {
            await telegramApiClient.sendMessage(
                chatId,
                convertCurrencyPresenter.buildUnknownCurrencyText(request.to),
            );

            return null;
        }

        await telegramApiClient.sendMessage(
            chatId,
            convertCurrencyPresenter.buildRateText(request, rate),
        );

        return null;
    },
};
