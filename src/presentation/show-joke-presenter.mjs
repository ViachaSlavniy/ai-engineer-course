// ---------------------------------------------------------------------
// PRESENTATION: Show joke presenter
// Превращает шутку и ошибки сценария /joke в тексты.
// Ничего не отправляет и не знает про Telegram API.
// ---------------------------------------------------------------------

export const showJokePresenter = {
    // Ошибки формата и ненайденной категории идут с подсказкой формата.
    withHint(text) {
        return [
            text,
            "Формат: /joke или /joke <категория>",
            "Например: /joke programming",
        ].join("\n");
    },

    buildInvalidRequestText() {
        return this.withHint("🤔 Не понял запрос.");
    },

    buildNotFoundText(category) {
        const text = category
            ? `❌ Не нашёл шуток в категории «${category}».`
            : "❌ Не нашёл шуток.";

        return this.withHint(text);
    },

    buildFallbackText() {
        return "⚠️ Сервис шуток сейчас недоступен, попробуй позже.";
    },

    buildJokeText(joke) {
        if (joke.type === "twopart") {
            // Завязка, пустая строка, развязка — формат из ТЗ.
            return `😄 ${joke.setup}\n\n${joke.delivery}`;
        }

        return `😄 ${joke.joke}`;
    },
};
