import { CATEGORIES } from "@/lib/onboarding/catalog";

/**
 * S9 · search words and demand terms (pure, unit-tested).
 * One entry per thing neighbours look for. `words` are what people type (English, Hinglish, Hindi in Devanagari);
 * `categories` are the catalog keys it finds (src/lib/onboarding/catalog.ts). The keys are also the only demand terms
 * ever shown to residents ("Swimming · 3 neighbours asked"); the SQL list private.demand_known_terms() must match
 * (synonyms.test.ts reads the migration and checks).
 */
export const SYNONYMS = {
  swimming: { words: ["swim", "swimming", "swimmer", "swimming coach", "तैराकी", "तैरना", "स्विमिंग"], categories: [] },
  dance: { words: ["dance", "dancing", "kathak", "bharatanatyam", "bollywood dance", "hip hop", "hiphop", "nritya", "नृत्य", "डांस", "कथक"], categories: ["dance"] },
  yoga: { words: ["yoga", "yog", "fitness", "zumba", "aerobics", "pilates", "योग", "फिटनेस", "जुम्बा"], categories: ["yoga_fitness"] },
  art: { words: ["art", "drawing", "painting", "sketching", "craft", "clay", "कला", "ड्रॉइंग", "पेंटिंग", "चित्रकारी"], categories: ["art_craft"] },
  music: { words: ["music", "singing", "guitar", "keyboard", "piano", "tabla", "vocal", "संगीत", "गाना", "म्यूजिक"], categories: ["music"] },
  tuition: { words: ["tuition", "tuitions", "tutor", "tutoring", "coaching", "homework", "maths", "math", "science", "ट्यूशन", "पढ़ाई"], categories: ["tuition", "tutoring_1on1"] },
  phonics: { words: ["phonics", "reading", "फोनिक्स"], categories: ["phonics"] },
  abacus: { words: ["abacus", "mental maths", "vedic maths", "अबेकस"], categories: ["abacus"] },
  chess: { words: ["chess", "शतरंज", "चेस"], categories: ["chess"] },
  coding: { words: ["coding", "programming", "robotics", "scratch", "python", "कोडिंग"], categories: ["coding"] },
  languages: { words: ["language", "languages", "french", "german", "spanish", "sanskrit", "भाषा"], categories: ["languages"] },
  public_speaking: { words: ["public speaking", "speaking", "debate", "elocution", "drama", "theatre", "theater"], categories: ["public_speaking"] },
  sports: { words: ["sports", "football", "cricket", "skating", "badminton", "tennis", "karate", "taekwondo", "खेलकूद", "क्रिकेट", "फुटबॉल"], categories: [] },
  tiffin: { words: ["tiffin", "dabba", "lunch box", "meal", "meals", "टिफिन", "खाना"], categories: ["tiffin"] },
  cake: { words: ["cake", "cakes", "bakery", "baking", "bakes", "cookies", "brownie", "केक", "बेकरी"], categories: ["cakes_bakes"] },
  snacks: { words: ["snack", "snacks", "samosa", "namkeen", "नाश्ता", "स्नैक्स"], categories: ["snacks"] },
  sweets: { words: ["sweets", "mithai", "laddoo", "ladoo", "मिठाई", "लड्डू"], categories: ["festive_sweets"] },
  pickles: { words: ["pickle", "pickles", "achaar", "achar", "अचार"], categories: ["pickles"] },
  healthy: { words: ["healthy", "salad", "millet", "diet food", "हेल्दी"], categories: ["healthy_meals"] },
  tailoring: { words: ["tailoring", "tailor", "stitching", "stitch", "alteration", "kurta", "blouse", "सिलाई", "दर्जी"], categories: ["tailoring"] },
  mehendi: { words: ["mehendi", "mehndi", "henna", "मेहंदी"], categories: ["mehendi"] },
  beauty: { words: ["beauty", "parlour", "parlor", "facial", "threading", "makeup", "ब्यूटी", "पार्लर"], categories: ["beauty"] },
  pets: { words: ["pet", "pets", "pet sitting", "dog walking", "dog", "cat", "पालतू"], categories: ["pet_sitting"] },
  candles: { words: ["candle", "candles", "diya", "diyas", "मोमबत्ती", "दीया"], categories: ["candles"] },
  jewellery: { words: ["jewellery", "jewelry", "earrings", "necklace", "गहने", "ज्वेलरी"], categories: ["jewellery"] },
  decor: { words: ["decor", "decoration", "home decor", "crafts", "सजावट"], categories: ["crafts_decor"] },
  plants: { words: ["plant", "plants", "gardening", "succulents", "पौधे", "बागवानी"], categories: ["plants"] },
  gifts: { words: ["gift", "gifts", "hamper", "return gifts", "तोहफ़े", "गिफ्ट"], categories: ["gifts"] },
  playdate: { words: ["playdate", "play date", "playgroup", "खेल"], categories: ["playdate"] },
  workshop: { words: ["workshop", "workshops", "वर्कशॉप"], categories: ["workshop"] },
  birthday: { words: ["birthday", "party", "birthday party", "बर्थडे", "जन्मदिन"], categories: ["birthday"] },
  movie: { words: ["movie", "movies", "story", "storytelling", "story time", "film", "कहानी", "फ़िल्म"], categories: ["movie_story"] },
} as const satisfies Record<string, { words: readonly string[]; categories: readonly string[] }>;

export type DemandTerm = keyof typeof SYNONYMS;
export const DEMAND_TERMS = Object.keys(SYNONYMS) as DemandTerm[];

export function isDemandTerm(v: unknown): v is DemandTerm {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(SYNONYMS, v);
}

/**
 * Lower case, Latin accents off ("Café" → "cafe"), Devanagari nukta and chandrabindu folded (ज़ → ज, मेहँदी → मेहंदी),
 * punctuation to spaces, spaces collapsed. Devanagari vowel signs are kept (they are letters there, not accents).
 */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/़/g, "")
    .replace(/ँ/g, "ं")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const isLatin = (s: string) => /^[a-z0-9 ]+$/.test(s);

/** Whole-word (Latin) or contained (Devanagari) match of a normalised phrase inside a normalised text. */
function contains(text: string, phrase: string): boolean {
  if (!phrase) return false;
  if (isLatin(phrase)) return ` ${text} `.includes(` ${phrase} `);
  return text.includes(phrase);
}

const NORMALISED: Array<[DemandTerm, string[]]> = DEMAND_TERMS.map((k) => [k, SYNONYMS[k].words.map(normalize)]);

/**
 * The demand term for something a neighbour typed: the entry whose longest word appears in it ("swimming for 6 year
 * old" → "swimming"), else null (the database then keeps the scrubbed text itself, admin-only).
 */
export function termOf(text: string): DemandTerm | null {
  const t = normalize(text);
  let best: DemandTerm | null = null;
  let len = 0;
  for (const [key, words] of NORMALISED) {
    for (const w of words) {
      if (w.length > len && contains(t, w)) {
        best = key;
        len = w.length;
      }
    }
  }
  return best;
}

export type CategoryLabel = { key: string; label: string };

/**
 * R5b · words for a whole kind of page. "food", "khana", "dinner" and "lunch" name no single category, so they found
 * nothing while a kitchen was live. Not demand terms: a neighbour's request still counts under "tiffin" and the rest.
 */
const WIDE: ReadonlyArray<{ words: string[]; categories: readonly string[] }> = [
  { words: ["food", "foods", "khane", "भोजन", "खाने"], categories: CATEGORIES.food },
  {
    words: ["khana", "khaana", "meal", "meals", "lunch", "dinner", "breakfast", "thali", "tiffin", "dabba", "खाना", "लंच", "डिनर", "थाली", "टिफिन"],
    categories: ["tiffin", "healthy_meals"],
  },
].map((w) => ({ ...w, words: w.words.map(normalize) }));

const CLASS_WORDS = ["class", "classes", "क्लास"].map(normalize);

/** Small words say nothing about what somebody looks for: "ghar ka khana" found Kathak through "ka", "for" every page. */
const SMALL = new Set(
  ["for", "the", "and", "with", "from", "near", "any", "need", "want", "some", "home", "ghar", "today", "tonight", "chahiye", "liye", "घर", "का", "के", "की", "में", "लिए", "आज", "चाहिए"]
    .map(normalize)
    .concat(CLASS_WORDS),
);

/**
 * A search query → what search_live() needs: the words to look for in names and bios (the query's own words and every
 * synonym of an entry they hit) and the catalog keys whose label (EN or HI) or synonyms match. "swim" finds the
 * swimming entry (a typed word that starts a synonym, 3+ letters), "नृत्य" finds dance.
 */
export function expandQuery(q: string, labels: CategoryLabel[]): { words: string[]; categories: string[] } {
  const nq = normalize(q).slice(0, 80);
  const words = new Set<string>();
  const categories = new Set<string>();
  if (!nq) return { words: [], categories: [] };
  // Two Latin letters are inside half of all names, so they count only when they are all there is ("PT").
  const tokens = nq.split(" ").filter((t) => t.length >= (isLatin(t) ? 3 : 2) && !SMALL.has(t));
  if (nq.length >= 2) words.add(nq);
  for (const t of tokens) words.add(t);
  for (const [key, list] of NORMALISED) {
    const hit = list.some((w) => contains(nq, w) || tokens.some((t) => t.length >= 3 && (w === t || w.startsWith(t))));
    if (!hit) continue;
    for (const w of list) words.add(w);
    for (const c of SYNONYMS[key].categories) categories.add(c);
  }
  // "classes" on its own means all of them; "dance classes" means dance.
  if (!tokens.length && nq.split(" ").some((t) => CLASS_WORDS.includes(t))) for (const c of CATEGORIES.class) categories.add(c);
  for (const w of WIDE) if (w.words.some((x) => tokens.includes(x))) for (const c of w.categories) categories.add(c);
  for (const { key, label } of labels) {
    const nl = normalize(label);
    if (!nl) continue;
    if (contains(nq, nl) || contains(nl, nq) || tokens.some((t) => t.length >= 3 && nl.split(" ").some((p) => p.startsWith(t)))) categories.add(key);
  }
  return { words: [...words].slice(0, 20), categories: [...categories].slice(0, 40) };
}
