/*
 * Настройки игры.
 * Чтобы включить Яндекс.Метрику, впишите номер счётчика в metrikaId (число).
 * Пока metrikaId пустой, цели только складываются в window.__NYQ_GOALS__ и не отправляются.
 * Список целей, которые нужно создать в интерфейсе Метрики как «JavaScript-событие»:
 *   game_start, task_solved, task_failed, hint_used, solution_revealed,
 *   level_complete, photo_attached, photo_shared, photo_saved,
 *   result_shared, contact_click, game_switch.
 */
window.NY_CONFIG = {
  metrikaId: '', // например: 12345678

  contacts: {
    teacher: 'Александра Викторовна Фетисова',
    site: 'https://avfetisova.ru',
    phoneDisplay: '+7 916 853-69-44',
    phoneHref: 'tel:+79168536944',
    email: 'gingeralex@mail.ru',
    whatsapp: 'https://wa.me/79168536944',
    telegram: 'https://t.me/+79168536944'
  }
};
