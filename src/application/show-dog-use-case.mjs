import { dogApiClient } from "../adapters/dog-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { showDogPresenter } from "../presentation/show-dog-presenter.mjs";

// ---------------------------------------------------------------------
// APPLICATION: Show dog use case
// Сценарий команды /dog: случайное фото собаки.
// Роутер отбрасывает слова после команды, use case получает только chatId.
// Ссылку на картинку берёт dogApiClient, отправляет telegramApiClient.
// Тексты ошибок собирает showDogPresenter из Presentation.
// ---------------------------------------------------------------------

export const showDogUseCase = {
    // Без chatId отправлять сообщение некуда — общая проверка для методов.
    isValidChatId(chatId) {
        return chatId !== undefined && chatId !== null;
    },

    async execute({ chatId }) {
        if (!this.isValidChatId(chatId)) return null;

        let photo;

        try {
            photo = await dogApiClient.getRandomDogPhoto();
        } catch {
            // Сбой сервиса фото не превращаем в 500: отправляем заглушку.
            await telegramApiClient.sendMessage(
                chatId,
                showDogPresenter.buildFallbackText(),
            );

            return null;
        }

        try {
            // Фото отправляется картинкой, без подписи и без текстовой ссылки.
            await telegramApiClient.sendPhoto(chatId, photo.imageUrl);
        } catch {
            // Сервис фото ответил, но Telegram не принял картинку.
            await telegramApiClient.sendMessage(
                chatId,
                showDogPresenter.buildSendPhotoFailedText(),
            );
        }

        return null;
    },
};
