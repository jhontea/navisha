/**
 * The kind of place an activity is about, stored as `place_kind` in the location
 * payload and named after the sticker that shows it. Keep in step with
 * ValidPlaceKind in backend/internal/activity/model.go.
 */
export const PLACE_KINDS = [
  "food", "cafe", "mosque", "temple", "ticket", "park", "beach", "tower", "shopping", "gift", "pin",
] as const

export type PlaceKind = (typeof PLACE_KINDS)[number]

export function isPlaceKind(value: unknown): value is PlaceKind {
  return PLACE_KINDS.includes(value as PlaceKind)
}

/**
 * Google returns several types per place, so the first row with a match wins:
 * a hotel with a restaurant is a hotel, a museum with a cafe is a museum. Churches and
 * synagogues have no sticker of their own.
 * `natural_feature` (beach, peak or lake alike) and `tourist_attraction` say too little.
 */
const GOOGLE_TYPES: [PlaceKind | "worship", string[]][] = [
  ["pin", ["lodging", "airport", "train_station", "subway_station", "light_rail_station", "bus_station", "transit_station", "gas_station", "church", "synagogue"]],
  ["mosque", ["mosque"]],
  ["temple", ["hindu_temple"]],
  ["worship", ["place_of_worship"]],
  ["ticket", ["museum", "amusement_park", "aquarium", "zoo", "art_gallery", "stadium"]],
  ["shopping", ["shopping_mall", "department_store", "supermarket", "book_store", "clothing_store", "convenience_store", "electronics_store", "home_goods_store", "jewelry_store", "shoe_store"]],
  ["ticket", ["movie_theater", "bowling_alley"]],
  ["park", ["park"]],
  ["cafe", ["cafe"]],
  ["food", ["restaurant", "bakery", "bar", "meal_takeaway", "meal_delivery", "food"]],
  ["shopping", ["store"]],
]

/** Google has no Buddhist or Shinto type: those are a plain `place_of_worship`, told apart by name. */
const MOSQUE_NAME = /\b(masjid|mosque|mushola|musholla|surau)/i
const TEMPLE_NAME = /\b(temple|shrine|pagoda|jinja|jingu|taisha|pura|vihara|wihara|candi|kuil|klenteng|wat)\b|[- ](ji|dera)\b/i

export function googlePlaceKind(types: string[] = [], name = ""): PlaceKind {
  const kind = GOOGLE_TYPES.find(([, names]) => names.some((type) => types.includes(type)))?.[0]
  if (kind !== "worship") return kind ?? "pin"
  return MOSQUE_NAME.test(name) ? "mosque" : TEMPLE_NAME.test(name) ? "temple" : "pin"
}

/** Geoapify returns one dotted category; the most specific (longest) prefix wins. */
const GEOAPIFY_CATEGORIES: Record<string, PlaceKind> = {
  catering: "food",
  "catering.cafe": "cafe",
  commercial: "shopping",
  "commercial.food_and_drink.bakery": "food",
  "commercial.gas": "pin",
  "commercial.gift_and_souvenir": "gift",
  entertainment: "ticket",
  "sport.stadium": "ticket",
  beach: "beach",
  "leisure.park": "park",
  "leisure.picnic": "park",
  "leisure.playground": "park",
  national_park: "park",
  natural: "park",
  "religion.place_of_worship.islam": "mosque",
  "religion.place_of_worship.buddhism": "temple",
  "religion.place_of_worship.hinduism": "temple",
  "religion.place_of_worship.shinto": "temple",
  "religion.place_of_worship.sikhism": "temple",
  "tourism.sights.place_of_worship.mosque": "mosque",
  "tourism.sights.place_of_worship.shrine": "temple",
  "tourism.sights.place_of_worship.temple": "temple",
  "tourism.sights.lighthouse": "tower",
  "tourism.sights.tower": "tower",
  "man_made.lighthouse": "tower",
  "man_made.tower": "tower",
}

export function geoapifyPlaceKind(category = ""): PlaceKind {
  const parts = category.split(".")
  for (let n = parts.length; n > 0; n--) {
    const kind = GEOAPIFY_CATEGORIES[parts.slice(0, n).join(".")]
    if (kind) return kind
  }
  return "pin"
}

/**
 * The AI category sets the kind; the place found on the map may only refine it to one of
 * `refine`. "budaya" covers mosques, temples, museums, old towns and events alike, so without that
 * evidence it stays a pin.
 */
const AI_CATEGORIES: Record<string, { kind: PlaceKind; refine: PlaceKind[] }> = {
  kuliner: { kind: "food", refine: ["cafe"] },
  "wisata alam": { kind: "park", refine: ["beach", "ticket", "tower"] },
  budaya: { kind: "pin", refine: ["mosque", "temple", "ticket", "tower", "park"] },
  belanja: { kind: "shopping", refine: ["gift"] },
}

/** Google has no beach type, so a nature stop is also recognised by its name. */
const BEACH_NAME = /\b(beach|pantai)\b/i

export function aiPlaceKind(category: string, name: string, found?: PlaceKind): PlaceKind {
  const rule = AI_CATEGORIES[category.trim().toLowerCase()]
  if (!rule) return "pin"
  if (found && rule.refine.includes(found)) return found
  return rule.kind === "park" && BEACH_NAME.test(name) ? "beach" : rule.kind
}

/**
 * For activities saved without a kind. Only words that settle it count, first match wins, and
 * everything else stays a pin. Hotels and stations come first: "Seoul Station Mart" is no shop.
 */
const NAME_KINDS: [PlaceKind, RegExp][] = [
  ["pin", /\b(hotel|airport|bandara|station|stasiun|terminal)\b/i],
  ["mosque", MOSQUE_NAME],
  ["gift", /\b(oleh[- ]oleh|souvenirs?)\b/i],
  ["cafe", /\b(cafe|kafe|coffee|kopi)\b/i],
  ["food", /\b(restaurant|restoran|warung|rumah makan|ramen|sushi|yakiniku|nasi|bakso|bubur|sate|soto|food)\b/i],
  ["ticket", /\b(museum|aquarium|zoo|safari|stadium|stadion)\b/i],
  ["shopping", /\b(mall|market|mart|pasar|store|shopping)\b/i],
  ["temple", TEMPLE_NAME],
  ["tower", /\b(tower|skytree|lighthouse|mercusuar)\b/i],
  ["beach", /^pantai\b|\bbeach$/i],
  ["park", /\bpark$|^taman\b/i],
]

export function placeKindFromName(name = ""): PlaceKind {
  return NAME_KINDS.find(([, pattern]) => pattern.test(name.trim()))?.[0] ?? "pin"
}
