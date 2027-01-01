import type { BaseUnit, Conversion } from "@/domain/units";

/** Demo ingredients with their conversions and the products that supply them (FR-031, FR-032). */
export interface DemoIngredient {
  name: string;
  aliases: string[];
  baseUnit: BaseUnit;
  conversions: Conversion[];
  /** Product names: the primary one first, then the alternatives. */
  products: [primary: string, ...alternatives: string[]];
}

type Rates = Partial<Record<Conversion["fromUnit"], number>>;

/** `rates` says how many base units one unit is: `{ piece: 120 }` means 1 piece = 120 g. */
function ingredient(
  name: string,
  baseUnit: BaseUnit,
  rates: Rates = {},
  more: { aliases?: string[]; products?: DemoIngredient["products"] } = {},
): DemoIngredient {
  const conversions = Object.entries(rates).map(([fromUnit, toBase]) => ({
    fromUnit: fromUnit as Conversion["fromUnit"],
    toBase,
  }));
  return { name, aliases: more.aliases ?? [], baseUnit, conversions, products: more.products ?? [name] };
}

export const INGREDIENTS: DemoIngredient[] = [
  ingredient("Onion", "g", { piece: 120 }, { aliases: ["vengayam"], products: ["Onion", "Small Onion"] }),
  ingredient(
    "Small Onion",
    "g",
    { piece: 12 },
    { aliases: ["shallot", "chinna vengayam"], products: ["Small Onion", "Onion"] },
  ),
  ingredient("Tomato", "g", { piece: 90 }, { aliases: ["thakkali"], products: ["Tomato", "Country Tomato"] }),
  ingredient("Potato", "g", { piece: 110 }, { aliases: ["urulaikizhangu"] }),
  ingredient("Carrot", "g", { piece: 80 }),
  ingredient("Beans", "g"),
  ingredient("Green Peas", "g", { cup: 145 }, { aliases: ["pattani"] }),
  ingredient("Cauliflower", "g", { piece: 500 }),
  ingredient("Drumstick", "piece", {}, { aliases: ["murungakkai"] }),
  ingredient("Green Chilli", "g", { piece: 5 }, { aliases: ["pachai milagai"] }),
  ingredient("Ginger", "g", { tbsp: 8, piece: 10 }, { aliases: ["inji"] }),
  ingredient("Garlic", "g", { piece: 4 }, { aliases: ["poondu"] }),
  ingredient("Lemon", "piece", {}, { aliases: ["elumichai"] }),
  ingredient("Coconut", "g", { piece: 300, cup: 80 }, { aliases: ["thengai"] }),
  ingredient("Spinach", "g", { bunch: 250 }, { aliases: ["palak"] }),
  ingredient("Coriander Leaves", "g", { bunch: 50, tbsp: 4 }, { aliases: ["kothamalli"] }),
  ingredient("Mint Leaves", "g", { bunch: 50, tbsp: 3 }, { aliases: ["pudina"] }),
  ingredient("Curry Leaves", "g", { bunch: 30, piece: 0.2 }, { aliases: ["karuveppilai"] }),

  ingredient("Toor Dal", "g", { cup: 200 }, { aliases: ["thuvaram paruppu"] }),
  ingredient("Moong Dal", "g", { cup: 200 }, { aliases: ["pasi paruppu"] }),
  ingredient("Urad Dal", "g", { cup: 200, tsp: 4 }, { aliases: ["ulutham paruppu"] }),
  ingredient("Chana Dal", "g", { cup: 190, tsp: 4 }, { aliases: ["kadalai paruppu"] }),

  ingredient("Basmati Rice", "g", { cup: 190 }),
  ingredient("Raw Rice", "g", { cup: 200 }, { aliases: ["pacharisi"], products: ["Raw Rice", "Ponni Rice"] }),
  ingredient("Ponni Rice", "g", { cup: 195 }, { products: ["Ponni Rice", "Raw Rice"] }),
  ingredient("Idli Rice", "g", { cup: 200 }),
  ingredient("Rava", "g", { cup: 170 }, { aliases: ["sooji"] }),

  ingredient("Mustard Seeds", "g", { tsp: 3 }, { aliases: ["kadugu"] }),
  ingredient("Cumin Seeds", "g", { tsp: 2 }, { aliases: ["jeera", "seeragam"] }),
  ingredient("Black Pepper", "g", { tsp: 3 }, { aliases: ["milagu"] }),
  ingredient("Turmeric Powder", "g", { tsp: 3 }, { aliases: ["manjal thool"] }),
  ingredient("Chilli Powder", "g", { tsp: 3 }, { aliases: ["milagai thool"] }),
  ingredient("Coriander Powder", "g", { tsp: 2 }, { aliases: ["malli thool"] }),
  ingredient("Garam Masala", "g", { tsp: 2 }),
  ingredient("Sambar Powder", "g", { tsp: 3 }),
  ingredient("Rasam Powder", "g", { tsp: 3 }),
  ingredient("Dry Red Chilli", "g", { piece: 1 }, { aliases: ["vara milagai"] }),
  ingredient("Fenugreek Seeds", "g", { tsp: 4 }, { aliases: ["vendhayam"] }),
  ingredient("Fennel Seeds", "g", { tsp: 2 }, { aliases: ["sombu"] }),
  ingredient("Cardamom", "g", { piece: 0.3 }, { aliases: ["elakkai"] }),
  ingredient("Cloves", "g", { piece: 0.1 }, { aliases: ["kirambu"] }),
  ingredient("Cinnamon", "g", { piece: 3 }, { aliases: ["pattai"] }),
  ingredient("Bay Leaf", "g", { piece: 0.5 }, { aliases: ["brinji ilai"] }),
  ingredient("Asafoetida", "g", { tsp: 3 }, { aliases: ["hing", "perungayam"] }),
  ingredient("Tamarind", "g", { tbsp: 15 }, { aliases: ["puli"] }),
  ingredient("Salt", "g", { tsp: 6 }, { aliases: ["uppu"] }),

  // No groundnut oil as an alternative: the recipes that use this carry no peanut tag (P-27).
  ingredient("Cooking Oil", "ml", {}, { aliases: ["ennai"], products: ["Sunflower Oil"] }),
  ingredient("Gingelly Oil", "ml", {}, { aliases: ["nallennai", "sesame oil"] }),
  ingredient("Coconut Oil", "ml", {}, { aliases: ["thengai ennai"] }),
  ingredient("Ghee", "ml", {}, { aliases: ["nei"] }),
  ingredient("Curd", "g", { cup: 240, tbsp: 15 }, { aliases: ["thayir", "yogurt"] }),
  ingredient("Paneer", "g"),
  ingredient("Cashew Nuts", "g", { piece: 1.5 }, { aliases: ["mundhiri", "cashew"] }),
];
