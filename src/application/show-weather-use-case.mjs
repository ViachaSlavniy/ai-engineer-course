import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { weatherApiClient } from "../adapters/weather-api-client.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show weather use case
// Сценарий команды /weather [город]: текущая погода без задержки.
// ---------------------------------------------------------------------

export const showWeatherUseCase = {
    // Город не указан — подсказываем, как пользоваться командой.
    hintText: "Укажи город, например: /weather Москва",

    // Внешний API не ответил — всё равно отвечаем пользователю.
    fallbackText:
        "Не получилось узнать погоду 😔 Сервис погоды сейчас недоступен, " +
        "попробуй ещё раз чуть позже.",

    // wttr.in отдаёт описания на английском; переводим частые,
    // незнакомые оставляем как есть, чтобы ничего не терять.
    descriptions: {
        Sunny: "солнечно",
        Clear: "ясно",
        "Partly cloudy": "переменная облачность",
        Cloudy: "облачно",
        Overcast: "пасмурно",
        Mist: "дымка",
        Fog: "туман",
        "Freezing fog": "ледяной туман",
        "Patchy rain possible": "местами возможен дождь",
        "Patchy rain nearby": "местами дождь",
        "Patchy light drizzle": "местами слабая морось",
        "Light drizzle": "слабая морось",
        "Freezing drizzle": "ледяная морось",
        "Light rain": "небольшой дождь",
        "Moderate rain": "умеренный дождь",
        "Heavy rain": "сильный дождь",
        "Light freezing rain": "небольшой ледяной дождь",
        "Light sleet": "небольшой мокрый снег",
        "Patchy light snow": "местами небольшой снег",
        "Light snow": "небольшой снег",
        "Moderate snow": "умеренный снег",
        "Heavy snow": "сильный снег",
        Blizzard: "метель",
        "Blowing snow": "позёмок",
        "Thundery outbreaks possible": "возможна гроза",
        "Patchy light rain with thunder": "местами небольшой дождь с грозой",
        "Moderate or heavy rain with thunder": "гроза с сильным дождём",
        "Moderate or heavy snow with thunder": "гроза со снегом",
    },

    // Положительные температуры показываем со знаком плюс.
    formatTemperature(value) {
        if (!Number.isFinite(value)) return "—";

        return `${value > 0 ? "+" : ""}${value} °C`;
    },

    capitalize(text) {
        return text.charAt(0).toUpperCase() + text.slice(1);
    },

    translateDescription(description) {
        if (!description) return null;

        // hasOwn — чтобы «constructor» и прочие ключи прототипа не сработали.
        return Object.hasOwn(this.descriptions, description)
            ? this.descriptions[description]
            : description.toLowerCase();
    },

    buildWeatherText(weather) {
        const place = weather.country
            ? `${weather.city} (${weather.country})`
            : weather.city;

        const lines = [
            place,
            `Сейчас ${this.formatTemperature(weather.temperatureC)}, ` +
                `ощущается как ${this.formatTemperature(weather.feelsLikeC)}`,
        ];

        const description = this.translateDescription(weather.description);

        if (description) {
            lines.push(this.capitalize(description));
        }

        const details = [];

        if (Number.isFinite(weather.humidity)) {
            details.push(`влажность ${weather.humidity}%`);
        }

        if (Number.isFinite(weather.windKmph)) {
            const direction = weather.windDirection
                ? ` ${weather.windDirection}`
                : "";
            details.push(`ветер ${weather.windKmph} км/ч${direction}`);
        }

        if (details.length > 0) {
            lines.push(this.capitalize(details.join(", ")));
        }

        return lines.join("\n");
    },

    buildNotFoundText(city) {
        return (
            `Не нашёл город «${city}». ` +
            "Проверь название и попробуй ещё раз, например: /weather Москва"
        );
    },

    async execute({ chatId, city }) {
        if (chatId === undefined || chatId === null) return null;

        const requestedCity = typeof city === "string" ? city.trim() : "";

        if (requestedCity === "") {
            // Ошибку отправки не гасим: вебхук вернёт 500, Telegram повторит.
            await telegramApiClient.sendMessage(chatId, this.hintText);

            return null;
        }

        let weather = null;

        try {
            weather = await weatherApiClient.getCurrentWeather(requestedCity);
        } catch {
            // Сбой wttr.in не превращаем в 500: ниже уйдёт заглушка.
            await telegramApiClient.sendMessage(chatId, this.fallbackText);

            return null;
        }

        // null от адаптера означает «город не найден».
        if (weather === null) {
            await telegramApiClient.sendMessage(
                chatId,
                this.buildNotFoundText(requestedCity),
            );

            return null;
        }

        await telegramApiClient.sendMessage(
            chatId,
            this.buildWeatherText(weather),
        );

        return null;
    },
};
