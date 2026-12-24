/**
 * What a public page may say (S-AUDIT 2a). One place for every word list; the database holds the same patterns
 * (private.content_rule) and refuses what the app misses. content.test.ts fails if the two differ, and runs one list of
 * example texts through both. Whole words only, in English, Hinglish and Hindi. Pure: no imports, so a form can load it on demand.
 *
 * Patterns use only what JavaScript and Postgres read the same way, never a single quote, and no lookbehind (an iPhone
 * older than iOS 16.4 can't read it).
 */

/** Lists are typed with plain spaces; a hyphen counts as one ("home-delivery"). Hindi: one spelling of the nasal dot. */
const list = (words: readonly string[]) =>
  words.join("|").replace(/\[ -\]| /g, "\u0001").replaceAll("\u0001", "[ -]").replaceAll("ँ", "ं");

/** Never on Aangan (V1): meat, fish, baby food. Checked on food pages. */
const MEAT = [
  "chickens?", "mutton", "meats?", "keema|kheema|qeema", "fish|fishes", "prawns?", "shrimps?", "crabs?", "non[ -]?veg", "non[ -]?vegetarian",
  "pork", "beef", "lamb", "seafood", "bacon", "sausages?", "salami", "pepperoni", "tuna", "murgh?|murga|murgi", "mach+h?h?li|macchi|machhi", "gosh?th?",
  "jhinga|jheenga", "bakra|bakre", "rogan josh", "nihari", "baby foods?", "infants?", "cerelac", "weaning", "shishu aa?haar",
  "चिकन", "मटन", "मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों", "मछली|मछलिय(?:ां|ों)|मच्छी", "मांस|माँस", "मांसाहारी|मासाहारी", "मीट", "गोश्त", "कीमा", "झींगा|झिंगा", "केकडा", "बकरा|बकरे",
  "फिश", "नॉन[ -]?वेज", "बेबी फूड", "शिशु आहार",
];
/** Saying what she does NOT make is fine: "No onion, garlic or meat", "chicken nahi", "मछली नहीं", "meat-free". */
const M = list(MEAT);
const ANY = `(?:${M}|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन)`;
const AND = "(?: ?, ?(?:no|and|or) | (?:and|or|nor|aur|ya|और|या)(?: no)? | ?[/&+] ?)";
const LIST = `${ANY}(?:(?: ?, ?${ANY})*${AND}${ANY})*`;
const MEAT_OK = [
  `(?:no|not|non|don.?t|dont|doesn.?t|without|never|zero|free (?:from|of)|bina|बिना)(?: (?:any|use|using|cook|cooking|sell|selling|serve|serving|make|making|do|handle|keep))* ${LIST}`,
  `${LIST}(?: (?:is|are))? (?:not|never) (?:used?|cooked|sold|made|served|allowed|kept|handled|available)`,
  `${LIST}(?: (?:bilkul|hum|बिल्कुल|हम))? (?:nahin?|nhi|नहीं|नही)`,
  `(?:${M})[ -]free`,
  "(?:fish|crab)[ -]?(?:shaped?|themed?)", "crab ?apples?", "(?:soya?|veg|vegetarian|paneer|mushroom|jackfruit|kathal|सोया|वेज|पनीर|कटहल) (?:keema|kheema|qeema|कीमा)",
  "not (?:suitable|meant|safe|recommended|ok|okay) for (?:babies (?:and|or) )?infants?",
];

/** Food has its own page type, where the FSSAI number is checked. Refused on service and made-at-home pages. */
const FOOD = [
  "foods?", "pickles?", "achaa?r", "chutneys?", "jams?", "cakes?", "cupcakes?", "cookies?", "biscuits?", "brownies?", "muffins?", "breads?", "chocolates?",
  "sweets|sweet (?:box|boxes|dish|dishes|hampers?)", "mithai", "lad+oos?|lad+us?", "barfi|burfi", "halwa", "chikki", "namkeen", "snacks?", "mathri", "khakhra",
  "papad", "masala", "spices?", "ghee", "honey", "tif+[iea]ns?", "dabbas?", "meals?", "thalis?", "catering|caterers?", "cloud kitchen", "lunch ?box(?:es)?",
  "(?:kaju|badam|pista) (?:katli|roll)s?|katlis?", "chaklis?", "pedas?", "theplas?", "da+l (?:chawal|makh?ani|fry|tadka|ba+ti)", "granola", "ras ?malai", "ras ?gul+as?", "bhujia", "chivda", "poha",
  "vada pavs?", "pav bhaji", "thandai", "jaggery", "energy ba(?:ll|r)s?", "protein (?:ball|bar)s?", "(?:lunch|breakfast)(?: ?[,/&+] ?| and | or | aur )(?:lunch|dinner)",
  "home ?made (?:breakfast|lunch|dinner)", "(?:lunch|dinner) (?:service|delivery|box|boxes|monthly)",
  "bir+iyani|bir+yani", "pulao", "curry|curries", "paneer", "para(?:n)?thas?", "rotis?", "chapa(?:t)?tis?", "samosas?", "pakod?r?as?", "momos?", "pizzas?", "burgers?",
  "pasta", "noodles", "sandwich(?:es)?", "idlis?", "dosas?", "upma", "dhoklas?", "kachoris?", "gujiyas?", "modaks?", "chaat", "kh?ichdi", "sab[zj]i", "rajma", "chole",
  "ke?babs?|kababs?", "tikkas?", "kheer", "gulab jamuns?", "jalebis?", "desserts?", "pastry|pastries", "dough?nuts?|donuts?", "puddings?", "ice[ -]?creams?", "juices?",
  "smoothies?", "lassi", "dry[ -]?fruits?", "kha+na", "bakery", "bakers", "cold coffee", "chicken", "mutton", "keema|kheema|qeema", "prawns?", "murgh?|murga|murgi", "gosh?t", "non[ -]?veg", "seafood",
  "fish (?:fry|curry|tikka|fingers?|cutlets?|pickle|pakora)", "egg (?:curry|rolls?|bhurji)", "omelettes?", "baby foods?", "infant (?:food|formula|cereal)",
  "खाना", "फूड", "टिफिन|टिफिनों", "डब्बा|डब्बे|डब्बों", "थाली|थालिय(?:ां|ों)", "मील्?स?", "केटरिंग|कैटरिंग", "बिरयानी", "पुलाव", "पनीर", "पराठा|पराठे|परांठा|परांठे", "रोटी|रोटिय(?:ां|ों)", "समोसा|समोसे|समोसों",
  "पकोडा|पकोडे|पकौडा|पकौडे", "मोमो|मोमोज", "पिज्जा", "बर्गर", "अचार", "चटनी", "केक|केकों", "कुकी|कुकीज", "बिस्कुट", "ब्राउनी", "चॉकलेट", "मिठाई|मिठाइय(?:ां|ों)", "लड्डू|लड्डुओं", "बर्फी", "गु[जझ]िया", "काजू कतली", "रसमलाई", "रसगुल्ला|रसगुल्ले", "पेडा|पेडे", "चकली",
  "हलवा", "नमकीन", "स्नैक्स", "पापड", "मसाला|मसाले", "घी", "शहद", "चिकन", "मटन", "मछली|मछलिय(?:ां|ों)", "मुर्गा|मुर्गी", "गोश्त", "कीमा", "नॉन[ -]?वेज",
];
const F = list(FOOD);
/** Puja and rakhi thalis, a cake topper, a chocolate wax, pet food, a meal plan: not food for sale. */
const THALI_OK = [
  "(?:pooja|puja|aa?rti|rakhi|raksha bandhan|kar[wv]a ?chauth|diwali|wedding|engagement|ring|haldi|mehendi|tilak|roka|decorat(?:ive|ed)|embroidered|painted|brass|silver|steel|copper|wooden|marble) (?:ki )?thalis?",
  "thalis? (?:decoration|decorating|decor|making|painting|covers?|sets?)", "(?:पूजा|आरती|राखी|दिवाली|सजावटी) (?:की )?थाली", "थाली (?:सजाना|सजावट)",
];
const FOOD_OK = [
  ...THALI_OK,
  "(?:pet|dog|cat|bird|fish|plant|junk|fast) foods?", "foods? (?:for|to) (?:your |the )?(?:pets?|dogs?|cats?|birds?|fish)", "foods?[ -]?(?:grade|safe|allerg(?:y|ies)|photography|stylists?|styling|habits?|processors?)",
  "(?:pet|dog|cat|bird) (?:treats?|snacks?|biscuits?)", "meal[ -]plan(?:s|ner|ners|ning)?", "jam sessions?", "spice up", "curry (?:leaf|leaves|patta)",
  "(?:maang|mang|matha|maatha) tikkas?", "lad+u gopal", "लड्डू गोपाल", "chicken (?:kari|kurt(?:a|as|i|is)|embroidery|work|sarees?|suits?|dupattas?)", "ghee (?:batti|battis|diyas?|lamps?|wicks?)",
  "chocolate (?:brown|colou?r)", "cake (?:smash|table)", "sandwich (?:maker|toaster|griller)s?", "(?:food )?menu (?:cards?|designs?)",
  "honey ?bees?", "honey(?:.s)? (?:boutique|beauty|parlou?r|salon|creations?|crafts?|arts?|designs?|designers?|studio|tailors?|tailoring|fashions?|collections?)",
  "(?:honey|milk|chocolate|coffee|masala|spices?)(?: (?:and|&) [a-z]+)? (?:soaps?|candles?|scrubs?|masks?)",
  "(?:chocolate|honey|milk|fruit|lemon|coffee) (?:wax|waxing|facials?|manicure|pedicure|spa|masks?|scrubs?)",
  "(?:foods?|cakes?|cupcakes?|cookies?|breads?|rotis?|chapa(?:t)?tis?|sweets|mithai|chocolates?|honey|spices?|masala|lunch ?box(?:es)?|tif+[iea]ns?|dabbas?|ice[ -]?creams?|pizzas?|burgers?|donuts?|momos?|pastry|biscuits?|desserts?|meals?|snacks?)[ -]?(?:toppers?|stands?|cutters?|moulds?|jars?|covers?|bags?|holders?|racks?|box(?:es)? pack(?:aging|ing)|pack(?:aging|ing)|candles?|soaps?|scented|scents?|fragrances?|shaped?|colou?r(?:ed|s)?|magnets?|toys?|baskets?|earrings?|keychains?|embroidery|prints?|printed|plants?|seeds?)",
  "चिकन(?:कारी| कुर्ता| कुर्ते| कुर्ती| वर्क| साडी| सूट| की कढाई| कढाई)", "पेट फूड|डॉग फूड",
];

/** A class or an event can teach cooking ("Baking class", "Biryani workshop"); these words mean food for sale. */
const SELLING = [
  "tif+[iea]ns?", "dabbas?", "meals?", "thalis?", "catering|caterers?", "(?:pre[ -]?)?orders?", "home deliver(?:y|ies|ed)", "take[ -]?away", "(?:per |/ ?)(?:plate|kg)", "(?:half|full) plate", "cloud kitchen",
  "ghar ka khana", "(?:lunch|breakfast)(?: ?[,/&+] ?| and | or | aur )(?:lunch|dinner)", `(?:${F})(?: [a-z]+){0,2} (?:for sale|delivery|delivered)`, `(?:i|we)(?: also)? sell(?: [a-z]+){0,3} (?:${F})`,
  "टिफिन|टिफिनों", "डब्बा|डब्बे|डब्बों", "थाली|थालिय(?:ां|ों)", "मील्स", "केटरिंग|कैटरिंग", "ऑर्डर|आर्डर", "होम डिलीवरी", "घर का खाना",
];
const SELLING_OK = [
  ...THALI_OK,
  "(?:in|out of|by)(?: [a-z]+){0,2} order", "orders? of", "key take[ -]?away", "order (?:and|&) sequence", "(?:ascending|descending|alphabetical|number|word|reverse|higher|lower|first|second|counting) order", "law and order",
  "(?:bring|carry|send|pack|own)(?: [a-z]+){0,3} (?:tif+[iea]ns?|dabbas?|meals?)", "(?:tif+[iea]ns?|dabbas?)[ -]?(?:breaks?|time|bags?|covers?)", "अपना (?:टिफिन|डब्बा)", "(?:टिफिन|डब्बा) (?:साथ )?(?:लाएं|लायें|लाना|लेकर|भेजें)",
  "(?:tif+[iea]ns?|dabbas?|thalis?|meals?|ghar ka khana)(?: (?:cooking|making|box))? (?:recipes?|ideas?|cooking|class|classes|workshops?)", "घर का खाना (?:बनाना|सीखें)", "(?:light|heavy) meals?",
  "meal[ -]plan(?:s|ner|ners|ning)?", "(?:before|after|between|during)(?: your| a| the)? meals?", "meals? (?:is |are |not )*(?:included|provided)",
];

/** PRD "Still out of scope": refused on service and made-at-home pages. "aromatherapy" passes, "therapy" doesn't. */
const NOGO = [
  "day ?care", "creche", "crèche", "pre-?school", "play ?school", "medical", "clinic", "clinical", "physio", "physiotherapy",
  "physiotherapist", "therapy", "therapist", "medicines?", "supplements?", "alcohol", "liquor", "investments?", "mutual funds?",
  "loans?", "insurance", "to-?let", "flat for rent", "room for rent", "second-?hand", "pre-?owned",
];
const NOGO_OK = [
  "(?:pet|dog|cat) day ?care", "alcohol ink", "alcohol[ -]free", "pre-?school(?: [a-z]+)? (?:books?|toys?|worksheets?|games?|puzzles?|bags?)", "medicine (?:box|boxes|pouch|pouches|organi[sz]ers?)",
];

/** Public pages show the tower only (locked rule 10). Towers A1 to A6 and B1 to B24. "Grade 5", "B2 since 2019", "Flat 20% off" pass. */
const T = "(?:a ?-? ?0?[1-6]|b ?-? ?(?:1[0-9]|2[0-4]|0?[1-9]))";
const TJ = "(?:a-?0?[1-6]|b-?(?:1[0-9]|2[0-4]|0?[1-9]))";
const NOT_FLAT = "(?!\\d)(?![:.]\\d)(?! ?[%/])(?! ?(?:gsm|sheets?|pages?|years?|yrs?|months?|days?|mins?|minutes?|hours?|hrs?|am|pm|rs|rupees|percent|off|discount|cashback|per|sq|ml|gm|kgs?|kids|children|students|seats|batch|only)(?![a-z]))";
/** Not a flat: a price (ends in 00, 50 or 99) or a year (1950 to 1999, 2009 to 2039). */
const ROUND = "(?!\\d{0,2}(?:[05]0|99)(?!\\d))(?!(?:19[5-9]\\d|2009|20[1-3]\\d)(?!\\d))";
const FLAT = [
  `${TJ}[-/]\\d{2,4}${NOT_FLAT}(?:[a-d](?![a-z]))?`,
  `${T} ?[-/.] ?${ROUND}\\d{3,4}${NOT_FLAT}(?:[a-d](?![a-z]))?`,
  `${TJ}(?: ?[,:#(] ?| )${ROUND}\\d{3,4}${NOT_FLAT}`,
  "(?:a0?[1-6]|b(?:1[0-9]|2[0-4]|0?[1-9]))\\d{3,4}",
  "(?:flats?|apartment|apt|house|फ्लैट|फ्लेट|मकान|घर) ?(?:nos?|number|num|नं|नंबर|नम्बर)[ .:#-]{0,3}(?:[ab]\\d{1,2}[ /-]{0,3})?\\d{2,4}",
  `(?:flat|apartment|apt|फ्लैट|फ्लेट)[ .:#-]{1,3}${ROUND}\\d{2,4}${NOT_FLAT}`,
  `${ROUND}\\d{3,4} ?[-/,] ?(?:tower ?)?${TJ}`,
  `${ROUND}\\d{3,4} ?,? ?(?:tower|टावर) ?${TJ}`,
];
/**
 * Ten digits from 6 to 9, with or without 91, spaces, dots, dashes or a slash; one by one ("9 8 7 …"); a landline with its
 * city code. Not three prices in a row ("650 - 850 - 1250") and not "Classes 6-7 7-8 8-9 9-10".
 */
const PHONE = [
  "(?:(?:\\+|00)?91|0)?[ ()./-]{0,3}(?!\\d{2,3}0[ ()./-]{1,3}\\d{2,3}0[ ()./-]{1,3}\\d{2,3}0(?!\\d))(?=\\d{2,10}(?:[ ()./-]{1,3}\\d{2,8}){0,4}(?!\\d))[6-9](?:[ ()./-]{0,3}\\d){9}(?!\\d)",
  "[6-9](?:(?: \\d){9}|(?:-\\d){9}|(?:\\.\\d){9})(?!\\d)",
  "\\+91(?:[ ()./-]{0,3}\\d){10}(?!\\d)",
  "0[1-9]\\d{1,3}[ ()./-]{0,3}\\d{6,8}(?!\\d)",
];

/** Same names as private.content_rule(). Every list is tried as whole words; "_ok" = the harmless phrases taken out first. */
export const CONTENT_RULES = {
  meat: M,
  meat_ok: list(MEAT_OK),
  food: F,
  food_ok: list(FOOD_OK),
  selling: list(SELLING),
  selling_ok: list(SELLING_OK),
  nogo: list(NOGO),
  nogo_ok: list(NOGO_OK),
  flat: FLAT.join("|"),
  phone: PHONE.join("|"),
} as const;

/** What may not touch a word: letters (a digit may: "2meals"). A flat number: letters and digits. A phone number: digits. */
const LETTERS = "\\p{L}\\u0900-\\u0963\\u0971-\\u097F";
const EDGE = { flat: `${LETTERS}\\p{N}`, phone: "0-9" } as Record<string, string>;
const made = new Map<string, RegExp>();
function rule(name: keyof typeof CONTENT_RULES, flags: string): RegExp {
  let r = made.get(name);
  const edge = EDGE[name] ?? LETTERS;
  if (!r) made.set(name, (r = new RegExp(`(^|[^${edge}])(${CONTENT_RULES[name]})(?![${edge}])`, flags)));
  return r;
}

const DIGITS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0660, 0x06f0]; // Hindi, Bengali, Punjabi, Gujarati, Arabic, Urdu
/** One spelling for both engines: composed letters, digits as 0-9, no nukta, no invisible characters, one kind of dash, single spaces. */
export function contentNorm(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFKC")
    .replace(/[\u00AD\u034F\u061C\u115F\u1160\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u20E3\uFE00-\uFE0F\uFEFF\u093C]/g, "")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u0901/g, "\u0902")
    .replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF]/g, (d) => {
      const c = d.charCodeAt(0);
      return String(c - DIGITS.find((z) => c >= z && c < z + 10)!);
    })
    .replace(/[\s\u0085_]+/g, " ")
    .trim();
}

export type ContentKind = "flat" | "phone" | "food_rules" | "made_food" | "class_food" | "nogo";
export type ContentProblem = { kind: ContentKind; word: string };
export const CONTENT_KINDS: readonly ContentKind[] = ["flat", "phone", "food_rules", "made_food", "class_food", "nogo"];

function find(text: string, name: "meat" | "food" | "selling" | "nogo" | "flat" | "phone", ok?: "meat_ok" | "food_ok" | "selling_ok" | "nogo_ok"): string | null {
  const left = ok ? text.replace(rule(ok, "giu"), "$1 ~ ") : text;
  return left.match(rule(name, "iu"))?.[2]?.trim() ?? null;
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
          ? (hit("nogo", find(text, "nogo", "nogo_ok")) ?? hit("made_food", find(text, "food", "food_ok")))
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
