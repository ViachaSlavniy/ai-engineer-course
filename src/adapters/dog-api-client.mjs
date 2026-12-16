// ---------------------------------------------------------------------
// ADAPTER: Dog API client
// Единственный, кто знает про HTTP и формат ответов Dog CEO.
// Наружу отдаёт DTO, поэтому остальные слои не видят status и message.
// ---------------------------------------------------------------------

export const dogApiClient = {
    // Dog CEO не требует ключа: это открытый справочник фото собак.
    baseUrl: "https://dog.ceo/api",

    // Таймаут HTTP-запроса, чтобы вебхук не ждал зависший сервис бесконечно.
    requestTimeoutMs: 10_000,

    // Возвращает DTO со ссылкой на случайное фото собаки.
    async getRandomDogPhoto() {
        const response = await fetch(`${this.baseUrl}/breeds/image/random`, {
            signal: AbortSignal.timeout(this.requestTimeoutMs),
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Dog API: getRandomDogPhoto - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        if (!response.ok || data.status !== "success") {
            throw new Error(
                `Dog API: getRandomDogPhoto - ${data.message ?? "ошибка"} (HTTP ${response.status})`,
            );
        }

        if (typeof data.message !== "string" || data.message.trim() === "") {
            throw new Error(
                "Dog API: getRandomDogPhoto - в ответе нет адреса картинки",
            );
        }

        return { imageUrl: data.message.trim() };
    },
};
