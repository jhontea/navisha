import { describe, expect, it } from "vitest"

import { STICKER_NAMES } from "@/components/Sticker"
import { aiPlaceKind, geoapifyPlaceKind, googlePlaceKind, PLACE_KINDS, placeKindFromName } from "./placeKind"

it("has a sticker for every kind", () => {
  expect(STICKER_NAMES).toEqual(expect.arrayContaining([...PLACE_KINDS]))
})

describe("googlePlaceKind", () => {
  it.each([
    [["mosque", "place_of_worship"], "mosque"],
    [["hindu_temple", "place_of_worship"], "temple"],
    [["church", "place_of_worship"], "pin"],
    [["synagogue", "place_of_worship"], "pin"],
    [["place_of_worship", "tourist_attraction"], "pin"],
    [["cafe", "restaurant", "store", "food"], "cafe"],
    [["restaurant", "food", "point_of_interest"], "food"],
    [["bakery", "store", "food"], "food"],
    [["museum", "cafe", "tourist_attraction"], "ticket"],
    [["shopping_mall", "movie_theater", "restaurant"], "shopping"],
    [["store", "point_of_interest"], "shopping"],
    [["park", "tourist_attraction"], "park"],
    [["lodging", "restaurant", "spa"], "pin"],
    [["train_station", "transit_station", "store"], "pin"],
    [["natural_feature", "establishment"], "pin"],
    [["tourist_attraction", "point_of_interest", "establishment"], "pin"],
    [["locality", "political"], "pin"],
    [undefined, "pin"],
  ])("%j is %s", (types, kind) => {
    expect(googlePlaceKind(types)).toBe(kind)
  })

  it.each([
    ["Sensō-ji", "temple"],
    ["Kiyomizu-dera", "temple"],
    ["Fushimi Inari Taisha", "temple"],
    ["Pura Tanah Lot", "temple"],
    ["Wat Arun", "temple"],
    ["Masjidil Haram", "mosque"],
    ["Prophet's Mosque", "mosque"],
    ["Gereja Katedral Jakarta", "pin"],
    ["Watford Meeting House", "pin"],
  ])("a plain place of worship named %s is %s", (name, kind) => {
    expect(googlePlaceKind(["tourist_attraction", "place_of_worship", "establishment"], name)).toBe(kind)
  })

  it("keeps a temple with a shop or garden a temple", () => {
    expect(googlePlaceKind(["park", "store", "place_of_worship"], "Meiji Jingu")).toBe("temple")
  })

  it("never lets the name overrule a clear type", () => {
    expect(googlePlaceKind(["church", "place_of_worship"], "Temple Church")).toBe("pin")
    expect(googlePlaceKind(["restaurant", "food"], "Temple Bar")).toBe("food")
    expect(googlePlaceKind(["tourist_attraction"], "Masjid Street")).toBe("pin")
  })
})

describe("geoapifyPlaceKind", () => {
  it.each([
    ["catering.restaurant.japanese", "food"],
    ["catering.cafe.coffee_shop", "cafe"],
    ["commercial.shopping_mall", "shopping"],
    ["commercial.food_and_drink.bakery", "food"],
    ["commercial.gift_and_souvenir", "gift"],
    ["entertainment.museum", "ticket"],
    ["religion.place_of_worship.islam", "mosque"],
    ["religion.place_of_worship.buddhism", "temple"],
    ["religion.place_of_worship.shinto", "temple"],
    ["religion.place_of_worship.christianity", "pin"],
    ["religion.place_of_worship.judaism", "pin"],
    ["religion.place_of_worship", "pin"],
    ["tourism.sights.place_of_worship.mosque", "mosque"],
    ["tourism.sights.place_of_worship.cathedral", "pin"],
    ["tourism.sights.monastery", "pin"],
    ["tourism.sights.place_of_worship.shrine", "temple"],
    ["tourism.sights.tower", "tower"],
    ["leisure.park.garden", "park"],
    ["natural.mountain.volcano", "park"],
    ["beach.beach_resort", "beach"],
    ["accommodation.hotel", "pin"],
    ["tourism.attraction", "pin"],
    ["administrative", "pin"],
    ["amenity.toilet", "pin"],
    ["", "pin"],
    [undefined, "pin"],
  ])("%s is %s", (category, kind) => {
    expect(geoapifyPlaceKind(category)).toBe(kind)
  })
})

describe("aiPlaceKind", () => {
  it.each([
    ["kuliner", "Ichiran", undefined, "food"],
    ["kuliner", "Tsukiji Market", "shopping", "food"],
    ["kuliner", "Kopi Toko Djawa", "cafe", "cafe"],
    ["wisata alam", "Kawah Putih", undefined, "park"],
    ["wisata alam", "Pantai Pandawa", "pin", "beach"],
    ["wisata alam", "Ueno Zoo", "ticket", "ticket"],
    ["budaya", "Senso-ji", "temple", "temple"],
    ["budaya", "Masjid Nabawi", "mosque", "mosque"],
    ["budaya", "Tokyo National Museum", "ticket", "ticket"],
    ["budaya", "Kota Tua Jakarta", undefined, "pin"],
    ["budaya", "Kota Tua Jakarta", "food", "pin"],
    ["belanja", "Nakamise", "gift", "gift"],
    ["belanja", "Ameyoko", undefined, "shopping"],
    ["transportasi", "Stasiun Gambir", "shopping", "pin"],
    ["akomodasi", "Hotel Tentrem", undefined, "pin"],
    ["", "Somewhere", "temple", "pin"],
  ] as const)("%s, %s, found %s is %s", (category, name, found, kind) => {
    expect(aiPlaceKind(category, name, found)).toBe(kind)
  })
})

describe("placeKindFromName", () => {
  it.each([
    ["Masjidil Haram", "mosque"],
    ["Seoul Central Mosque", "mosque"],
    ["Sensō-ji", "temple"],
    ["Meiji Jingu", "temple"],
    ["Toko Oleh-Oleh Krisna", "gift"],
    ["Cafe de RURU", "cafe"],
    ["Toribushi Halal Ramen", "food"],
    ["Bali Safari & Marine Park", "ticket"],
    ["Beach City International Stadium", "ticket"],
    ["Nishiki Market", "shopping"],
    ["Tokyo Skytree", "tower"],
    ["pantai sanur", "beach"],
    ["Gwangalli Beach", "beach"],
    ["Ueno Park", "park"],
    ["Solaria - Pantai Marina Ancol", "pin"],
    ["LOTTE MART ZETTAPLEX Seoul Station", "pin"],
    ["Bandara Soekarno-Hatta (CGK)", "pin"],
    ["Mason Pine Hotel", "pin"],
    ["Jabal Uhud", "pin"],
    ["", "pin"],
    [undefined, "pin"],
  ])("%s is %s", (name, kind) => {
    expect(placeKindFromName(name)).toBe(kind)
  })
})
