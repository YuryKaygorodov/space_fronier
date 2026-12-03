export const ECON = {
  agri:    { n: 'Аграрная',          food: .6, hydrogen: .9, minerals: .8, metals: 1.1, machinery: 1.2, electronics: 1.3, medicine: 1.1, luxuries: 1.2, weapons: 1,   narcotics: 1.1 },
  indus:   { n: 'Индустриальная',    food: 1.3, hydrogen: 1,  minerals: 1.2, metals: .7,  machinery: .6,  electronics: .9,  medicine: 1,   luxuries: 1,   weapons: .9, narcotics: 1 },
  mining:  { n: 'Добывающая',        food: 1.4, hydrogen: .8, minerals: .5,  metals: .6,  machinery: 1.1, electronics: 1.2, medicine: 1.2, luxuries: 1.1, weapons: 1,   narcotics: 1.2 },
  tech:    { n: 'Высокотехнологичная', food: 1.2, hydrogen: 1.1, minerals: 1.3, metals: 1.2, machinery: 1,  electronics: .5,  medicine: .7,  luxuries: .9,  weapons: .8, narcotics: 1 },
  tourist: { n: 'Туристическая',     food: .8,  hydrogen: 1,  minerals: 1.1, metals: 1.1, machinery: 1.1, electronics: 1,   medicine: .9,  luxuries: .5,  weapons: 1.1, narcotics: 1.3 },
  mixed:   { n: 'Смешанная',         food: 1,   hydrogen: 1,  minerals: 1,   metals: 1,   machinery: 1,   electronics: 1,   medicine: 1,   luxuries: 1,   weapons: 1,   narcotics: 1 },
};

export const GOVS = {
  democracy: { n: 'Демократия',   sec: [0.7, 0.95] },
  corp:      { n: 'Корпоративная', sec: [0.65, 0.9] },
  feudal:    { n: 'Феодальная',   sec: [0.35, 0.6] },
  dictator:  { n: 'Диктатура',    sec: [0.4, 0.65] },
  anarchy:   { n: 'Анархия',      sec: [0.05, 0.25] },
};

export const STAR_TYPES = [
  { cls: 'M', color: '#ff7a59', temp: 3200, w: 0.32, m: [0.25, 0.55] },
  { cls: 'K', color: '#ffb066', temp: 4600, w: 0.2,  m: [0.55, 0.85] },
  { cls: 'G', color: '#ffd75e', temp: 5700, w: 0.2,  m: [0.85, 1.15] },
  { cls: 'F', color: '#fff2c9', temp: 6900, w: 0.13, m: [1.15, 1.5] },
  { cls: 'A', color: '#ffffff', temp: 8600, w: 0.09, m: [1.5, 2.2] },
  { cls: 'B', color: '#9db8ff', temp: 15000, w: 0.06, m: [2.2, 4] },
];

export const PIRATE_NAMES = [
  'Кровавый Клык', 'Вихрь', 'Гиена', 'Жало', 'Затмение',
  'Шакал', 'Кобра', 'Фантом', 'Коршун', 'Бритва',
];

export const HAILS = {
  trader:  ['Доброго пути, капитан.', 'Цены на главной станции отличные.', 'Осторожнее в поясе астероидов.', 'Везу руду, не мешайте.'],
  police:  ['Вы в патрулируемом пространстве.', 'Сохраняйте курс и скорость.', 'Идёт плановое сканирование.'],
  pirate:  ['Груз или обшивка, приятель!', 'Далеко не уйдёшь...', 'Хе-хе. Свежее мясо.'],
  station: ['Стыковка доступна, сбор 5 кр.', 'Добро пожаловать!', 'Рынок открыт круглосуточно.'],
};
