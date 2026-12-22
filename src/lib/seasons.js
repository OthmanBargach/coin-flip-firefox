// Seasonal themes, computed from the local date only.

/** Easter Sunday (Gregorian), anonymous algorithm. */
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const DAY = 24 * 60 * 60 * 1000;

export const SEASONS = [
  {
    id: 'winter',
    badge: '❄︎',
    particles: ['❄︎', '❅︎', '❆︎'],
    match: (d) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6),
  },
  {
    id: 'valentine',
    badge: '♥︎',
    particles: ['♥︎', '♡︎'],
    match: (d) => d.getMonth() === 1 && d.getDate() >= 7 && d.getDate() <= 14,
  },
  {
    id: 'easter',
    badge: '✿︎',
    particles: ['✿︎', '❀︎'],
    match: (d) => {
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const easter = easterSunday(d.getFullYear());
      return day >= easter - 6 * DAY && day <= easter.getTime() + 1 * DAY;
    },
  },
  {
    id: 'summer',
    badge: '☀︎',
    particles: ['✦︎', '✧︎'],
    match: (d) => (d.getMonth() === 5 && d.getDate() >= 21) || (d.getMonth() === 6 && d.getDate() <= 21),
  },
  {
    id: 'halloween',
    badge: '☾︎',
    particles: ['✦︎', '☾︎', '·'],
    match: (d) => (d.getMonth() === 9 && d.getDate() >= 20) || (d.getMonth() === 10 && d.getDate() <= 2),
  },
];

export function currentSeason(date = new Date()) {
  return SEASONS.find((s) => s.match(date)) ?? null;
}

export function seasonById(id) {
  return SEASONS.find((s) => s.id === id) ?? null;
}
