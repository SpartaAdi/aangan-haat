-- S-AUDIT 2a · Page content rules. Additive: new functions and triggers, replaced functions; no table or column changes.
-- One set of word lists for every public text a host types: src/lib/host/content.ts (the app) and private.content_rule
-- (here) hold the same patterns, and src/lib/host/content.test.ts fails if they differ.
--   · Food pages: no meat, fish or baby food. Service and made-at-home pages: no food, no out-of-scope services.
--     Classes and events: nothing that means selling food. Every page: no flat number, no phone number.
--   · Checked when a text is added or changed, when an item is switched on, and again when the page is published. A change
--     to something else on an older page is not held up.
--   · A page that was published once keeps its type.

create function private.content_rule(p text) returns text
language sql immutable set search_path = '' as $$
  select case p
    when 'meat' then 'chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार'
    when 'meat_ok' then '(?:no|not|non|don.?t|dont|doesn.?t|without|never|zero|free[ -](?:from|of)|bina|बिना)(?:[ -](?:any|use|using|cook|cooking|sell|selling|serve|serving|make|making|do|handle|keep))*[ -](?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन)(?:(?:[ -]?,[ -]?(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन))*(?:[ -]?,[ -]?(?:no|and|or)[ -]|[ -](?:and|or|nor|aur|ya|और|या)(?:[ -]no)?[ -]|[ -]?[/&+][ -]?)(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन))*|(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन)(?:(?:[ -]?,[ -]?(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन))*(?:[ -]?,[ -]?(?:no|and|or)[ -]|[ -](?:and|or|nor|aur|ya|और|या)(?:[ -]no)?[ -]|[ -]?[/&+][ -]?)(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन))*(?:[ -](?:is|are))?[ -](?:not|never)[ -](?:used?|cooked|sold|made|served|allowed|kept|handled|available)|(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन)(?:(?:[ -]?,[ -]?(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन))*(?:[ -]?,[ -]?(?:no|and|or)[ -]|[ -](?:and|or|nor|aur|ya|और|या)(?:[ -]no)?[ -]|[ -]?[/&+][ -]?)(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार|eggs?|onions?|garlic|alcohol|gelatine?|anda|pyaa?z|lahsun|अंडा|अंडे|प्याज|लहसुन))*(?:[ -](?:bilkul|hum|बिल्कुल|हम))?[ -](?:nahin?|nhi|नहीं|नही)|(?:chickens?|mutton|meats?|keema|kheema|qeema|fish|fishes|prawns?|shrimps?|crabs?|non[ -]?veg|non[ -]?vegetarian|pork|beef|lamb|seafood|bacon|sausages?|salami|pepperoni|tuna|murgh?|murga|murgi|mach+h?h?li|macchi|machhi|gosh?th?|jhinga|jheenga|bakra|bakre|rogan[ -]josh|nihari|baby[ -]foods?|infants?|cerelac|weaning|shishu[ -]aa?haar|चिकन|मटन|मुर्ग|मुर्गा|मुर्गे|मुर्गी|मुर्गियां|मुर्गियों|मछली|मछलिय(?:ां|ों)|मच्छी|मांस|मांस|मांसाहारी|मासाहारी|मीट|गोश्त|कीमा|झींगा|झिंगा|केकडा|बकरा|बकरे|फिश|नॉन[ -]?वेज|बेबी[ -]फूड|शिशु[ -]आहार)[ -]free|(?:fish|crab)[ -]?(?:shaped?|themed?)|crab[ -]?apples?|(?:soya?|veg|vegetarian|paneer|mushroom|jackfruit|kathal|सोया|वेज|पनीर|कटहल)[ -](?:keema|kheema|qeema|कीमा)|not[ -](?:suitable|meant|safe|recommended|ok|okay)[ -]for[ -](?:babies[ -](?:and|or)[ -])?infants?'
    when 'food' then 'foods?|pickles?|achaa?r|chutneys?|jams?|cakes?|cupcakes?|cookies?|biscuits?|brownies?|muffins?|breads?|chocolates?|sweets|sweet[ -](?:box|boxes|dish|dishes|hampers?)|mithai|lad+oos?|lad+us?|barfi|burfi|halwa|chikki|namkeen|snacks?|mathri|khakhra|papad|masala|spices?|ghee|honey|tif+[iea]ns?|dabbas?|meals?|thalis?|catering|caterers?|cloud[ -]kitchen|lunch[ -]?box(?:es)?|(?:kaju|badam|pista)[ -](?:katli|roll)s?|katlis?|chaklis?|pedas?|theplas?|da+l[ -](?:chawal|makh?ani|fry|tadka|ba+ti)|granola|ras[ -]?malai|ras[ -]?gul+as?|bhujia|chivda|poha|vada[ -]pavs?|pav[ -]bhaji|thandai|jaggery|energy[ -]ba(?:ll|r)s?|protein[ -](?:ball|bar)s?|(?:lunch|breakfast)(?:[ -]?[,/&+][ -]?|[ -]and[ -]|[ -]or[ -]|[ -]aur[ -])(?:lunch|dinner)|home[ -]?made[ -](?:breakfast|lunch|dinner)|(?:lunch|dinner)[ -](?:service|delivery|box|boxes|monthly)|bir+iyani|bir+yani|pulao|curry|curries|paneer|para(?:n)?thas?|rotis?|chapa(?:t)?tis?|samosas?|pakod?r?as?|momos?|pizzas?|burgers?|pasta|noodles|sandwich(?:es)?|idlis?|dosas?|upma|dhoklas?|kachoris?|gujiyas?|modaks?|chaat|kh?ichdi|sab[zj]i|rajma|chole|ke?babs?|kababs?|tikkas?|kheer|gulab[ -]jamuns?|jalebis?|desserts?|pastry|pastries|dough?nuts?|donuts?|puddings?|ice[ -]?creams?|juices?|smoothies?|lassi|dry[ -]?fruits?|kha+na|bakery|bakers|cold[ -]coffee|chicken|mutton|keema|kheema|qeema|prawns?|murgh?|murga|murgi|gosh?t|non[ -]?veg|seafood|fish[ -](?:fry|curry|tikka|fingers?|cutlets?|pickle|pakora)|egg[ -](?:curry|rolls?|bhurji)|omelettes?|baby[ -]foods?|infant[ -](?:food|formula|cereal)|खाना|फूड|टिफिन|टिफिनों|डब्बा|डब्बे|डब्बों|थाली|थालिय(?:ां|ों)|मील्?स?|केटरिंग|कैटरिंग|बिरयानी|पुलाव|पनीर|पराठा|पराठे|परांठा|परांठे|रोटी|रोटिय(?:ां|ों)|समोसा|समोसे|समोसों|पकोडा|पकोडे|पकौडा|पकौडे|मोमो|मोमोज|पिज्जा|बर्गर|अचार|चटनी|केक|केकों|कुकी|कुकीज|बिस्कुट|ब्राउनी|चॉकलेट|मिठाई|मिठाइय(?:ां|ों)|लड्डू|लड्डुओं|बर्फी|गु[जझ]िया|काजू[ -]कतली|रसमलाई|रसगुल्ला|रसगुल्ले|पेडा|पेडे|चकली|हलवा|नमकीन|स्नैक्स|पापड|मसाला|मसाले|घी|शहद|चिकन|मटन|मछली|मछलिय(?:ां|ों)|मुर्गा|मुर्गी|गोश्त|कीमा|नॉन[ -]?वेज'
    when 'food_ok' then '(?:pooja|puja|aa?rti|rakhi|raksha[ -]bandhan|kar[wv]a[ -]?chauth|diwali|wedding|engagement|ring|haldi|mehendi|tilak|roka|decorat(?:ive|ed)|embroidered|painted|brass|silver|steel|copper|wooden|marble)[ -](?:ki[ -])?thalis?|thalis?[ -](?:decoration|decorating|decor|making|painting|covers?|sets?)|(?:पूजा|आरती|राखी|दिवाली|सजावटी)[ -](?:की[ -])?थाली|थाली[ -](?:सजाना|सजावट)|(?:pet|dog|cat|bird|fish|plant|junk|fast)[ -]foods?|foods?[ -](?:for|to)[ -](?:your[ -]|the[ -])?(?:pets?|dogs?|cats?|birds?|fish)|foods?[ -]?(?:grade|safe|allerg(?:y|ies)|photography|stylists?|styling|habits?|processors?)|(?:pet|dog|cat|bird)[ -](?:treats?|snacks?|biscuits?)|meal[ -]plan(?:s|ner|ners|ning)?|jam[ -]sessions?|spice[ -]up|curry[ -](?:leaf|leaves|patta)|(?:maang|mang|matha|maatha)[ -]tikkas?|lad+u[ -]gopal|लड्डू[ -]गोपाल|chicken[ -](?:kari|kurt(?:a|as|i|is)|embroidery|work|sarees?|suits?|dupattas?)|ghee[ -](?:batti|battis|diyas?|lamps?|wicks?)|chocolate[ -](?:brown|colou?r)|cake[ -](?:smash|table)|sandwich[ -](?:maker|toaster|griller)s?|(?:food[ -])?menu[ -](?:cards?|designs?)|honey[ -]?bees?|honey(?:.s)?[ -](?:boutique|beauty|parlou?r|salon|creations?|crafts?|arts?|designs?|designers?|studio|tailors?|tailoring|fashions?|collections?)|(?:honey|milk|chocolate|coffee|masala|spices?)(?:[ -](?:and|&)[ -][a-z]+)?[ -](?:soaps?|candles?|scrubs?|masks?)|(?:chocolate|honey|milk|fruit|lemon|coffee)[ -](?:wax|waxing|facials?|manicure|pedicure|spa|masks?|scrubs?)|(?:foods?|cakes?|cupcakes?|cookies?|breads?|rotis?|chapa(?:t)?tis?|sweets|mithai|chocolates?|honey|spices?|masala|lunch[ -]?box(?:es)?|tif+[iea]ns?|dabbas?|ice[ -]?creams?|pizzas?|burgers?|donuts?|momos?|pastry|biscuits?|desserts?|meals?|snacks?)[ -]?(?:toppers?|stands?|cutters?|moulds?|jars?|covers?|bags?|holders?|racks?|box(?:es)?[ -]pack(?:aging|ing)|pack(?:aging|ing)|candles?|soaps?|scented|scents?|fragrances?|shaped?|colou?r(?:ed|s)?|magnets?|toys?|baskets?|earrings?|keychains?|embroidery|prints?|printed|plants?|seeds?)|चिकन(?:कारी|[ -]कुर्ता|[ -]कुर्ते|[ -]कुर्ती|[ -]वर्क|[ -]साडी|[ -]सूट|[ -]की[ -]कढाई|[ -]कढाई)|पेट[ -]फूड|डॉग[ -]फूड'
    when 'selling' then 'tif+[iea]ns?|dabbas?|meals?|thalis?|catering|caterers?|(?:pre[ -]?)?orders?|home[ -]deliver(?:y|ies|ed)|take[ -]?away|(?:per[ -]|/[ -]?)(?:plate|kg)|(?:half|full)[ -]plate|cloud[ -]kitchen|ghar[ -]ka[ -]khana|(?:lunch|breakfast)(?:[ -]?[,/&+][ -]?|[ -]and[ -]|[ -]or[ -]|[ -]aur[ -])(?:lunch|dinner)|(?:foods?|pickles?|achaa?r|chutneys?|jams?|cakes?|cupcakes?|cookies?|biscuits?|brownies?|muffins?|breads?|chocolates?|sweets|sweet[ -](?:box|boxes|dish|dishes|hampers?)|mithai|lad+oos?|lad+us?|barfi|burfi|halwa|chikki|namkeen|snacks?|mathri|khakhra|papad|masala|spices?|ghee|honey|tif+[iea]ns?|dabbas?|meals?|thalis?|catering|caterers?|cloud[ -]kitchen|lunch[ -]?box(?:es)?|(?:kaju|badam|pista)[ -](?:katli|roll)s?|katlis?|chaklis?|pedas?|theplas?|da+l[ -](?:chawal|makh?ani|fry|tadka|ba+ti)|granola|ras[ -]?malai|ras[ -]?gul+as?|bhujia|chivda|poha|vada[ -]pavs?|pav[ -]bhaji|thandai|jaggery|energy[ -]ba(?:ll|r)s?|protein[ -](?:ball|bar)s?|(?:lunch|breakfast)(?:[ -]?[,/&+][ -]?|[ -]and[ -]|[ -]or[ -]|[ -]aur[ -])(?:lunch|dinner)|home[ -]?made[ -](?:breakfast|lunch|dinner)|(?:lunch|dinner)[ -](?:service|delivery|box|boxes|monthly)|bir+iyani|bir+yani|pulao|curry|curries|paneer|para(?:n)?thas?|rotis?|chapa(?:t)?tis?|samosas?|pakod?r?as?|momos?|pizzas?|burgers?|pasta|noodles|sandwich(?:es)?|idlis?|dosas?|upma|dhoklas?|kachoris?|gujiyas?|modaks?|chaat|kh?ichdi|sab[zj]i|rajma|chole|ke?babs?|kababs?|tikkas?|kheer|gulab[ -]jamuns?|jalebis?|desserts?|pastry|pastries|dough?nuts?|donuts?|puddings?|ice[ -]?creams?|juices?|smoothies?|lassi|dry[ -]?fruits?|kha+na|bakery|bakers|cold[ -]coffee|chicken|mutton|keema|kheema|qeema|prawns?|murgh?|murga|murgi|gosh?t|non[ -]?veg|seafood|fish[ -](?:fry|curry|tikka|fingers?|cutlets?|pickle|pakora)|egg[ -](?:curry|rolls?|bhurji)|omelettes?|baby[ -]foods?|infant[ -](?:food|formula|cereal)|खाना|फूड|टिफिन|टिफिनों|डब्बा|डब्बे|डब्बों|थाली|थालिय(?:ां|ों)|मील्?स?|केटरिंग|कैटरिंग|बिरयानी|पुलाव|पनीर|पराठा|पराठे|परांठा|परांठे|रोटी|रोटिय(?:ां|ों)|समोसा|समोसे|समोसों|पकोडा|पकोडे|पकौडा|पकौडे|मोमो|मोमोज|पिज्जा|बर्गर|अचार|चटनी|केक|केकों|कुकी|कुकीज|बिस्कुट|ब्राउनी|चॉकलेट|मिठाई|मिठाइय(?:ां|ों)|लड्डू|लड्डुओं|बर्फी|गु[जझ]िया|काजू[ -]कतली|रसमलाई|रसगुल्ला|रसगुल्ले|पेडा|पेडे|चकली|हलवा|नमकीन|स्नैक्स|पापड|मसाला|मसाले|घी|शहद|चिकन|मटन|मछली|मछलिय(?:ां|ों)|मुर्गा|मुर्गी|गोश्त|कीमा|नॉन[ -]?वेज)(?:[ -][a-z]+){0,2}[ -](?:for[ -]sale|delivery|delivered)|(?:i|we)(?:[ -]also)?[ -]sell(?:[ -][a-z]+){0,3}[ -](?:foods?|pickles?|achaa?r|chutneys?|jams?|cakes?|cupcakes?|cookies?|biscuits?|brownies?|muffins?|breads?|chocolates?|sweets|sweet[ -](?:box|boxes|dish|dishes|hampers?)|mithai|lad+oos?|lad+us?|barfi|burfi|halwa|chikki|namkeen|snacks?|mathri|khakhra|papad|masala|spices?|ghee|honey|tif+[iea]ns?|dabbas?|meals?|thalis?|catering|caterers?|cloud[ -]kitchen|lunch[ -]?box(?:es)?|(?:kaju|badam|pista)[ -](?:katli|roll)s?|katlis?|chaklis?|pedas?|theplas?|da+l[ -](?:chawal|makh?ani|fry|tadka|ba+ti)|granola|ras[ -]?malai|ras[ -]?gul+as?|bhujia|chivda|poha|vada[ -]pavs?|pav[ -]bhaji|thandai|jaggery|energy[ -]ba(?:ll|r)s?|protein[ -](?:ball|bar)s?|(?:lunch|breakfast)(?:[ -]?[,/&+][ -]?|[ -]and[ -]|[ -]or[ -]|[ -]aur[ -])(?:lunch|dinner)|home[ -]?made[ -](?:breakfast|lunch|dinner)|(?:lunch|dinner)[ -](?:service|delivery|box|boxes|monthly)|bir+iyani|bir+yani|pulao|curry|curries|paneer|para(?:n)?thas?|rotis?|chapa(?:t)?tis?|samosas?|pakod?r?as?|momos?|pizzas?|burgers?|pasta|noodles|sandwich(?:es)?|idlis?|dosas?|upma|dhoklas?|kachoris?|gujiyas?|modaks?|chaat|kh?ichdi|sab[zj]i|rajma|chole|ke?babs?|kababs?|tikkas?|kheer|gulab[ -]jamuns?|jalebis?|desserts?|pastry|pastries|dough?nuts?|donuts?|puddings?|ice[ -]?creams?|juices?|smoothies?|lassi|dry[ -]?fruits?|kha+na|bakery|bakers|cold[ -]coffee|chicken|mutton|keema|kheema|qeema|prawns?|murgh?|murga|murgi|gosh?t|non[ -]?veg|seafood|fish[ -](?:fry|curry|tikka|fingers?|cutlets?|pickle|pakora)|egg[ -](?:curry|rolls?|bhurji)|omelettes?|baby[ -]foods?|infant[ -](?:food|formula|cereal)|खाना|फूड|टिफिन|टिफिनों|डब्बा|डब्बे|डब्बों|थाली|थालिय(?:ां|ों)|मील्?स?|केटरिंग|कैटरिंग|बिरयानी|पुलाव|पनीर|पराठा|पराठे|परांठा|परांठे|रोटी|रोटिय(?:ां|ों)|समोसा|समोसे|समोसों|पकोडा|पकोडे|पकौडा|पकौडे|मोमो|मोमोज|पिज्जा|बर्गर|अचार|चटनी|केक|केकों|कुकी|कुकीज|बिस्कुट|ब्राउनी|चॉकलेट|मिठाई|मिठाइय(?:ां|ों)|लड्डू|लड्डुओं|बर्फी|गु[जझ]िया|काजू[ -]कतली|रसमलाई|रसगुल्ला|रसगुल्ले|पेडा|पेडे|चकली|हलवा|नमकीन|स्नैक्स|पापड|मसाला|मसाले|घी|शहद|चिकन|मटन|मछली|मछलिय(?:ां|ों)|मुर्गा|मुर्गी|गोश्त|कीमा|नॉन[ -]?वेज)|टिफिन|टिफिनों|डब्बा|डब्बे|डब्बों|थाली|थालिय(?:ां|ों)|मील्स|केटरिंग|कैटरिंग|ऑर्डर|आर्डर|होम[ -]डिलीवरी|घर[ -]का[ -]खाना'
    when 'selling_ok' then '(?:pooja|puja|aa?rti|rakhi|raksha[ -]bandhan|kar[wv]a[ -]?chauth|diwali|wedding|engagement|ring|haldi|mehendi|tilak|roka|decorat(?:ive|ed)|embroidered|painted|brass|silver|steel|copper|wooden|marble)[ -](?:ki[ -])?thalis?|thalis?[ -](?:decoration|decorating|decor|making|painting|covers?|sets?)|(?:पूजा|आरती|राखी|दिवाली|सजावटी)[ -](?:की[ -])?थाली|थाली[ -](?:सजाना|सजावट)|(?:in|out[ -]of|by)(?:[ -][a-z]+){0,2}[ -]order|orders?[ -]of|key[ -]take[ -]?away|order[ -](?:and|&)[ -]sequence|(?:ascending|descending|alphabetical|number|word|reverse|higher|lower|first|second|counting)[ -]order|law[ -]and[ -]order|(?:bring|carry|send|pack|own)(?:[ -][a-z]+){0,3}[ -](?:tif+[iea]ns?|dabbas?|meals?)|(?:tif+[iea]ns?|dabbas?)[ -]?(?:breaks?|time|bags?|covers?)|अपना[ -](?:टिफिन|डब्बा)|(?:टिफिन|डब्बा)[ -](?:साथ[ -])?(?:लाएं|लायें|लाना|लेकर|भेजें)|(?:tif+[iea]ns?|dabbas?|thalis?|meals?|ghar[ -]ka[ -]khana)(?:[ -](?:cooking|making|box))?[ -](?:recipes?|ideas?|cooking|class|classes|workshops?)|घर[ -]का[ -]खाना[ -](?:बनाना|सीखें)|(?:light|heavy)[ -]meals?|meal[ -]plan(?:s|ner|ners|ning)?|(?:before|after|between|during)(?:[ -]your|[ -]a|[ -]the)?[ -]meals?|meals?[ -](?:is[ -]|are[ -]|not[ -])*(?:included|provided)'
    when 'nogo' then 'day[ -]?care|creche|crèche|pre-?school|play[ -]?school|medical|clinic|clinical|physio|physiotherapy|physiotherapist|therapy|therapist|medicines?|supplements?|alcohol|liquor|investments?|mutual[ -]funds?|loans?|insurance|to-?let|flat[ -]for[ -]rent|room[ -]for[ -]rent|second-?hand|pre-?owned'
    when 'nogo_ok' then '(?:pet|dog|cat)[ -]day[ -]?care|alcohol[ -]ink|alcohol[ -]free|pre-?school(?:[ -][a-z]+)?[ -](?:books?|toys?|worksheets?|games?|puzzles?|bags?)|medicine[ -](?:box|boxes|pouch|pouches|organi[sz]ers?)'
    when 'flat' then '(?:a-?0?[1-6]|b-?(?:1[0-9]|2[0-4]|0?[1-9]))[-/]\d{2,4}(?!\d)(?![:.]\d)(?! ?[%/])(?! ?(?:gsm|sheets?|pages?|years?|yrs?|months?|days?|mins?|minutes?|hours?|hrs?|am|pm|rs|rupees|percent|off|discount|cashback|per|sq|ml|gm|kgs?|kids|children|students|seats|batch|only)(?![a-z]))(?:[a-d](?![a-z]))?|(?:a ?-? ?0?[1-6]|b ?-? ?(?:1[0-9]|2[0-4]|0?[1-9])) ?[-/.] ?(?!\d{0,2}(?:[05]0|99)(?!\d))(?!(?:19[5-9]\d|2009|20[1-3]\d)(?!\d))\d{3,4}(?!\d)(?![:.]\d)(?! ?[%/])(?! ?(?:gsm|sheets?|pages?|years?|yrs?|months?|days?|mins?|minutes?|hours?|hrs?|am|pm|rs|rupees|percent|off|discount|cashback|per|sq|ml|gm|kgs?|kids|children|students|seats|batch|only)(?![a-z]))(?:[a-d](?![a-z]))?|(?:a-?0?[1-6]|b-?(?:1[0-9]|2[0-4]|0?[1-9]))(?: ?[,:#(] ?| )(?!\d{0,2}(?:[05]0|99)(?!\d))(?!(?:19[5-9]\d|2009|20[1-3]\d)(?!\d))\d{3,4}(?!\d)(?![:.]\d)(?! ?[%/])(?! ?(?:gsm|sheets?|pages?|years?|yrs?|months?|days?|mins?|minutes?|hours?|hrs?|am|pm|rs|rupees|percent|off|discount|cashback|per|sq|ml|gm|kgs?|kids|children|students|seats|batch|only)(?![a-z]))|(?:a0?[1-6]|b(?:1[0-9]|2[0-4]|0?[1-9]))\d{3,4}|(?:flats?|apartment|apt|house|फ्लैट|फ्लेट|मकान|घर) ?(?:nos?|number|num|नं|नंबर|नम्बर)[ .:#-]{0,3}(?:[ab]\d{1,2}[ /-]{0,3})?\d{2,4}|(?:flat|apartment|apt|फ्लैट|फ्लेट)[ .:#-]{1,3}(?!\d{0,2}(?:[05]0|99)(?!\d))(?!(?:19[5-9]\d|2009|20[1-3]\d)(?!\d))\d{2,4}(?!\d)(?![:.]\d)(?! ?[%/])(?! ?(?:gsm|sheets?|pages?|years?|yrs?|months?|days?|mins?|minutes?|hours?|hrs?|am|pm|rs|rupees|percent|off|discount|cashback|per|sq|ml|gm|kgs?|kids|children|students|seats|batch|only)(?![a-z]))|(?!\d{0,2}(?:[05]0|99)(?!\d))(?!(?:19[5-9]\d|2009|20[1-3]\d)(?!\d))\d{3,4} ?[-/,] ?(?:tower ?)?(?:a-?0?[1-6]|b-?(?:1[0-9]|2[0-4]|0?[1-9]))|(?!\d{0,2}(?:[05]0|99)(?!\d))(?!(?:19[5-9]\d|2009|20[1-3]\d)(?!\d))\d{3,4} ?,? ?(?:tower|टावर) ?(?:a-?0?[1-6]|b-?(?:1[0-9]|2[0-4]|0?[1-9]))'
    when 'phone' then '(?:(?:\+|00)?91|0)?[ ()./-]{0,3}(?!\d{2,3}0[ ()./-]{1,3}\d{2,3}0[ ()./-]{1,3}\d{2,3}0(?!\d))(?=\d{2,10}(?:[ ()./-]{1,3}\d{2,8}){0,4}(?!\d))[6-9](?:[ ()./-]{0,3}\d){9}(?!\d)|[6-9](?:(?: \d){9}|(?:-\d){9}|(?:\.\d){9})(?!\d)|\+91(?:[ ()./-]{0,3}\d){10}(?!\d)|0[1-9]\d{1,3}[ ()./-]{0,3}\d{6,8}(?!\d)'
  end;
$$;

-- One spelling for both engines (contentNorm in the app): composed letters, digits as 0-9, no nukta, no invisible
-- characters, one kind of dash, single spaces.
create function private.content_norm(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(
    regexp_replace(regexp_replace(normalize(coalesce(p, ''), NFKC),
      '[\u00AD\u034F\u061C\u115F\u1160\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u20E3\uFE00-\uFE0F\uFEFF\u093C]', '', 'g'),
      '[\u2010-\u2015\u2212]', '-', 'g'),
    '०१२३४५६७८९০১২৩৪৫৬৭৮৯੦੧੨੩੪੫੬੭੮੯૦૧૨૩૪૫૬૭૮૯٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹' || U&'\0901', '012345678901234567890123456789012345678901234567890123456789' || U&'\0902'), '[\s\u0085_]+', ' ', 'g'));
$$;

-- The first whole word of a list in a text, after the harmless phrases of `p_ok` are taken out. null = none.
-- What may not touch a word: letters (a digit may). A flat number: letters and digits. A phone number: digits.
create function private.content_find(p_text text, p_list text, p_ok text default null) returns text
language sql immutable set search_path = '' as $$
  select btrim((regexp_match(
    case when p_ok is null then p_text
         else regexp_replace(p_text, '(^|[^' || e.w || '])(' || private.content_rule(p_ok) || ')(?![' || e.w || '])', '\1 ~ ', 'gi') end,
    '(^|[^' || e.x || '])(' || private.content_rule(p_list) || ')(?![' || e.x || '])', 'i'))[2])
    from (select '[:alpha:]\u0900-\u0963\u0971-\u097F' as w,
                 case p_list when 'phone' then '0-9' when 'flat' then '[:alnum:]\u0900-\u0963\u0971-\u097F' else '[:alpha:]\u0900-\u0963\u0971-\u097F' end as x) e;
$$;

-- What can't be in this text on a page of this type: {kind, word}, or null. Same order as contentProblem in the app.
create function private.content_problem(p_type text, p_text text) returns text[]
language plpgsql immutable set search_path = '' as $$
declare
  s text := private.content_norm(p_text);
  w text;
begin
  if s = '' then return null; end if;
  w := private.content_find(s, 'flat');
  if w is not null then return array['flat', w]; end if;
  w := private.content_find(s, 'phone');
  if w is not null then return array['phone', w]; end if;
  if p_type = 'food' then
    w := private.content_find(s, 'meat', 'meat_ok');
    if w is not null then return array['food_rules', w]; end if;
  elsif p_type in ('service', 'made') then
    w := private.content_find(s, 'nogo', 'nogo_ok');
    if w is not null then return array['nogo', w]; end if;
    w := private.content_find(s, 'food', 'food_ok');
    if w is not null then return array['made_food', w]; end if;
  else
    w := private.content_find(s, 'selling', 'selling_ok');
    if w is not null then return array['class_food', w]; end if;
  end if;
  return null;
end $$;

-- hint = the kind (the app picks the sentence), detail = the word; never a flat or phone number, which would stay in a log.
create function private.content_refuse(p text[]) returns void
language plpgsql immutable set search_path = '' as $$
begin
  raise exception '%', case p[1] when 'flat' then 'no flat number on a public page' when 'phone' then 'no phone number on a public page'
      when 'food_rules' then 'food not allowed in V1' when 'made_food' then 'food goes on a food page' when 'class_food' then 'selling food goes on a food page'
      else 'not allowed on Aangan' end
    using errcode = '23514', hint = p[1], detail = case when p[1] in ('flat', 'phone') then '' else p[2] end;
end $$;

create function private.content_guard(p_type text, p_texts text[]) returns void
language plpgsql immutable set search_path = '' as $$
declare
  x text;
  bad text[];
begin
  foreach x in array p_texts loop
    bad := private.content_problem(p_type, x);
    if bad is not null then perform private.content_refuse(bad); end if;
  end loop;
end $$;

-- The food categories (CATEGORIES.food in the app) belong to food pages; any other key is read like a word on the page.
create function private.category_problem(p_type text, p_category text) returns text[]
language sql immutable set search_path = '' as $$
  select case when p_type <> 'food' and p_category in ('tiffin', 'cakes_bakes', 'snacks', 'festive_sweets', 'pickles', 'healthy_meals')
              then array[case when p_type in ('service', 'made') then 'made_food' else 'class_food' end, replace(p_category, '_', ' ')]
              else private.content_problem(p_type, p_category) end;
$$;

-- Everything public on a page of this type, for the last look when it is published. What belongs to another type (a draft
-- that changed its type) isn't shown, so it isn't read.
create function private.page_content_problem(b public.business) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare
  x text;
  bad text[] := private.category_problem(b.type, b.category);
begin
  if bad is not null then return bad; end if;
  for x in
    select v from unnest(array[b.name, b.category_other, b.bio, b.timings_note, b.trial_note]) v
    union all select v from public.catalog_item c, unnest(array[c.name, c.unit, c.note]) v where c.business_id = b.id and c.is_on and c.kind = b.type
    union all select v from public.menu_item m, unnest(array[m.name, m.unit, m.shelf_note]) v where m.business_id = b.id and m.is_on and b.type = 'food'
    union all select d.name from public.menu_drop d where d.business_id = b.id and d.ended_at is null and b.type = 'food'
    union all select t.name from public.tiffin_plan t where t.business_id = b.id and t.active and b.type = 'food'
    union all select z.name from public.batch z where z.business_id = b.id and z.active and b.type in ('class', 'event')
  loop
    bad := private.content_problem(b.type, x);
    if bad is not null then return bad; end if;
  end loop;
  for x in select v from public.event e, unnest(array[e.name, e.about]) v where e.business_id = b.id and e.status = 'on' and private.event_ends(e) > private.clock() loop
    bad := private.content_problem('event', x);
    if bad is not null then return bad; end if;
  end loop;
  return null;
end $$;

-- ---------- The page itself ----------
create function private.business_content_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  whole boolean := tg_op = 'INSERT' or new.type is distinct from old.type;
  bad text[];
begin
  if tg_op = 'UPDATE' and new.type is distinct from old.type and old.published_at is not null then
    raise exception 'the type is fixed' using errcode = '23514', hint = 'type_fixed';
  end if;
  if whole or new.category is distinct from old.category then
    bad := private.category_problem(new.type, new.category);
    if bad is not null then perform private.content_refuse(bad); end if;
  end if;
  perform private.content_guard(new.type, array[
    case when whole or new.name is distinct from old.name then new.name end,
    case when whole or new.category_other is distinct from old.category_other then new.category_other end,
    case when whole or new.bio is distinct from old.bio then new.bio end,
    case when whole or new.timings_note is distinct from old.timings_note then new.timings_note end,
    case when whole or new.trial_note is distinct from old.trial_note then new.trial_note end]);
  return new;
end $$;
create trigger business_content_guard before insert or update of type, category, category_other, name, bio, timings_note, trial_note on public.business
  for each row execute function private.business_content_guard();

-- The two guards from S11a and S11b looked at unchanged text too; their rules now live in business_content_guard.
create or replace function private.business_food_guard() returns trigger
language plpgsql security definer set search_path = '' as $$ begin return new; end $$;
create or replace function private.business_catalog_guard() returns trigger
language plpgsql security definer set search_path = '' as $$ begin return new; end $$;
-- Still asked by older checks: the same lists.
create or replace function private.food_blocked(p text) returns boolean
language sql immutable set search_path = '' as $$ select private.content_find(private.content_norm(p), 'meat', 'meat_ok') is not null; $$;
create or replace function private.made_food(p text) returns boolean
language sql immutable set search_path = '' as $$ select private.content_find(private.content_norm(p), 'food', 'food_ok') is not null; $$;
create or replace function private.service_blocked(p text) returns boolean
language sql immutable set search_path = '' as $$ select private.content_find(private.content_norm(p), 'nogo', 'nogo_ok') is not null; $$;

-- ---------- What is on the page ----------
create or replace function private.catalog_item_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  whole boolean := tg_op = 'INSERT' or (new.is_on and not old.is_on);
begin
  if not exists (select 1 from public.business b where b.id = new.business_id and b.type = new.kind) then
    raise exception 'items are for service or made-at-home pages' using errcode = '23514';
  end if;
  perform private.content_guard(new.kind, array[
    case when whole or new.name is distinct from old.name then new.name end,
    case when whole or new.unit is distinct from old.unit then new.unit end,
    case when whole or new.note is distinct from old.note then new.note end]);
  if new.photo_id is not null
     and not exists (select 1 from public.business_photo ph where ph.id = new.photo_id and ph.business_id = new.business_id) then
    raise exception 'not your photo' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function private.menu_item_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  whole boolean := tg_op = 'INSERT' or (new.is_on and not old.is_on);
begin
  perform private.content_guard('food', array[
    case when whole or new.name is distinct from old.name then new.name end,
    case when whole or new.unit is distinct from old.unit then new.unit end,
    case when whole or new.shelf_note is distinct from old.shelf_note then new.shelf_note end]);
  if not exists (select 1 from public.business b where b.id = new.business_id and b.type = 'food') then
    raise exception 'menu items are for food pages' using errcode = '23514';
  end if;
  return new;
end $$;

-- Drops, tiffin plans, batches and events: their name (and an event's description) shows on the page.
create function private.name_content_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.name is distinct from old.name then
    perform private.content_guard((select b.type from public.business b where b.id = new.business_id), array[new.name]);
  end if;
  return new;
end $$;
create trigger menu_drop_content_guard before insert or update of name on public.menu_drop for each row execute function private.name_content_guard();
create trigger tiffin_plan_content_guard before insert or update of name on public.tiffin_plan for each row execute function private.name_content_guard();
create trigger batch_content_guard before insert or update of name on public.batch for each row execute function private.name_content_guard();

create function private.event_content_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.content_guard('event', array[
    case when tg_op = 'INSERT' or new.name is distinct from old.name then new.name end,
    case when tg_op = 'INSERT' or new.about is distinct from old.about then new.about end]);
  return new;
end $$;
create trigger event_content_guard before insert or update of name, about on public.event for each row execute function private.event_content_guard();

-- The first word of a host's name shows on public pages: a name, never a flat or phone number.
create function private.person_name_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  bad text[];
begin
  if tg_op = 'INSERT' or new.full_name is distinct from old.full_name then
    bad := private.content_problem('class', new.full_name);
    if bad[1] in ('flat', 'phone') then perform private.content_refuse(bad); end if;
  end if;
  return new;
end $$;
create trigger person_name_guard before insert or update of full_name on public.profile for each row execute function private.person_name_guard();

-- ---------- Publishing: the last look ----------
create or replace function public.business_publish(p_business uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  b public.business;
  why text;
  bad text[];
begin
  if uid is null then raise exception 'not your page' using errcode = '42501'; end if;
  perform private.host_status_lock(uid);
  select * into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if b.status = 'live' then return; end if;
  if b.status = 'paused' then raise exception 'paused by Aangan' using errcode = '55000'; end if;
  if b.closed_at is not null then raise exception 'closed' using errcode = '55000'; end if;
  why := coalesce(private.host_blocked(uid), case when b.stop_reason is not null then 'stopped' end);
  if why is not null then raise exception 'not now' using errcode = '55000', hint = why; end if;
  if not exists (
    select 1 from public.host_agreement_acceptance a
     where a.profile_id = uid and a.version = private.host_agreement_version()
  ) then
    raise exception 'Host Agreement not accepted' using errcode = 'P0H01';
  end if;
  if not (private.checklist(b) ->> 'can_publish')::boolean then
    raise exception 'checklist not done' using errcode = '23514';
  end if;
  bad := private.page_content_problem(b);
  if bad is not null then perform private.content_refuse(bad); end if;
  update public.business
     set status = 'live', published_at = now(), status_reason = null, status_note = null, status_at = now()
   where id = b.id;
  perform private.audit_user(uid, 'page.published', 'business:' || b.id::text);
  perform private.count_event('page_published');
end;
$function$;

revoke execute on function private.content_rule(text), private.content_norm(text), private.content_find(text, text, text), private.content_problem(text, text),
  private.content_refuse(text[]), private.content_guard(text, text[]), private.category_problem(text, text), private.page_content_problem(public.business),
  private.business_content_guard(), private.name_content_guard(), private.event_content_guard(), private.person_name_guard() from public, anon, authenticated;
