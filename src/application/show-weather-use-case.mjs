import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { weatherApiClient } from "../adapters/weather-api-client.mjs";
import { showWeatherPresenter } from "../presentation/show-weather-presenter.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show weather use case
// Сценарий команды /weather <город>: текущая погода без задержки.
// Роутер разбирает город, use case проверяет, что он не пустой.
// Тексты собирает showWeatherPresenter из Presentation.
// Описание приходит с lang=ru, поэтому переводить его не нужно.
// ---------------------------------------------------------------------

export const showWeatherUseCase = {
    // Без chatId отправлять сообщение некуда — общая проверка для методов.
    isValidChatId(chatId) {
        return chatId !== undefined && chatId !== null;
    },

    // Валидирует город: пустая строка означает «не указан».
    // Возвращает город или null, если он не указан.
    validateRequest({ city }) {
        return typeof city === "string" && city !== "" ? city : null;
    },

    async execute({ chatId, city }) {
        if (!this.isValidChatId(chatId)) return null;

        const requestedCity = this.validateRequest({ city });

        if (requestedCity === null) {
            // Ошибку отправки не гасим: вебхук вернёт 500, Telegram повторит.
            await telegramApiClient.sendMessage(
                chatId,
                showWeatherPresenter.buildMissingCityText(),
            );

            return null;
        }

        let weather;

        try {
            weather = await weatherApiClient.getCurrentWeather(requestedCity);
        } catch {
            // Сбой сервиса погоды не превращаем в 500: отправляем заглушку.
            await telegramApiClient.sendMessage(
                chatId,
                showWeatherPresenter.buildFallbackText(),
            );

            return null;
        }

        // null от адаптера означает «город не найден».
        if (weather === null) {
            await telegramApiClient.sendMessage(
                chatId,
                showWeatherPresenter.buildNotFoundText(requestedCity),
            );

            return null;
        }

        await telegramApiClient.sendMessage(
            chatId,
            showWeatherPresenter.buildWeatherText(weather),
        );

        return null;
    },
};
