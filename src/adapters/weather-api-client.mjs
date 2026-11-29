// ---------------------------------------------------------------------
// ADAPTER: Weather API client
// Единственный, кто знает про HTTP и формат ответов wttr.in.
// Наружу отдаёт DTO, поэтому остальные слои не видят current_condition.*.
// ---------------------------------------------------------------------

export const weatherApiClient = {
    // wttr.in не требует ключа; город идёт прямо в путь, format=j1 — JSON.
    baseUrl: "https://wttr.in",

    // На неизвестный город приходит HTTP 500 с этим текстом, а не 404,
    // поэтому отличаем «не нашёл город» от реального сбоя по телу ответа.
    notFoundMarker: "location not found",

    // Возвращает DTO текущей погоды или null, если город не найден.
    async getCurrentWeather(city) {
        const url = `${this.baseUrl}/${encodeURIComponent(city)}?format=j1`;

        // wttr.in просит представляться осмысленным User-Agent
        // и не любит частые запросы с одного адреса.
        const response = await fetch(url, {
            headers: { "User-Agent": "telegram-echo-bot" },
        });

        if (!response.ok) {
            const body = await response.text();

            if (body.includes(this.notFoundMarker)) return null;

            throw new Error(
                `Weather API: getCurrentWeather - ${body.slice(0, 120)} (HTTP ${response.status})`,
            );
        }

        let data;

        // wttr.in отдаёт JSON с Content-Type: text/plain — это не ошибка.
        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Weather API: getCurrentWeather - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        const current = data.current_condition?.[0];

        if (!current) {
            throw new Error(
                "Weather API: getCurrentWeather - в ответе нет current_condition",
            );
        }

        const area = data.nearest_area?.[0];

        // Названия в ответе — массивы вида [{ value }]; берём первое значение.
        return {
            city: area?.areaName?.[0]?.value ?? city,
            country: area?.country?.[0]?.value ?? null,
            temperatureC: Number(current.temp_C),
            feelsLikeC: Number(current.FeelsLikeC),
            description: current.weatherDesc?.[0]?.value?.trim() ?? null,
            humidity: Number(current.humidity),
            windKmph: Number(current.windspeedKmph),
            windDirection: current.winddir16Point ?? null,
        };
    },
};
