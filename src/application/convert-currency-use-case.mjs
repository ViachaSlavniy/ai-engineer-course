import { frankfurterApiClient } from "../adapters/frankfurter-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Convert currency use case
// Сценарий команды /convert: пересчёт суммы по курсу без задержки.
// Формат: /convert 100 USD RUB или /convert USD RUB (сумма по умолчанию 1).
// ---------------------------------------------------------------------

export const convertCurrencyUseCase = {
    hintText: "Укажи сумму и валюты, например: /convert 100 USD RUB",

    invalidRequestText:
        "Не понял запрос. Пример: /convert 100 USD RUB " +
        "или /convert USD RUB (сумма по умолчанию 1)",

    fallbackText:
        "Не получилось узнать курс 😔 Сервис курсов сейчас недоступен, " +
        "попробуй ещё раз чуть позже.",

    // Сумма может прийти с запятой: «100,5» — это 100.5.
    parseAmount(rawAmount) {
        const value = Number(String(rawAmount).replace(",", "."));

        return Number.isFinite(value) && value > 0 ? value : null;
    },

    // Разбирает аргументы команды: [сумма?] <из> <в>.
    // Возвращает { amount, from, to } или null, если формат не наш.
    parseArgs(args) {
        if (!Array.isArray(args) || args.length < 2 || args.length > 3) {
            return null;
        }

        const hasAmount = args.length === 3;
        const amount = hasAmount ? this.parseAmount(args[0]) : 1;

        if (amount === null) return null;

        const from = args.at(-2).toUpperCase();
        const to = args.at(-1).toUpperCase();

        // Коды валют — три латинские буквы; существование проверит API.
        if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) return null;

        return { amount, from, to };
    },

    // 2026-11-29 -> 29.11.2026; неожиданный формат оставляем как есть.
    formatDate(isoDate) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate ?? "");

        return match ? `${match[3]}.${match[2]}.${match[1]}` : String(isoDate);
    },

    formatNumber(value, options) {
        return new Intl.NumberFormat("ru-RU", options).format(value);
    },

    buildRateText({ amount, from, to }, { rate, date }) {
        const rateText = this.formatNumber(rate, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4,
        });
        const lines = [];

        // При сумме 1 итог совпал бы со строкой курса — не дублируем.
        if (amount !== 1) {
            const amountText = this.formatNumber(amount, {
                maximumFractionDigits: 2,
            });
            const convertedText = this.formatNumber(amount * rate, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            });

            lines.push(`${amountText} ${from} = ${convertedText} ${to}`);
        }

        lines.push(
            `Курс: 1 ${from} = ${rateText} ${to}`,
            `Курс на ${this.formatDate(date)}, источник: frankfurter.dev`,
        );

        return lines.join("\n");
    },

    buildUnknownCurrencyText(from, to) {
        const unknown = from === to ? `«${from}»` : `«${from}» или «${to}»`;

        return (
            `Не знаю валюту ${unknown}. ` +
            "Проверь код: например, USD, EUR, RUB, GBP, JPY."
        );
    },

    async execute({ chatId, args }) {
        if (chatId === undefined || chatId === null) return null;

        if (!Array.isArray(args) || args.length === 0) {
            await telegramApiClient.sendMessage(chatId, this.hintText);

            return null;
        }

        const request = this.parseArgs(args);

        if (request === null) {
            await telegramApiClient.sendMessage(chatId, this.invalidRequestText);

            return null;
        }

        let rate = null;

        try {
            rate = await frankfurterApiClient.getRate(request.from, request.to);
        } catch {
            // Сбой API не превращаем в 500: ниже уйдёт заглушка.
            await telegramApiClient.sendMessage(chatId, this.fallbackText);

            return null;
        }

        // null от адаптера означает «такой валюты нет».
        if (rate === null) {
            await telegramApiClient.sendMessage(
                chatId,
                this.buildUnknownCurrencyText(request.from, request.to),
            );

            return null;
        }

        await telegramApiClient.sendMessage(
            chatId,
            this.buildRateText(request, rate),
        );

        return null;
    },
};
