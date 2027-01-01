import type { PACK_UNITS, SELL_UNITS } from "@/shared/enums";

/**
 * Demo products (FR-045): realistic names, sizes and prices for building and testing.
 * The text was written with AI help and makes no health claims (BR-038, P-44).
 */

export type DemoVariant = { rupees: number; stock: number } & (
  | { kind: "PACK"; size: number; unit: (typeof PACK_UNITS)[number] }
  | {
      kind: "LOOSE";
      sellUnit: (typeof SELL_UNITS)[number];
      minQty: number;
      stepQty: number;
      maxQty: number;
    }
);

export interface DemoProduct {
  name: string;
  category: string;
  /** Tamil script and Tamil in English letters, for search (FR-002). */
  aliases: string[];
  description: string;
  variants: DemoVariant[];
}

const PACKS_IN_STOCK = 40;
const GRAMS_IN_STOCK = 20_000;
const PIECES_IN_STOCK = 60;

const grams = (size: number, rupees: number, stock = PACKS_IN_STOCK): DemoVariant => ({
  kind: "PACK",
  size,
  unit: "g",
  rupees,
  stock,
});
const kilos = (size: number, rupees: number, stock?: number) => grams(size * 1000, rupees, stock);
const millilitres = (size: number, rupees: number): DemoVariant => ({
  kind: "PACK",
  size,
  unit: "ml",
  rupees,
  stock: PACKS_IN_STOCK,
});
const litres = (size: number, rupees: number) => millilitres(size * 1000, rupees);
const bunch = (rupees: number): DemoVariant => ({
  kind: "PACK",
  size: 1,
  unit: "bunch",
  rupees,
  stock: PACKS_IN_STOCK,
});
/** Vegetables by weight, 250 g at a time. */
const byWeight = (rupeesPerKg: number): DemoVariant => ({
  kind: "LOOSE",
  sellUnit: "kg",
  minQty: 250,
  stepQty: 250,
  maxQty: 5000,
  rupees: rupeesPerKg,
  stock: GRAMS_IN_STOCK,
});
/** Things bought in small amounts, 50 g at a time. */
const bySmallWeight = (rupeesPerKg: number): DemoVariant => ({
  kind: "LOOSE",
  sellUnit: "kg",
  minQty: 50,
  stepQty: 50,
  maxQty: 1000,
  rupees: rupeesPerKg,
  stock: GRAMS_IN_STOCK / 4,
});
const byPiece = (rupeesEach: number): DemoVariant => ({
  kind: "LOOSE",
  sellUnit: "piece",
  minQty: 1,
  stepQty: 1,
  maxQty: 20,
  rupees: rupeesEach,
  stock: PIECES_IN_STOCK,
});

/** In display order. */
export const PRODUCT_CATEGORIES = [
  "Vegetables",
  "Dals & Pulses",
  "Rice & Flour",
  "Spices",
  "Oils & Ghee",
  "Dairy",
  "Nuts & Sweeteners",
];

function inCategory(
  category: string,
  rows: [name: string, aliases: string[], description: string, variants: DemoVariant[]][],
): DemoProduct[] {
  return rows.map(([name, aliases, description, variants]) => ({
    name,
    category,
    aliases,
    description,
    variants,
  }));
}

export const PRODUCTS: DemoProduct[] = [
  ...inCategory("Vegetables", [
    ["Onion", ["vengayam", "வெங்காயம்", "pyaz"], "Medium red onions for everyday cooking.", [byWeight(40)]],
    [
      "Small Onion",
      ["chinna vengayam", "sambar vengayam", "சின்ன வெங்காயம்", "shallots"],
      "Small red onions, the usual choice for sambar.",
      [byWeight(70)],
    ],
    ["Tomato", ["thakkali", "தக்காளி"], "Ripe red hybrid tomatoes.", [byWeight(30)]],
    [
      "Country Tomato",
      ["nattu thakkali", "நாட்டுத் தக்காளி"],
      "Local tomatoes with a tangy taste, good for rasam.",
      [byWeight(36)],
    ],
    ["Potato", ["urulaikizhangu", "உருளைக்கிழங்கு", "aloo"], "Medium potatoes.", [byWeight(36)]],
    ["Carrot", ["கேரட்"], "Orange Ooty carrots.", [byWeight(60)]],
    ["Beans", ["பீன்ஸ்", "french beans"], "Tender green beans.", [byWeight(80)]],
    ["Green Peas", ["pattani", "பச்சை பட்டாணி", "matar"], "Fresh shelled peas.", [byWeight(120)]],
    ["Cauliflower", ["காலிஃபிளவர்", "gobi"], "One medium cauliflower.", [byPiece(35)]],
    ["Brinjal", ["kathirikai", "கத்திரிக்காய்", "eggplant"], "Small purple brinjals.", [byWeight(45)]],
    ["Drumstick", ["murungakkai", "முருங்கைக்காய்"], "Long drumsticks for sambar and kuzhambu.", [byPiece(8)]],
    ["Beetroot", ["பீட்ரூட்"], "Medium beetroots.", [byWeight(40)]],
    ["Ladies Finger", ["vendakkai", "வெண்டைக்காய்", "okra", "bhindi"], "Tender green okra.", [byWeight(50)]],
    ["Cabbage", ["muttaikose", "முட்டைகோஸ்"], "Firm green cabbage, cut to weight.", [byWeight(30)]],
    ["Green Chilli", ["pachai milagai", "பச்சை மிளகாய்"], "Hot green chillies.", [bySmallWeight(80)]],
    ["Ginger", ["inji", "இஞ்சி", "adrak"], "Fresh ginger root.", [bySmallWeight(120)]],
    ["Garlic", ["poondu", "பூண்டு", "lehsun"], "Whole garlic bulbs.", [bySmallWeight(200)]],
    ["Lemon", ["elumichai", "எலுமிச்சை", "nimbu"], "Juicy yellow lemons, sold one by one.", [byPiece(5)]],
    ["Coconut", ["thengai", "தேங்காய்"], "One husked coconut.", [byPiece(35)]],
    ["Spinach", ["pasalai keerai", "பசலைக்கீரை", "palak"], "One bunch of spinach.", [bunch(20)]],
    ["Coriander Leaves", ["kothamalli", "கொத்தமல்லி", "dhania patta"], "One bunch.", [bunch(10)]],
    ["Mint Leaves", ["pudina", "புதினா"], "One bunch.", [bunch(10)]],
    ["Curry Leaves", ["karuveppilai", "கறிவேப்பிலை"], "One bunch.", [bunch(5)]],
  ]),
  ...inCategory("Dals & Pulses", [
    [
      "Toor Dal",
      ["thuvaram paruppu", "துவரம் பருப்பு", "arhar dal"],
      "Split pigeon peas for sambar and dal.",
      // The large pack is out of stock on purpose, so that state can be seen and tested.
      [grams(500, 80), kilos(1, 150), kilos(5, 720, 0)],
    ],
    [
      "Moong Dal",
      ["pasi paruppu", "பாசிப்பருப்பு"],
      "Split yellow moong dal.",
      [grams(500, 65), kilos(1, 125)],
    ],
    [
      "Urad Dal",
      ["ulutham paruppu", "உளுத்தம் பருப்பு"],
      "Whole white urad dal for idli, dosa and vada.",
      [grams(500, 75), kilos(1, 145)],
    ],
    ["Chana Dal", ["kadalai paruppu", "கடலைப்பருப்பு"], "Split Bengal gram.", [grams(500, 50), kilos(1, 95)]],
    ["Masoor Dal", ["mysore paruppu", "மைசூர் பருப்பு"], "Split red lentils.", [grams(500, 55), kilos(1, 105)]],
    [
      "Kabuli Chana",
      ["kondakadalai", "கொண்டைக்கடலை", "chickpeas"],
      "Large white chickpeas.",
      [grams(500, 70), kilos(1, 135)],
    ],
    ["Green Gram", ["pachai payaru", "பச்சைப்பயறு"], "Whole green moong.", [grams(500, 65), kilos(1, 125)]],
  ]),
  ...inCategory("Rice & Flour", [
    [
      "Basmati Rice",
      ["பாஸ்மதி அரிசி"],
      "Long-grain rice for biryani and pulao.",
      [grams(500, 60), kilos(1, 110), kilos(5, 500)],
    ],
    [
      "Ponni Rice",
      ["பொன்னி அரிசி", "boiled rice"],
      "Everyday boiled rice.",
      [kilos(1, 62), kilos(5, 300), kilos(10, 590)],
    ],
    [
      "Raw Rice",
      ["pacharisi", "பச்சரிசி"],
      "Raw rice for pongal and variety rice.",
      [kilos(1, 55), kilos(5, 265)],
    ],
    ["Idli Rice", ["இட்லி அரிசி"], "Short, thick rice for batter.", [kilos(1, 50), kilos(5, 240)]],
    [
      "Wheat Flour",
      ["godhumai maavu", "கோதுமை மாவு", "atta"],
      "Flour for chapati and poori.",
      [kilos(1, 55), kilos(5, 260)],
    ],
    ["Rava", ["ravai", "ரவை", "sooji", "semolina"], "Medium rava for upma.", [grams(500, 30), kilos(1, 55)]],
    ["Rice Flour", ["arisi maavu", "அரிசி மாவு"], "Fine rice flour.", [grams(500, 30), kilos(1, 56)]],
    [
      "Gram Flour",
      ["kadalai maavu", "கடலை மாவு", "besan"],
      "For bajji and bonda.",
      [grams(500, 55), kilos(1, 105)],
    ],
    ["Poha", ["aval", "அவல்", "flattened rice"], "Medium flattened rice.", [grams(500, 35)]],
  ]),
  ...inCategory("Spices", [
    ["Mustard Seeds", ["kadugu", "கடுகு"], "Small black mustard.", [grams(100, 15), grams(250, 35)]],
    ["Cumin Seeds", ["seeragam", "சீரகம்", "jeera"], "Whole cumin.", [grams(100, 40), grams(250, 95)]],
    ["Black Pepper", ["milagu", "மிளகு"], "Whole peppercorns.", [grams(50, 45), grams(100, 85)]],
    [
      "Turmeric Powder",
      ["manjal thool", "மஞ்சள் தூள்", "haldi"],
      "Ground turmeric.",
      [grams(100, 30), grams(250, 70)],
    ],
    [
      "Chilli Powder",
      ["milagai thool", "மிளகாய் தூள்"],
      "Hot red chilli powder.",
      [grams(100, 40), grams(250, 95)],
    ],
    [
      "Coriander Powder",
      ["malli thool", "மல்லித் தூள்", "dhania powder"],
      "Ground coriander seeds.",
      [grams(100, 30), grams(250, 70)],
    ],
    ["Garam Masala", ["கரம் மசாலா"], "Blend of warm spices.", [grams(50, 35), grams(100, 65)]],
    ["Sambar Powder", ["சாம்பார் பொடி"], "Ready mix for sambar.", [grams(100, 45), grams(250, 105)]],
    ["Rasam Powder", ["ரசப்பொடி"], "Ready mix for rasam.", [grams(100, 45)]],
    [
      "Dry Red Chilli",
      ["vara milagai", "kaintha milagai", "காய்ந்த மிளகாய்"],
      "Whole dried chillies.",
      [grams(100, 35), grams(250, 80)],
    ],
    ["Fenugreek Seeds", ["vendhayam", "வெந்தயம்", "methi"], "Whole fenugreek.", [grams(100, 15)]],
    ["Fennel Seeds", ["sombu", "சோம்பு", "saunf"], "Whole fennel.", [grams(100, 30)]],
    ["Cardamom", ["elakkai", "ஏலக்காய்", "elaichi"], "Green cardamom pods.", [grams(10, 40)]],
    ["Cloves", ["kirambu", "கிராம்பு", "laung"], "Whole cloves.", [grams(25, 35)]],
    ["Cinnamon", ["pattai", "பட்டை"], "Cinnamon sticks.", [grams(50, 40)]],
    ["Bay Leaf", ["brinji ilai", "பிரிஞ்சி இலை", "tej patta"], "Dried bay leaves.", [grams(10, 10)]],
    [
      "Asafoetida",
      ["perungayam", "பெருங்காயம்", "hing"],
      "Asafoetida powder (contains wheat).",
      [grams(50, 60)],
    ],
    [
      "Tamarind",
      ["puli", "புளி", "imli"],
      "Tamarind with the seeds removed.",
      [grams(250, 50), grams(500, 95)],
    ],
    ["Salt", ["uppu", "உப்பு"], "Crystal table salt.", [kilos(1, 25)]],
  ]),
  ...inCategory("Oils & Ghee", [
    [
      "Sunflower Oil",
      ["சூரியகாந்தி எண்ணெய்", "refined oil"],
      "Everyday cooking oil.",
      [millilitres(500, 75), litres(1, 140), litres(5, 680)],
    ],
    [
      "Gingelly Oil",
      ["nallennai", "நல்லெண்ணெய்", "sesame oil"],
      "Sesame oil.",
      [millilitres(500, 180), litres(1, 350)],
    ],
    ["Groundnut Oil", ["kadalai ennai", "கடலை எண்ணெய்"], "Peanut oil.", [litres(1, 190)]],
    ["Coconut Oil", ["thengai ennai", "தேங்காய் எண்ணெய்"], "For Kerala-style cooking.", [millilitres(500, 130)]],
    ["Ghee", ["nei", "நெய்"], "Cow's milk ghee.", [millilitres(200, 140), millilitres(500, 330)]],
  ]),
  ...inCategory("Dairy", [
    ["Milk", ["paal", "பால்"], "Toned milk.", [millilitres(500, 28), litres(1, 54)]],
    ["Curd", ["thayir", "தயிர்", "yogurt"], "Thick set curd.", [grams(200, 20), grams(500, 40)]],
    ["Paneer", ["பன்னீர்"], "Fresh paneer block.", [grams(200, 90), grams(500, 210)]],
    ["Butter", ["vennai", "வெண்ணெய்"], "Salted butter.", [grams(100, 58)]],
  ]),
  ...inCategory("Nuts & Sweeteners", [
    [
      "Cashew Nuts",
      ["mundhiri", "முந்திரி", "kaju"],
      "Split cashews for cooking.",
      [grams(50, 55), grams(100, 105)],
    ],
    ["Raisins", ["ular dratchai", "உலர் திராட்சை", "kismis"], "Golden raisins.", [grams(100, 45)]],
    ["Jaggery", ["vellam", "வெல்லம்"], "Jaggery blocks.", [grams(500, 40)]],
    ["Sugar", ["sarkarai", "சர்க்கரை"], "White sugar.", [kilos(1, 46)]],
  ]),
];
