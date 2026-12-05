// ---------------------------------------------------------------------
// PRESENTATION: Convert currency presenter
// Превращает результат сценария /convert в тексты для пользователя.
// Ничего не отправляет и не знает про Telegram API.
// ---------------------------------------------------------------------

export const convertCurrencyPresenter = {
    // Спецификация просит формат с точкой и запятыми в разрядах тысяч.
    formatNumber(value, options) {
        return new Intl.NumberFormat("en-US", options).format(value);
    },

    formatAmount(value) {
        return this.formatNumber(value, { maximumFractionDigits: 4 });
    },

    formatRate(value) {
        return this.formatNumber(value, { maximumFractionDigits: 6 });
    },

    // Ошибка ввода и неизвестная валюта показываются вместе с подсказкой формата.
    withHint(text) {
        return [
            text,
            "Формат: /convert <сумма> <из валюты> <в валюту>",
            "Например: /convert 100 USD EUR",
        ].join("\n");
    },

    buildInvalidRequestText() {
        return this.withHint("🤔 Не понял запрос.");
    },

    buildUnknownCurrencyText(currency) {
        return this.withHint(`❌ Не знаю такую валюту (${currency}).`);
    },

    buildFallbackText() {
        return "⚠️ Сервис курсов сейчас недоступен, попробуй позже.";
    },

    buildRateText({ amount, from, to }, { rate, date }) {
        return [
            `💱 ${this.formatAmount(amount)} ${from} = ` +
                `${this.formatAmount(amount * rate)} ${to}`,
            `Курс на ${date}: 1 ${from} = ${this.formatRate(rate)} ${to}`,
        ].join("\n");
    },
};
