/**
 * What a public page may say (S-AUDIT 2a). One place for every word list; the database holds the same patterns
 * (private.content_rule) and refuses what the app misses. content.test.ts fails if the two differ, and runs one list of
 * example texts through both. Whole words only, in English, Hinglish and Hindi. Pure: no imports, so a form can load it on demand.
 *
 * Patterns use only what JavaScript and Postgres read the same way, and never a single quote.
 */

/** Never on Aangan (V1): meat, fish, baby food. Checked on food pages. */
const MEAT = [
  "chickens?", "mutton", "meats?", "keema|kheema|qeema", "fish|fishes", "prawns?", "shrimps?", "crabs?", "non[ -]?veg", "non[ -]?vegetarian",
  "pork", "beef", "lamb", "seafood", "bacon", "sausages?", "salami", "pepperoni", "tuna", "murgh?|murga|murgi", "mach+h?h?li|macchi|machhi", "gosh?th?",
  "jhinga|jheenga", "bakra|bakre", "rogan josh", "nihari", "baby foods?", "infants?", "cerelac", "weaning", "shishu aa?haar",
  "चिकन", "मटन", "मुर्ग|मुर्गा|मुर्गे|मुर्गी", "मछली|मछलियाँ|मच्छी", "मांस|माँस", "मांसाहारी|मासाहारी", "मीट", "गोश्त", "कीमा", "झींगा|झिंगा", "केकडा", "बकरा|बकरे",
  "फिश", "नॉन[ -]?वेज", "बेबी फूड", "शिशु आहार",
];
/** Saying what she does NOT make is fine: "No onion, garlic or meat", "chicken nahi", "मछली नहीं", "meat-free". */
const M = MEAT.join("|");
const ANY = `(?:${M}|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन)`;
const AND = "(?: ?, ?(?:no|and|or) | (?:and|or|nor|aur|ya|और|या)(?: no)? | ?[/&+] ?)";
const LIST = `${ANY}(?:(?: ?, ?${ANY})*${AND}${ANY})*`;
const MEAT_OK = [
  `(?:no|not|non|without|never|zero|bina|बिना)(?: (?:any|use|using|cook|cooking|sell|selling|serve|serving|make|making|do|handle|keep))* ${LIST}`,
  `${LIST}(?: (?:is|are))? (?:not|never) (?:used?|cooked|sold|made|served|allowed|kept|handled|available)`,
  `${LIST}(?: (?:bilkul|hum|बिल्कुल|हम))? (?:nahin?|nhi|नहीं|नही)`,
  `(?:${M})[ -]free`,
  "(?:fish|crab)[ -]?(?:shaped?|themed?)",
];

/** Food has its own page type, where the FSSAI number is checked. Refused on service and made-at-home pages. */
const FOOD = [
  "foods?", "pickles?", "achaa?r", "chutneys?", "jams?", "cakes?", "cupcakes?", "cookies?", "biscuits?", "brownies?", "muffins?", "breads?", "chocolates?",
  "sweets|sweet (?:box|boxes|dish|dishes|hampers?)", "mithai", "lad+oos?|lad+us?", "barfi|burfi", "halwa", "chikki", "namkeen", "snacks?", "mathri", "khakhra",
  "papad", "masala", "spices?", "ghee", "honey", "tif+[iea]ns?", "dabbas?", "meals?", "thalis?", "catering|caterers?", "cloud kitchen", "lunch ?box(?:es)?",
  "bir+iyani|bir+yani", "pulao", "curry|curries", "paneer", "para(?:n)?thas?", "rotis?", "chapa(?:t)?tis?", "samosas?", "pakod?r?as?", "momos?", "pizzas?", "burgers?",
  "pasta", "noodles", "sandwich(?:es)?", "idlis?", "dosas?", "upma", "dhoklas?", "kachoris?", "gujiyas?", "modaks?", "chaat", "kh?ichdi", "sab[zj]i", "rajma", "chole",
  "ke?babs?|kababs?", "tikkas?", "kheer", "gulab jamuns?", "jalebis?", "desserts?", "pastry|pastries", "dough?nuts?|donuts?", "puddings?", "ice[ -]?creams?", "juices?",
  "smoothies?", "lassi", "dry ?fruits?", "khana", "chicken", "mutton", "keema|kheema|qeema", "prawns?", "murgh?|murga|murgi", "gosh?t", "non[ -]?veg", "seafood",
  "fish (?:fry|curry|tikka|fingers?|cutlets?|pickle|pakora)", "egg (?:curry|rolls?|bhurji)", "omelettes?", "baby foods?", "infant (?:food|formula|cereal)",
  "खाना", "फूड", "टिफिन", "डब्बा|डब्बे", "थाली", "मील्?स?", "केटरिंग|कैटरिंग", "बिरयानी", "पुलाव", "पनीर", "पराठा|पराठे|परांठा|परांठे", "रोटी|रोटियाँ", "समोसा|समोसे",
  "पकोडा|पकोडे|पकौडा|पकौडे", "मोमो|मोमोज", "पिज्जा", "बर्गर", "अचार", "चटनी", "केक", "कुकी|कुकीज", "बिस्कुट", "ब्राउनी", "चॉकलेट", "मिठाई|मिठाइयाँ|मिठाइयां", "लड्डू", "बर्फी",
  "हलवा", "नमकीन", "स्नैक्स", "पापड", "मसाला|मसाले", "घी", "शहद", "चिकन", "मटन", "मछली", "मुर्गा|मुर्गी", "गोश्त", "कीमा", "नॉन[ -]?वेज",
];
/** Puja and rakhi thalis, a cake topper, a chocolate wax, pet food, a meal plan: not food for sale. */
const THALI_OK = [
  "(?:pooja|puja|aa?rti|rakhi|raksha bandhan|karwa chauth|diwali|wedding|engagement|ring|haldi|mehendi|tilak|roka|decorat(?:ive|ed)|embroidered|painted) (?:ki )?thalis?",
  "thalis? (?:decoration|decorating|decor|making|painting|covers?|sets?)", "(?:पूजा|आरती|राखी|दिवाली|सजावटी) (?:की )?थाली", "थाली (?:सजाना|सजावट)",
];
const FOOD_OK = [
  ...THALI_OK,
  "(?:pet|dog|cat|bird|fish|plant|junk|fast) foods?", "foods? (?:for|to) (?:your |the )?(?:pets?|dogs?|cats?|birds?|fish)", "foods?[ -]?(?:grade|safe|allerg(?:y|ies)|photography|stylists?|styling|habits?|processors?)",
  "(?:pet|dog|cat|bird) (?:treats?|snacks?|biscuits?)", "meal[ -]plan(?:s|ner|ners|ning)?", "jam sessions?", "spice up", "curry (?:leaf|leaves|patta)",
  "(?:chocolate|honey|milk|fruit|lemon|coffee) (?:wax|waxing|facials?|manicure|pedicure|spa|masks?|scrubs?)",
  "(?:foods?|cakes?|cupcakes?|cookies?|breads?|chocolates?|honey|spices?|masala|lunch ?box(?:es)?|tif+[iea]ns?|dabbas?|ice[ -]?creams?|pizzas?|burgers?|donuts?|momos?|pastry|biscuits?|desserts?|meals?|snacks?)[ -]?(?:toppers?|stands?|cutters?|moulds?|jars?|covers?|bags?|holders?|racks?|candles?|soaps?|scented|scents?|fragrances?|shaped?|colou?r(?:ed|s)?|magnets?|toys?|earrings?|keychains?|embroidery|prints?|printed|plants?|seeds?)",
  "चिकन(?:कारी| कुर्ता| कुर्ते| कुर्ती| वर्क| साडी| सूट| की कढाई| कढाई)", "पेट फूड|डॉग फूड",
];

/** A class or an event can teach cooking ("Baking class", "Biryani workshop"); these words mean food for sale. */
const SELLING = [
  "tif+[iea]ns?", "dabbas?", "meals?", "thalis?", "catering|caterers?", "(?:pre[ -]?)?orders?", "home deliver(?:y|ies)", "per (?:plate|kg)", "(?:half|full) plate", "cloud kitchen",
  "टिफिन", "डब्बा|डब्बे", "थाली", "मील्स", "केटरिंग|कैटरिंग", "ऑर्डर|आर्डर", "होम डिलीवरी",
];
const SELLING_OK = [
  ...THALI_OK,
  "(?:in|out of|by)(?: [a-z]+){0,2} order", "orders? of", "(?:ascending|descending|alphabetical|number|word|reverse|higher|lower|first|second|counting) order", "law and order",
  "(?:bring|carry|send|pack|own)(?: [a-z]+){0,3} (?:tif+[iea]ns?|dabbas?|meals?)", "(?:tif+[iea]ns?|dabbas?)[ -]?(?:breaks?|time|bags?|covers?)", "अपना (?:टिफिन|डब्बा)",
  "meal[ -]plan(?:s|ner|ners|ning)?", "(?:before|after|between|during)(?: your| a| the)? meals?", "meals? (?:is |are |not )*(?:included|provided)",
];

/** PRD "Still out of scope": refused on service and made-at-home pages. "aromatherapy" passes, "therapy" doesn't. */
const NOGO = [
  "day ?care", "creche", "crèche", "pre-?school", "play ?school", "medical", "clinic", "clinical", "physio", "physiotherapy",
  "physiotherapist", "therapy", "therapist", "medicines?", "supplements?", "alcohol", "liquor", "investments?", "mutual funds?",
  "loans?", "insurance", "to-?let", "flat for rent", "room for rent", "second-?hand", "pre-?owned",
];

/** Public pages show the tower only (locked rule 10). Towers A1 to A6 and B1 to B24. "Grade 5", "B2 since 2019", "Flat 20% off" pass. */
const T = "(?:a ?-? ?[1-6]|b ?-? ?(?:1[0-9]|2[0-4]|[1-9]))";
const TJ = "(?:a-?[1-6]|b-?(?:1[0-9]|2[0-4]|[1-9]))";
const NOT_FLAT = "(?!\\d)(?![:.]\\d)(?! ?[%/])(?! ?(?:gsm|sheets?|pages?|years?|yrs?|months?|days?|mins?|minutes?|hours?|hrs?|am|pm|rs|rupees|percent|off|discount|cashback|per|sq|ml|gm|kgs?|kids|children|students|seats|batch|only)(?![a-z]))";
const ROUND = "(?!\\d{0,2}[05]0(?!\\d))(?!(?:19|20)\\d\\d(?!\\d))";
const FLAT = [
  `${TJ}[-/]\\d{2,4}${NOT_FLAT}`,
  `${T} ?[-/] ?${ROUND}\\d{3,4}${NOT_FLAT}`,
  `${TJ}(?: ?[,:#] ?| )${ROUND}\\d{3,4}${NOT_FLAT}`,
  "(?:a[1-6]|b(?:1[0-9]|2[0-4]|[1-9]))\\d{3,4}",
  "(?:flats?|apartment|apt|house|फ्लैट|फ्लेट|मकान|घर) ?(?:nos?|number|num|नं|नंबर|नम्बर)[ .:#-]{0,3}(?:[ab]\\d{1,2}[ /-]{0,3})?\\d{2,4}",
  `(?:flat|apartment|apt|फ्लैट|फ्लेट)[ .:#-]{1,3}${ROUND}\\d{2,4}${NOT_FLAT}`,
  `${ROUND}\\d{3,4} ?[-/] ?(?:tower ?)?${TJ}`,
  `${ROUND}\\d{3,4} ?,? ?(?:tower|टावर) ?${TJ}`,
];
/** Ten digits from 6 to 9, with or without +91, spaces, dots or dashes; not "Classes 6-7 7-8 8-9 9-10". */
const PHONE = ["(?:\\+?91|0)?[ ().-]{0,3}(?=\\d{2,10}(?:[ ().-]{1,3}\\d{2,8}){0,4}(?!\\d))[6-9](?:[ ().-]{0,3}\\d){9}(?!\\d)"];

/** Same names as private.content_rule(). Every list is tried as whole words. */
export const CONTENT_RULES = {
  meat: M,
  meat_ok: MEAT_OK.join("|"),
  food: FOOD.join("|"),
  food_ok: FOOD_OK.join("|"),
  selling: SELLING.join("|"),
  selling_ok: SELLING_OK.join("|"),
  nogo: NOGO.join("|"),
  flat: FLAT.join("|"),
  phone: PHONE.join("|"),
} as const;

const EDGE = "\\p{L}\\p{N}_\\u0900-\\u0963\\u0966-\\u097F";
const made = new Map<string, RegExp>();
function rule(name: keyof typeof CONTENT_RULES, flags: string): RegExp {
  const key = `${name}/${flags}`;
  let r = made.get(key);
  if (!r) made.set(key, (r = new RegExp(`(?<![${EDGE}])(${CONTENT_RULES[name]})(?![${EDGE}])`, flags)));
  r.lastIndex = 0;
  return r;
}

/** One spelling for both engines: composed letters, Hindi digits as 0-9, no nukta, no invisible characters, one kind of dash, single spaces. */
export function contentNorm(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFKC")
    .replace(/[\u00AD\u200B-\u200F\u2060\uFEFF\u093C]/g, "")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/\s+/g, " ")
    .trim();
}

export type ContentKind = "flat" | "phone" | "food_rules" | "made_food" | "class_food" | "nogo";
export type ContentProblem = { kind: ContentKind; word: string };
export const CONTENT_KINDS: readonly ContentKind[] = ["flat", "phone", "food_rules", "made_food", "class_food", "nogo"];

function find(text: string, list: "meat" | "food" | "selling" | "nogo" | "flat" | "phone", ok?: "meat_ok" | "food_ok" | "selling_ok"): string | null {
  const left = ok ? text.replace(rule(ok, "giu"), " ~ ") : text;
  return left.match(rule(list, "iu"))?.[1]?.trim() ?? null;
}

/** The first thing on a page of this type that can't be there, with the word itself. null = fine. */
export function contentProblem(type: string | null | undefined, ...texts: (string | null | undefined)[]): ContentProblem | null {
  for (const raw of texts) {
    const text = contentNorm(raw);
    if (!text) continue;
    const hit = (kind: ContentKind, word: string | null) => (word ? { kind, word } : null);
    const p =
      hit("flat", find(text, "flat")) ??
      hit("phone", find(text, "phone")) ??
      (type === "food"
        ? hit("food_rules", find(text, "meat", "meat_ok"))
        : type === "service" || type === "made"
          ? (hit("nogo", find(text, "nogo")) ?? hit("made_food", find(text, "food", "food_ok")))
          : hit("class_food", find(text, "selling", "selling_ok")));
    if (p) return p;
  }
  return null;
}

/** A refusal by the database, as the same thing the app would say. The word is missing only for a flat or phone number. */
export function contentRefused(error: { code?: string; hint?: string | null; details?: string | null } | null | undefined): ContentProblem | null {
  const kind = CONTENT_KINDS.find((k) => k === error?.hint);
  return error?.code === "23514" && kind ? { kind, word: error.details || "…" } : null;
}
