// Obsidian Prism — Russian (ru) greeting pools for Sidebar Studio (vendor/sidebar-studio/state-machine.mjs)
// Extracted standalone ESM module to keep legacy monolith state-machine.mjs within Constitution Law 2 size ratchet.
export const RU_GREETING_POOL = Object.freeze({
  withUser: Object.freeze([
    'Привет, {user}!',
    'С возвращением, {user}!',
    'Над чем поработаем сегодня, {user}?',
    'Готов начать, когда будете готовы, {user}.',
  ]),
  anonymous: Object.freeze([
    'Добро пожаловать!',
    'Над чем поработаем сегодня?',
    'Готов начать, когда будете готовы.',
  ]),
});

export const RU_HERO_GREETING_POOL = Object.freeze({
  eyebrowWithUser: Object.freeze([
    'Привет, {user}',
    'С возвращением, {user}',
    'Готовы начать, {user}?',
  ]),
  eyebrowAnonymous: Object.freeze([
    'Привет',
    'С возвращением',
    'Готовы начать',
  ]),
  headlines: Object.freeze([
    'С чего начнём?',
    'Чем я могу помочь вам сегодня?',
    'Что хотите обсудить или изучить?',
  ]),
});
