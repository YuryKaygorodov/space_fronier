export const GOODS = [
  { id: 'food', n: 'Продовольствие', base: 14, mass: 1, legal: s => true },
  { id: 'hydrogen', n: 'Водород (топливо)', base: 9, mass: 1, legal: s => true },
  { id: 'minerals', n: 'Минералы', base: 26, mass: 1, legal: s => true },
  { id: 'metals', n: 'Металлы', base: 52, mass: 1, legal: s => true },
  { id: 'machinery', n: 'Машины', base: 98, mass: 1.5, legal: s => true },
  { id: 'electronics', n: 'Электроника', base: 185, mass: 0.5, legal: s => true },
  { id: 'medicine', n: 'Медикаменты', base: 240, mass: 0.5, legal: s => true },
  { id: 'luxuries', n: 'Предметы роскоши', base: 330, mass: 0.5, legal: s => true },
  { id: 'weapons', n: 'Оружие', base: 270, mass: 1, legal: s => s.security < 0.55 },
  { id: 'narcotics', n: 'Наркотики', base: 440, mass: 0.5, legal: s => s.security < 0.25 },
];

export const GOODB = {};
GOODS.forEach(g => GOODB[g.id] = g);

export const ECON = {
  agri:    { n: 'Аграрная',          food: .6, hydrogen: .9, minerals: .8,  metals: 1.1, machinery: 1.2, electronics: 1.3, medicine: 1.1, luxuries: 1.2, weapons: 1,   narcotics: 1.1 },
  indus:   { n: 'Индустриальная',    food: 1.3, hydrogen: 1,  minerals: 1.2, metals: .7,  machinery: .6,  electronics: .9,  medicine: 1,   luxuries: 1,   weapons: .9,  narcotics: 1 },
  mining:  { n: 'Добывающая',        food: 1.4, hydrogen: .8, minerals: .5,  metals: .6,  machinery: 1.1, electronics: 1.2, medicine: 1.2, luxuries: 1.1, weapons: 1,   narcotics: 1.2 },
  tech:    { n: 'Высокотехнологичная', food: 1.2, hydrogen: 1.1, minerals: 1.3, metals: 1.2, machinery: 1,  electronics: .5,  medicine: .7,  luxuries: .9,  weapons: .8,  narcotics: 1 },
  tourist: { n: 'Туристическая',     food: .8, hydrogen: 1,  minerals: 1.1, metals: 1.1, machinery: 1.1, electronics: 1,   medicine: .9,  luxuries: .5,  weapons: 1.1, narcotics: 1.3 },
  mixed:   { n: 'Смешанная',         food: 1,  hydrogen: 1,  minerals: 1,   metals: 1,   machinery: 1,   electronics: 1,   medicine: 1,   luxuries: 1,   weapons: 1,   narcotics: 1 },
};
