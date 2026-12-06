import type { IncomeType } from "../config/constants";

/**
 * Words the rule-based reader (ruleParser.ts) recognises.
 *
 * Categories are listed by name in order of preference: the first one that
 * exists in the database wins. That's why most rows name a fallback
 * ("Food" first, then "Dining"). A `sub` is only used when the chosen
 * category really has that subcategory.
 *
 * To teach the bot a new shop: add it to the right row's `words`.
 */

export interface CategoryKeyword {
  words: string[];
  categories: string[];
  sub?: string;
}

export const CATEGORY_KEYWORDS: CategoryKeyword[] = [
  // Groceries
  { words: ["patel", "iqbal", "sabzi", "indian store", "desi store"], categories: ["Groceries"], sub: "Indian grocery" },
  {
    words: [
      "grocery", "groceries", "costco", "walmart", "no frills", "nofrills", "loblaws", "freshco", "food basics",
      "sobeys", "superstore", "fortinos", "farm boy", "t&t", "adonis", "metro", "vegetables", "veggies", "fruits",
      "milk", "eggs", "bread",
    ],
    categories: ["Groceries"],
  },

  // Eating out
  { words: ["dinner"], categories: ["Food", "Dining"], sub: "Dinner" },
  { words: ["lunch"], categories: ["Food", "Dining"], sub: "Lunch" },
  { words: ["breakfast", "brunch", "restaurant", "eating out", "shawarma", "sushi", "biryani", "pizza", "burger"], categories: ["Food", "Dining"], sub: "Eating Out" },
  {
    words: ["coffee", "tim hortons", "tims", "starbucks", "chai", "tea", "bubble tea", "boba", "juice", "smoothie", "cafe"],
    categories: ["Food", "Dining"],
    sub: "Beverages",
  },
  { words: ["snack", "snacks", "chips"], categories: ["Food", "Dining"], sub: "Snacks" },
  { words: ["dessert", "ice cream", "cake", "sweets", "donut"], categories: ["Food", "Dining"], sub: "Dessert" },
  { words: ["doordash", "uber eats", "ubereats", "skip the dishes", "skipthedishes", "takeout", "take out", "zomato"], categories: ["Food", "Dining"], sub: "Ordering from outside" },
  { words: ["mcdonalds", "mcd", "kfc", "wendys", "a&w", "popeyes", "chipotle", "dominos"], categories: ["Food", "Dining"], sub: "Eating Out" },

  // Getting around
  { words: ["uber", "lyft", "taxi", "cab"], categories: ["Transport"], sub: "Uber/Lyft Ride" },
  { words: ["ttc", "presto", "go train", "bus", "train", "streetcar"], categories: ["Transport"], sub: "Subway" },
  { words: ["gas", "petrol", "fuel", "esso", "petro canada", "parking", "car wash", "407", "oil change", "car insurance", "tires"], categories: ["Transport"], sub: "Car" },

  // Home and bills
  { words: ["rent"], categories: ["Rent"] },
  { words: ["hydro", "electricity", "electric bill", "power bill"], categories: ["Electricity bill", "Utilities"] },
  { words: ["water bill", "gas bill", "enbridge", "heating", "utilities", "utility bill"], categories: ["Utilities"] },
  { words: ["wifi", "wi-fi", "internet"], categories: ["Wifi", "Utilities"] },
  { words: ["phone bill", "mobile bill", "phone recharge", "recharge", "fido", "koodo", "freedom mobile", "virgin mobile", "public mobile", "chatr"], categories: ["Mobile Bill", "Utilities"] },
  { words: ["laundry", "dry clean", "dry cleaning"], categories: ["Laundry", "Household"] },
  { words: ["toiletries", "toilet paper", "detergent", "shampoo", "soap", "tissue"], categories: ["Household", "Shopping"], sub: "Toiletries" },
  { words: ["furniture", "sofa", "mattress", "ikea"], categories: ["Household", "Shopping"], sub: "Furniture" },
  { words: ["utensils", "kitchen", "cookware"], categories: ["Household", "Shopping"], sub: "Kitchen" },
  { words: ["appliance", "appliances", "home depot", "canadian tire"], categories: ["Household", "Shopping"], sub: "Applicances" },

  // Health
  { words: ["pharmacy", "shoppers", "shoppers drug mart", "medicine", "medicines", "tablets", "vitamins", "rexall"], categories: ["Medicine", "Healthcare"] },
  { words: ["doctor", "dentist", "dental", "clinic", "physio", "glasses", "eye test", "hospital"], categories: ["Healthcare", "Medicine"] },

  // Fun
  { words: ["movie", "movies", "cinema", "cineplex"], categories: ["Entertainment"], sub: "Movie" },
  { words: ["concert", "bowling", "games", "game", "museum", "tickets"], categories: ["Entertainment"] },
  {
    words: ["netflix", "disney", "disney plus", "hotstar", "crave", "prime video", "amazon prime", "youtube premium", "spotify", "apple music"],
    categories: ["Subscriptions", "Entertainment"],
    sub: "Ott Subscription",
  },
  { words: ["discord", "discord nitro"], categories: ["Subscriptions", "Entertainment"], sub: "Discord Subscription" },
  { words: ["uber one", "instacart plus", "dashpass"], categories: ["Subscriptions"], sub: "Food/Grocery Delivery App" },
  { words: ["icloud", "chatgpt", "subscription", "membership"], categories: ["Subscriptions", "Entertainment"] },
  { words: ["party", "drinks", "bar", "pub", "beer", "wine", "lcbo", "alcohol"], categories: ["Social life", "Entertainment"] },

  // Shopping
  { words: ["shoes", "sneakers", "boots"], categories: ["Apparel", "Shopping"], sub: "Shoes" },
  { words: ["clothes", "clothing", "shirt", "tshirt", "t-shirt", "jeans", "jacket", "dress", "h&m", "zara", "uniqlo", "old navy"], categories: ["Apparel", "Shopping"], sub: "Clothing" },
  { words: ["salon", "haircut", "hair cut", "makeup", "sephora", "skincare", "nails", "spa", "threading", "waxing"], categories: ["Beauty", "Shopping"] },
  { words: ["amazon", "mall", "winners", "dollarama", "best buy", "electronics", "online order"], categories: ["Shopping"] },
  { words: ["gift", "gifts", "present", "birthday gift"], categories: ["Gift", "Shopping"] },

  // Other big ones
  { words: ["life insurance", "insurance"], categories: ["Life Insurance"] },
  { words: ["mom", "dad", "mummy", "papa", "parents", "sent home", "remitly", "wise transfer", "remittance"], categories: ["Family Support"] },
  { words: ["ircc", "immigration", "passport", "biometrics", "pr fee", "work permit"], categories: ["Immigration Expense"] },
  { words: ["flight", "flights", "hotel", "airbnb", "trip"], categories: ["Other"] },
];

/**
 * Words that mean money came in. Checked in this order. `type: null` means the
 * word only says "income", not which kind: the bot asks for the type.
 */
export const INCOME_KEYWORDS: { words: string[]; type: IncomeType | null }[] = [
  { words: ["salary", "paycheck", "paycheque", "pay cheque", "payroll", "payday", "pay day"], type: "salary" },
  { words: ["bonus"], type: "bonus" },
  { words: ["dividend", "dividends"], type: "dividend" },
  {
    words: [
      "refund", "refunded", "cashback", "cash back", "interest earned", "reimbursement", "reimbursed", "tax return",
      "freelance", "side income",
    ],
    type: "other",
  },
  { words: ["income", "received", "got paid"], type: null },
];

/** Words that mean "this one is for the whole family". */
export const FAMILY_WORDS = ["family", "shared", "household", "joint", "both of us"];

/** Extra names people use for an account. Key: what they type; value: a word in the account's name. */
export const ACCOUNT_ALIASES: Record<string, string> = {
  debit: "chequing",
  checking: "chequing",
  "american express": "amex",
};
