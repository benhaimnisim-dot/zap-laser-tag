// The story, for one player: four chapters of three missions. Plain data and rules, no drawing.
import { BEASTS } from "./rules.js?v=14";

export const LIVES = 3;
/** Who speaks on the radio. */
export const VOICES = { nona: { name: "נונה", face: "yaar-f" }, boni: { name: "בוני", face: "kerach-m" }, teeth: { name: "שיניים", face: "gachal-f" }, storm: { name: "סופה", face: "chol-f" }, forest: { name: "ענק היער", face: "yaar-m" }, king: { name: "מלך הקרן", face: "tzel-m" } };
/*
  Steps of a mission: go (reach a place), beat (n creatures), pick (n shards), hold (stand in a circle for secs),
  free (open a cage; a friend joins), ride (gates in time), boss. crowd: how many creatures are around at once.
*/
export const CHAPTERS = [
  { id: 1, name: "לילה בנמל", map: "port", prize: "paint:core", hurt: 0.5, skill: 0, kinds: ["gachal", "tzel"], guns: ["pulse", "pulse", "storm"], text: "הליבה היא הלב של הזירה, וממנה מגיע האור לכל הנשקים. הלילה כנופיית הקרן גנבה אותה ושברה אותה לארבעה חלקים. החלק הראשון מחביא את עצמו בנמל.", missions: [
    { id: "1a", name: "האור כבה", par: 80, text: "לפגוש את נונה בנמל ולפנות את השומרים.", steps: [
      { do: "go", crowd: 0, say: [["nona", "שומעים אותי? כאן נונה. האור בנמל כבה, ואני צריכה עזרה."], ["nona", "יש עיגול מואר על המכ״ם. ניפגש שם."]] },
      { do: "beat", n: 5, crowd: 2, say: [["nona", "הם ראו אותנו! אלה השומרים של הקרן."]] },
      { do: "go", crowd: 1, say: [["nona", "יפה מאוד. המכולה שלהם קרובה, בואו נציץ."]] }] },
    { id: "1b", name: "מכולה מספר תשע", par: 110, text: "לאסוף שלושה תאי אנרגיה ולפתוח איתם את המכולה.", steps: [
      { do: "pick", n: 3, crowd: 2, word: ["תאים", "תא"], say: [["nona", "המנעול צריך שלושה תאי אנרגיה. הם מפוזרים בין המכולות."]] },
      { do: "hold", secs: 20, crowd: 3, say: [["nona", "מצוין. עכשיו לעמוד בעיגול עד שהמנעול נפתח."], ["teeth", "מי נוגע לי במכולה?!"]] }] },
    { id: "1c", name: "שיניים", par: 100, boss: { who: "teeth", kind: "gachal", sex: "f", hp: 380, gun: "burst", big: 1.55, mask: "oni" }, text: "שיניים שומרת על החלק הראשון של הליבה. היא חזקה מקרוב, אז כדאי לשמור מרחק.", steps: [
      { do: "beat", n: 5, crowd: 3, say: [["teeth", "רוצים את האור? קודם תעברו את החבורה שלי."]] },
      { do: "boss", crowd: 1, say: [["teeth", "טוב, נמאס לי. אני באה בעצמי!"], ["nona", "היא מסוכנת מקרוב. לירות ולזוז!"]], end: [["nona", "החלק הראשון אצלנו! הנשק שלך מתחיל לזהור בצבע של הליבה."]] }] }] },
  { id: 2, name: "הכפר השקט", map: "village", prize: "cape:shade", hurt: 0.58, skill: 0, kinds: ["chol", "tzel"], guns: ["pulse", "storm", "burst"], text: "בכפר במדבר אף אחד לא יוצא מהבית. הקרן סגרה כאן מישהו בכלוב, ונונה בטוחה שהוא יודע איפה החלק השני.", missions: [
    { id: "2a", name: "מישהו בכלוב", par: 115, text: "למצוא את הכלוב, לשחרר את בוני ולברוח יחד.", steps: [
      { do: "free", secs: 5, crowd: 2, say: [["nona", "יש כאן כלוב, ומישהו בפנים. לעמוד לידו עד שהוא נפתח."]] },
      { do: "beat", n: 6, crowd: 3, say: [["boni", "סוף סוף! אני בוני. תנו לי נשק ואני איתכם."]] },
      { do: "go", crowd: 1, say: [["boni", "מכירים קיצור דרך? אני מכיר. אחריי!"]] }] },
    { id: "2b", name: "לשמור על הכיכר", par: 170, pal: true, text: "בוני מתקן את האנטנה. בינתיים צריך להחזיק את הכיכר.", steps: [
      { do: "go", crowd: 1, say: [["boni", "אם נדליק את האנטנה, נראה איפה החלק השני."]] },
      { do: "hold", secs: 35, crowd: 4, say: [["boni", "אני מתקן, אתם שומרים. עסקה טובה!"]] },
      { do: "beat", n: 5, crowd: 3, say: [["storm", "כיביתי לכם את השמש, אכבה גם את האנטנה."]] }] },
    { id: "2c", name: "סופה", par: 120, pal: true, boss: { who: "storm", kind: "chol", sex: "f", hp: 560, gun: "storm", big: 1.6, mask: "gas" }, text: "סופה מסנוורת בחול את כל מי שקרוב אליה. בוני בא איתך.", steps: [
      { do: "pick", n: 2, crowd: 3, word: ["תאים", "תא"], say: [["nona", "שני תאים ליד הבאר. קחו אותם לפני שהיא חוזרת."]] },
      { do: "boss", crowd: 2, say: [["storm", "עיניים עצומות, חברים. זה הולך לשרוף."], ["boni", "כשהיא מניפה ידיים, להתרחק!"]], end: [["boni", "איזה יופי! חצי מהליבה כבר אצלנו."]] }] }] },
  { id: 3, name: "המרדף בעמק", map: "valley", prize: "bike:night", hurt: 0.66, skill: 1, kinds: ["yaar", "barak"], guns: ["storm", "pulse", "beam"], text: "החלק השלישי בדרך החוצה מהעיר, על אופנוע. מי שרוצה לתפוס אותו, צריך להיות מהיר יותר.", missions: [
    { id: "3a", name: "על שני גלגלים", par: 100, text: "לעבור תשעה שערים על אופנוע לפני שהזמן נגמר.", steps: [
      { do: "ride", gates: 9, secs: 80, crowd: 0, say: [["nona", "הם בורחים! יש לך אופנוע. לעבור בכל השערים, מהר!"]] },
      { do: "beat", n: 4, crowd: 3, say: [["nona", "חתכת אותם! עכשיו לרדת ולסיים את זה."]] }] },
    { id: "3b", name: "אורות ביער", par: 165, pal: true, text: "חמישה רסיסים נפלו בין העצים. אפשר לרכוב ביניהם.", steps: [
      { do: "pick", n: 5, crowd: 3, say: [["boni", "הם הפילו רסיסים בדרך. חמישה, אם ספרתי נכון."], ["nona", "יש אופנועים בסביבה, חבל ללכת ברגל."]] },
      { do: "beat", n: 6, crowd: 4, say: [["nona", "מארב! הם חיכו לנו."]] }] },
    { id: "3c", name: "ענק היער", par: 130, pal: true, boss: { who: "forest", kind: "yaar", sex: "m", hp: 850, gun: "boom", big: 2.1, mask: "giant" }, text: "הוא גדול, הוא איטי, והוא יורה בבזוקה. לא לעמוד במקום.", steps: [
      { do: "go", crowd: 2, say: [["nona", "האדמה רועדת. הוא ממש קרוב."]] },
      { do: "boss", crowd: 2, say: [["forest", "קטנים. רועשים. מעצבנים."], ["boni", "אה. לא אמרתם שהוא כזה גדול."]], end: [["nona", "נשאר רק חלק אחד. הוא אצל המלך עצמו."]] }] }] },
  { id: 4, name: "מלך הקרן", map: "city", prize: "hat:core", hurt: 0.74, skill: 1, kinds: ["tzel", "gachal", "barak"], guns: ["storm", "burst", "beam"], text: "העיר חשוכה, והמלך מחכה בכיכר עם החלק האחרון. הגיע הזמן להחזיר את האור.", missions: [
    { id: "4a", name: "עיר בלי אור", par: 140, pal: true, text: "להדליק מחדש שלושה גנרטורים ברחבי העיר.", steps: [
      { do: "hold", secs: 12, crowd: 3, say: [["nona", "שלושה גנרטורים. נדליק אותם והוא לא יוכל להתחבא."]] },
      { do: "hold", secs: 14, crowd: 3, say: [["boni", "אחד דולק! הלאה."]] },
      { do: "hold", secs: 16, crowd: 4, say: [["king", "תיהנו מהאור. זה לא יימשך."]] }] },
    { id: "4b", name: "בוני נעלם", par: 150, text: "המלך לקח את בוני. למצוא אותו ולצאת משם.", steps: [
      { do: "beat", n: 6, crowd: 4, say: [["king", "החבר הלבן שלכם מתארח אצלי. בואו לקחת אותו."]] },
      { do: "free", secs: 7, crowd: 3, say: [["nona", "אני רואה את הכלוב. מהר, לפני שמגיעים עוד!"]] },
      { do: "pick", n: 3, crowd: 4, say: [["boni", "הם לא ידעו שאני מקשיב. שלושה רסיסים, ואני יודע איפה."]] }] },
    { id: "4c", name: "הקרב על הליבה", par: 170, pal: true, boss: { who: "king", kind: "tzel", sex: "m", hp: 1200, gun: "beam", big: 1.8, mask: "skull", hat: "crown" }, text: "הקרב האחרון. המלך קורא לתגבורת כשקשה לו.", steps: [
      { do: "beat", n: 6, crowd: 4, say: [["king", "הגעתם רחוק. חבל שזה נגמר כאן."]] },
      { do: "boss", crowd: 3, say: [["king", "האור שייך לי!"], ["nona", "זה הרגע שלנו. כולם יחד!"]], end: [["nona", "הליבה שלמה. תראו, האור חוזר לכל הזירה!"], ["boni", "אז... מי מזמין פיצה?"]] }] }] },
];
export const TALES = CHAPTERS.flatMap((c) => c.missions.map((m, i) => ({ ...m, chapter: c, map: c.map, last: i === c.missions.length - 1 })));
export const taleOf = (id) => TALES.find((m) => m.id === id);
/** Stars are bits: 1 finished, 2 without falling, 4 in time. done: { id: bits } */
export const starsOf = (bits) => [1, 2, 4].filter((b) => (bits | 0) & b).length;
export const bitsFor = (m, falls, secs) => 1 | (falls ? 0 : 2) | (secs <= m.par ? 4 : 0);
export const isOpen = (id, done = {}) => { const i = TALES.findIndex((m) => m.id === id); return i === 0 || (i > 0 && !!done[TALES[i - 1].id]); };
/** The next mission to play. */
export const nextTale = (done = {}) => TALES.find((m) => !done[m.id]) || null;
export const starCount = (done = {}) => TALES.reduce((n, m) => n + starsOf(done[m.id]), 0);
/** Keeps the result. Returns what is new: { stars, coins, item }. */
export function keepTale(mine, m, bits) {
  const done = (mine.story ||= {}), had = done[m.id] | 0, fresh = bits & ~had; done[m.id] = had | bits; const coins = (fresh & 1 ? (m.boss ? 150 : 70) : 0) + (fresh & 2 ? 50 : 0) + (fresh & 4 ? 50 : 0), item = m.last && fresh & 1 && !mine.owned[m.chapter.prize] ? m.chapter.prize : null; if (item) mine.owned[item] = 1;
  return { stars: starsOf(fresh), coins, item };
}
const NAMES = ["שאגה", "ניב", "רעם", "טופר", "להב", "סלע", "חץ"];
/** Seven creatures of the gang, the first of them the boss if there is one, and maybe a friend. */
export function crewOf(m) {
  const c = m.chapter, base = { hat: "none", mask: "half", cape: "black", shield: "light", paint: "none", bike: "street" }, bots = NAMES.map((name, i) => ({ id: "bot" + i, bot: true, name, level: 1, look: { ...base, kind: c.kinds[i % c.kinds.length], sex: i % 2 ? "f" : "m", gun: c.guns[i % c.guns.length], mask: ["half", "robot", "none"][i % 3] } }));
  if (m.boss) { const q = m.boss; bots[0].name = VOICES[q.who].name; bots[0].look = { ...bots[0].look, kind: q.kind, sex: q.sex, gun: q.gun, mask: q.mask, hat: q.hat || "none", cape: "ember" }; }
  if (m.pal || m.steps.some((s) => s.do === "free")) bots.push({ id: "pal0", bot: true, name: "בוני", level: 1, look: { ...base, kind: "kerach", sex: "m", gun: "pulse", mask: "none", hat: "bandana", cape: "none" } });
  return bots.map((b) => ({ ...b, look: { ...b.look, kind: Object.hasOwn(BEASTS, b.look.kind) ? b.look.kind : "tzel" } }));
}
/** May creature number i (0 to 6) come out now? got: how many fell in this step. */
export function comesOut(m, step, i, got, extra = 0) {
  if (m.boss && i === 0) return step.do === "boss" && !got; const rank = i - (m.boss ? 1 : 0), crowd = (step.crowd || 0) + extra; return rank < (step.do === "beat" ? Math.min(crowd, step.n - got) : crowd);
}
