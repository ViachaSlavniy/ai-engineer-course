// ---------------------------------------------------------------------
// ADAPTER: Joke API client
// Единственный, кто знает про HTTP и формат ответов JokeAPI.
// Наружу отдаёт DTO, поэтому остальные слои не видят error.* и flags.*.
// ---------------------------------------------------------------------

export const jokeApiClient = {
    // JokeAPI не требует ключа: лимит 120 запросов в минуту.
    baseUrl: "https://v2.jokeapi.dev",

    // Таймаут HTTP-запроса, чтобы вебхук не ждал зависший сервис бесконечно.
    requestTimeoutMs: 10_000,

    // Возвращает DTO шутки или null, если для категории нет шуток.
    async getJoke(category) {
        // Без категории JokeAPI ждёт Any; safe-mode отсекает
        // неприемлемые для широкой аудитории шутки.
        const requestedCategory =
            typeof category === "string" && category.trim() !== ""
                ? category.trim()
                : "Any";
        const url =
            `${this.baseUrl}/joke/${encodeURIComponent(requestedCategory)}` +
            "?safe-mode";

        const response = await fetch(url, {
            signal: AbortSignal.timeout(this.requestTimeoutMs),
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Joke API: getJoke - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        // 400 + error: true = неизвестная категория или категория,
        // в которой нет безопасных шуток. Это пользовательская ситуация.
        if (response.status === 400 && data.error === true) {
            return null;
        }

        if (!response.ok || data.error === true) {
            throw new Error(
                `Joke API: getJoke - ${data.message ?? "ошибка"} (HTTP ${response.status})`,
            );
        }

        if (data.type === "single") {
            if (typeof data.joke !== "string" || data.joke === "") {
                throw new Error(
                    "Joke API: getJoke - в ответе нет текста шутки",
                );
            }

            return {
                type: "single",
                joke: data.joke,
                setup: null,
                delivery: null,
            };
        }

        if (data.type === "twopart") {
            if (
                typeof data.setup !== "string" ||
                data.setup === "" ||
                typeof data.delivery !== "string" ||
                data.delivery === ""
            ) {
                throw new Error(
                    "Joke API: getJoke - в ответе нет setup или delivery",
                );
            }

            return {
                type: "twopart",
                joke: null,
                setup: data.setup,
                delivery: data.delivery,
            };
        }

        throw new Error(
            `Joke API: getJoke - неизвестный тип шутки: ${data.type}`,
        );
    },
};
