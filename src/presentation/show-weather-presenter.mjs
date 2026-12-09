// ---------------------------------------------------------------------
// PRESENTATION: Show weather presenter
// Превращает данные о погоде и ошибки сценария /weather в тексты.
// Ничего не отправляет и не знает про Telegram API.
// ---------------------------------------------------------------------

export const showWeatherPresenter = {
    // Числа показываем в привычном виде: 3, -0.4, 14.4.
    formatNumber(value) {
        return new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 1,
        }).format(value);
    },

    formatTemperature(value) {
        if (!Number.isFinite(value)) return null;

        return `${this.formatNumber(value)}°C`;
    },

    capitalize(text) {
        return text.charAt(0).toUpperCase() + text.slice(1);
    },

    // Подсказка формата общая для отсутствующего и ненайденного города.
    withHint(text) {
        return [
            text,
            "Формат: /weather <город>",
            "Например: /weather Минск",
        ].join("\n");
    },

    buildMissingCityText() {
        return this.withHint("🤔 Не указан город.");
    },

    buildFallbackText() {
        return "⚠️ Сервис погоды сейчас недоступен, попробуй позже.";
    },

    buildNotFoundText(city) {
        return this.withHint(`❌ Не нашёл город «${city}».`);
    },

    buildWeatherText(weather) {
        const place = weather.country
            ? `${weather.city}, ${weather.country}`
            : weather.city;
        const localtime = weather.localtime
            ? ` (${weather.localtime})`
            : "";
        const lines = [`🌤 ${place}${localtime}`];

        const temperature = this.formatTemperature(weather.temperatureC);
        const feelsLike = this.formatTemperature(weather.feelsLikeC);
        const description = weather.description?.trim();

        let condition = [
            description ? this.capitalize(description) : null,
            temperature,
        ]
            .filter(Boolean)
            .join(", ");

        if (feelsLike) {
            condition += ` (ощущается как ${feelsLike})`;
        }

        if (condition) lines.push(condition);

        const details = [];

        if (Number.isFinite(weather.windKph)) {
            details.push(`ветер ${this.formatNumber(weather.windKph)} км/ч`);
        }

        if (Number.isFinite(weather.humidity)) {
            details.push(
                `влажность ${this.formatNumber(weather.humidity)}%`,
            );
        }

        if (details.length > 0) {
            lines.push(this.capitalize(details.join(", ")));
        }

        return lines.join("\n");
    },
};
