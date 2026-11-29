// ---------------------------------------------------------------------
// ADAPTER: Joke API client
// Единственный, кто знает про HTTP и формат ответов jokeapi.dev.
// Наружу отдаёт DTO { text }, поэтому остальные слои не видят
// type/setup/delivery.
// ---------------------------------------------------------------------

export const jokeApiClient = {
    // safe-mode отсекает шутки для взрослых; language не задаём — по
    // умолчанию API отвечает на английском.
    // Категория подставляется в путь: /joke/<category>?safe-mode.
    baseUrl: "https://v2.jokeapi.dev/joke",

    // Категории, которые поддерживает jokeapi.dev. Список — часть контракта
    // внешнего API, поэтому живёт в адаптере; Presentation его не знает.
    categories: [
        "Programming",
        "Miscellaneous",
        "Dark",
        "Pun",
        "Spooky",
        "Christmas",
    ],

    // jokeapi.dev отдаёт одну шутку двух форм:
    // single -> { type: "single", joke };
    // twopart -> { type: "twopart", setup, delivery }.
    // Наружу обе формы становятся одним текстом.
    async getRandomJoke(category = "Any") {
        // Категорию присылают уже канонической (см. categories);
        // encodeURIComponent страхует путь от неожиданных символов.
        const url = `${this.baseUrl}/${encodeURIComponent(category)}?safe-mode`;
        const response = await fetch(url);

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Joke API: getRandomJoke - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        if (data.error) {
            throw new Error(
                `Joke API: getRandomJoke - ${data.message} (HTTP ${response.status})`,
            );
        }

        const text =
            data.type === "twopart"
                ? `${data.setup}\n\n${data.delivery}`
                : data.joke;

        return { text };
    },
};
