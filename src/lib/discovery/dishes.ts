import { normalize } from "./synonyms";

/**
 * F3 (A23) · the words search_dishes() looks for in the names of dishes, from what a neighbour typed.
 * A kitchen writes "Rajma chawal" or "राजमा चावल"; a neighbour types "rajma", "rajmah" or "राजमा". Each line below is
 * one dish or ingredient in the spellings people use (Latin and Devanagari): a query that holds one of them looks for
 * all of them. A word that is on no line is still looked for as typed. Pure and unit-tested; it never runs in a browser.
 */
const SPELLINGS: ReadonlyArray<readonly string[]> = [
  ["rajma", "rajmah", "razma", "राजमा"],
  ["chole", "chhole", "chola", "chana", "channa", "chane", "छोले", "चना", "चने"],
  ["dal", "daal", "dhal", "दाल"],
  ["chawal", "chaawal", "rice", "चावल", "राइस"],
  ["roti", "rotis", "chapati", "chapatti", "chapathi", "phulka", "रोटी", "चपाती", "फुलका"],
  ["paratha", "parantha", "parotha", "pratha", "paratha", "पराठा", "परांठा", "पराठे", "परांठे"],
  ["paneer", "panir", "पनीर"],
  ["sabzi", "sabji", "subzi", "sabzee", "सब्जी"],
  ["aloo", "alu", "aaloo", "potato", "आलू"],
  ["gobi", "gobhi", "cauliflower", "गोभी"],
  ["bhindi", "bhendi", "okra", "भिंडी"],
  ["kadhi", "kadi", "karhi", "कढी"],
  ["khichdi", "khichri", "khichadi", "खिचडी"],
  ["pulao", "pulav", "pulaao", "pilaf", "पुलाव"],
  ["biryani", "biriyani", "briyani", "बिरयानी"],
  ["thali", "thaali", "थाली"],
  ["poha", "pohe", "पोहा"],
  ["upma", "उपमा"],
  ["idli", "idly", "इडली"],
  ["dosa", "dosai", "dose", "डोसा"],
  ["sambar", "sambhar", "सांभर"],
  ["puri", "poori", "पूरी"],
  ["bhatura", "bhature", "bhatoora", "भटूरा", "भटूरे"],
  ["kulcha", "kulche", "कुलचा", "कुलचे"],
  ["pav bhaji", "pao bhaji", "पाव भाजी"],
  ["samosa", "samose", "समोसा", "समोसे"],
  ["kachori", "kachauri", "कचौरी", "कचौडी"],
  ["pakora", "pakoda", "pakode", "bhajiya", "पकोडा", "पकोडे"],
  ["dhokla", "ढोकला"],
  ["momos", "momo", "मोमो", "मोमोज"],
  ["chaat", "chat", "चाट"],
  ["raita", "रायता"],
  ["dahi", "curd", "yogurt", "दही"],
  ["lassi", "लस्सी"],
  ["chai", "chaay", "tea", "चाय"],
  ["laddoo", "ladoo", "laddu", "ladu", "लड्डू"],
  ["barfi", "burfi", "बर्फी"],
  ["halwa", "halva", "हलवा"],
  ["kheer", "khir", "payasam", "खीर"],
  ["gulab jamun", "gulabjamun", "गुलाब जामुन"],
  ["gujiya", "gujia", "गुजिया"],
  ["jalebi", "जलेबी"],
  ["rasgulla", "rosogolla", "रसगुल्ला"],
  ["kaju katli", "kaju katri", "काजू कतली"],
  ["achaar", "achar", "pickle", "अचार"],
  ["chutney", "chatni", "चटनी"],
  ["papad", "papadum", "पापड"],
  ["namkeen", "mathri", "नमकीन", "मठरी"],
  ["cake", "cakes", "केक"],
  ["cookies", "cookie", "biscuit", "biscuits", "कुकीज", "बिस्कुट"],
  ["brownie", "brownies", "ब्राउनी"],
  ["bread", "ब्रेड"],
  ["sandwich", "sandwiches", "सैंडविच"],
  ["pasta", "पास्ता"],
  ["pizza", "पिज्जा"],
  ["salad", "सलाद"],
  ["soup", "सूप"],
  ["egg", "eggs", "anda", "ande", "अंडा", "अंडे"],
  ["palak", "spinach", "पालक"],
  ["matar", "mutter", "peas", "मटर"],
  ["baingan", "brinjal", "बैंगन"],
  ["kofta", "kofte", "कोफ्ता"],
  ["korma", "kurma", "कोरमा"],
  ["makhani", "makhni", "मखनी"],
  ["masala", "मसाला"],
].map((line) => [...new Set(line.map(normalize))]);

const isLatin = (s: string) => /^[a-z0-9 ]+$/.test(s);

/** Words that are in half of all menus or name no dish: "ghar ka khana" must not find every kitchen through "ka". */
const SMALL = new Set(
  ["for", "the", "and", "with", "from", "near", "any", "need", "want", "some", "home", "ghar", "today", "tonight", "chahiye", "liye", "class", "classes", "food", "khana", "fresh", "special", "घर", "का", "के", "की", "में", "लिए", "आज", "चाहिए", "और"].map(
    normalize,
  ),
);

/**
 * "rajma chawal" → ["rajma", "rajmah", "razma", "राजमा", "chawal", "chaawal", "rice", "चावल", "राइस"].
 * A Latin word needs 3 letters, a Devanagari one 2. At most 40 words (the database takes no more).
 */
export function dishWords(q: string): string[] {
  const nq = normalize(q).slice(0, 80);
  if (!nq) return [];
  const out = new Set<string>();
  const tokens = nq.split(" ").filter((t) => t.length >= (isLatin(t) ? 3 : 2) && !SMALL.has(t));
  for (const t of tokens) out.add(t);
  const padded = ` ${nq} `;
  for (const line of SPELLINGS) {
    const hit = line.some((w) => (w.includes(" ") || isLatin(w) ? padded.includes(` ${w} `) : tokens.includes(w)));
    if (hit) for (const w of line) out.add(w);
  }
  return [...out].slice(0, 40);
}
