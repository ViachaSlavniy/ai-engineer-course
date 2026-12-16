import { config } from "../config.mjs";

// ---------------------------------------------------------------------
// ADAPTER: Weather API client
// Единственный, кто знает про HTTP и формат ответов WeatherAPI.com.
// Наружу отдаёт DTO, поэтому остальные слои не видят current.* и location.*.
// ---------------------------------------------------------------------

export const weatherApiClient = {
    // WeatherAPI.com требует персональный ключ; он живёт только в адаптере
    // и не попадает ни в ответы пользователю, ни в другие слои.
    baseUrl: "https://api.weatherapi.com/v1",

    // Таймаут HTTP-запроса, чтобы вебхук не ждал зависший сервис бесконечно.
    requestTimeoutMs: 10_000,

    // WeatherAPI отвечает на неизвестный город HTTP 400 с этим кодом ошибки.
    notFoundErrorCode: 1006,

    // Возвращает DTO текущей погоды или null, если город не найден.
    async getCurrentWeather(city) {
        const url =
            `${this.baseUrl}/current.json` +
            `?key=${encodeURIComponent(config.weatherApiKey)}` +
            `&q=${encodeURIComponent(city)}` +
            `&lang=ru`;

        const response = await fetch(url, {
            signal: AbortSignal.timeout(this.requestTimeoutMs),
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Weather API: getCurrentWeather - не-JSON ответ (HTTP ${response.status})`,
            );
        }

        // 400 + код 1006 = «No matching location found»:
        // это пользовательская ситуация, а не сбой сервиса.
        if (
            response.status === 400 &&
            Number(data.error?.code) === this.notFoundErrorCode
        ) {
            return null;
        }

        if (!response.ok) {
            throw new Error(
                `Weather API: getCurrentWeather - ${data.error?.message ?? "ошибка"} (HTTP ${response.status})`,
            );
        }

        const location = data.location;
        const current = data.current;

        if (!location || !current) {
            throw new Error(
                "Weather API: getCurrentWeather - в ответе нет location или current",
            );
        }

        // Наружу уходит только DTO: поля weather API остаются внутри адаптера.
        return {
            city: location.name ?? city,
            country: location.country ?? null,
            localtime: location.localtime ?? null,
            temperatureC: Number(current.temp_c),
            feelsLikeC: Number(current.feelslike_c),
            description: current.condition?.text?.trim() ?? null,
            windKph: Number(current.wind_kph),
            humidity: Number(current.humidity),
        };
    },
};
