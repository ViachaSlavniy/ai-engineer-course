// ---------------------------------------------------------------------
// ADAPTER: Frankfurter API client
// Единственный, кто знает про HTTP и формат ответов api.frankfurter.dev.
// Наружу отдаёт DTO курса, поэтому остальные слои не видят поля ответа.
// ---------------------------------------------------------------------

export const frankfurterApiClient = {
    // Frankfurter v2 не требует ключа и отдаёт курс одной пары одним запросом.
    // Курсы справочные (центральные банки), обновляются раз в день.
    baseUrl: "https://api.frankfurter.dev/v2",

    // Таймаут HTTP-запроса, чтобы вебхук не ждал зависший сервис бесконечно.
    requestTimeoutMs: 10_000,

    // Возвращает DTO курса или null, если код валюты неизвестен (HTTP 422).
    async getRate(base, quote) {
        const url =
            `${this.baseUrl}/rate/${encodeURIComponent(base)}` +
            `/${encodeURIComponent(quote)}`;
        const response = await fetch(url, {
            signal: AbortSignal.timeout(this.requestTimeoutMs),
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Frankfurter API: getRate - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        // 422 = «invalid currency»: это пользовательская ошибка, а не сбой.
        if (response.status === 422) return null;

        if (!response.ok) {
            throw new Error(
                `Frankfurter API: getRate - ${data.message ?? "ошибка"} (HTTP ${response.status})`,
            );
        }

        const rate = Number(data.rate);

        if (!Number.isFinite(rate) || rate <= 0) {
            throw new Error(
                "Frankfurter API: getRate - в ответе нет корректного rate",
            );
        }

        return {
            base: data.base,
            quote: data.quote,
            rate,
            date: data.date,
        };
    },
};
