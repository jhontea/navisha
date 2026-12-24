import { describe, expect, it } from "vitest"

import { STICKER_NAMES } from "@/components/Sticker"
import { aiPlaceKind, geoapifyPlaceKind, googlePlaceKind, PLACE_KINDS } from "./placeKind"

it("has a sticker for every kind", () => {
  expect(STICKER_NAMES).toEqual(expect.arrayContaining([...PLACE_KINDS]))
})

describe("googlePlaceKind", () => {
  it.each([
    [["tourist_attraction", "place_of_worship", "point_of_interest", "establishment"], "temple"],
    [["mosque", "place_of_worship"], "temple"],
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
})

describe("geoapifyPlaceKind", () => {
  it.each([
    ["catering.restaurant.japanese", "food"],
    ["catering.cafe.coffee_shop", "cafe"],
    ["commercial.shopping_mall", "shopping"],
    ["commercial.food_and_drink.bakery", "food"],
    ["commercial.gift_and_souvenir", "gift"],
    ["entertainment.museum", "ticket"],
    ["religion.place_of_worship.islam", "temple"],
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
