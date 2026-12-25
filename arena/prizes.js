// Daily gift, daily missions and trophies. Everything is earned by playing; nothing is random and nothing costs money.
export const GIFTS = [40, 60, 80, 100, 130, 160, 250];
export const dayOf = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const nextDay = (day) => { const d = new Date(Math.floor(day / 10000), (Math.floor(day / 100) % 100) - 1, (day % 100) + 1); return dayOf(d); };
/** The gift of today, or null when it was taken. gift: { day, row }. */
export function giftOf(gift, today) { if (gift?.day === today) return null; const row = gift && nextDay(gift.day) === today ? (gift.row + 1) % GIFTS.length : 0; return { row, coins: GIFTS[row] }; }

export const MISSIONS = {
  kills: { text: "להפיל 12 יריבים", need: 12, coins: 60 }, games: { text: "לסיים 3 קרבות", need: 3, coins: 60 }, wins: { text: "לנצח בקרב", need: 1, coins: 70 }, flags: { text: "להביא 2 דגלים", need: 2, coins: 90 }, hill: { text: "להחזיק את העיגול 40 שניות", need: 40, coins: 80 },
  waves: { text: "לעבור 4 גלים", need: 4, coins: 80 }, ride: { text: "לרכוב 800 מטר", need: 800, coins: 60 }, story: { text: "לסיים משימה בסיפור", need: 1, coins: 80 }, stars: { text: "לזכות בכוכב חדש בסיפור", need: 1, coins: 70 }, nades: { text: "לזרוק 6 רימונים", need: 6, coins: 60 }, powers: { text: "להפעיל את הכוח המיוחד 4 פעמים", need: 4, coins: 60 }, races: { text: "לסיים מרוץ אופנועים", need: 1, coins: 80 }, clan: { text: "לתרום 50 מטבעות לקלאן", need: 50, coins: 60 },
};
/** Three missions a day, the same for everybody. */
export function missionsOf(day) { const ids = Object.keys(MISSIONS), out = []; let s = (day * 7919) % 2147483647; while (out.length < 3) { s = (s * 16807) % 2147483647; const id = ids[s % ids.length]; if (!out.includes(id)) out.push(id); } return out; }

/** item: what comes with it, that cannot be bought. */
export const TROPHIES = {
  first: { name: "צעד ראשון", text: "לנצח בקרב אחד", stat: "wins", need: 1, coins: 50 }, hunter: { name: "צייד", text: "100 חיסולים", stat: "kills", need: 100, coins: 200, item: "hat:horn" }, elite: { name: "עילית", text: "300 חיסולים", stat: "kills", need: 300, coins: 300, item: "paint:white" },
  thief: { name: "גנב דגלים", text: "להביא 15 דגלים", stat: "flags", need: 15, coins: 200, item: "cape:thief" }, king: { name: "מלך הגבעה", text: "10 דקות בעיגול", stat: "hill", need: 600, coins: 200, item: "hat:king" }, giant: { name: "קוטל ענקים", text: "לעבור את כל ששת הגלים", stat: "cleared", need: 1, coins: 250, item: "mask:giant" },
  stars: { name: "אספן כוכבים", text: "18 כוכבים בסיפור", stat: "stars", need: 18, coins: 250 }, legend: { name: "אגדת הזירה", text: "כל 36 הכוכבים בסיפור", stat: "stars", need: 36, coins: 500, item: "cape:legend" }, boom: { name: "ידיים חמות", text: "לזרוק 100 רימונים", stat: "nades", need: 100, coins: 150 },
  racer: { name: "אלוף המרוצים", text: "לנצח ב-3 מרוצים", stat: "raceWins", need: 3, coins: 250, item: "bike:champ" }, rider: { name: "רוכב", text: "לרכוב 20 קילומטר", stat: "ride", need: 20000, coins: 200 }, loyal: { name: "עמוד הקלאן", text: "לתרום 1000 מטבעות לקלאן", stat: "clan", need: 1000, coins: 200, item: "cape:clan" },
};
/** Adds what happened. mine.stats holds everything, mine.day only today. */
export function count(mine, today, what) { mine.stats ||= {}; if (mine.day?.day !== today) mine.day = { day: today, n: {}, got: [] }; for (const [k, v] of Object.entries(what)) if (v > 0) { mine.stats[k] = (mine.stats[k] || 0) + v; mine.day.n[k] = (mine.day.n[k] || 0) + v; } }
/** Trophies reached and not yet taken. */
export const newTrophies = (mine) => Object.keys(TROPHIES).filter((id) => !mine.trophies?.[id] && (mine.stats?.[TROPHIES[id].stat] || 0) >= TROPHIES[id].need);
