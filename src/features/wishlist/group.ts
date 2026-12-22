import type { MapPlace } from '../map/places'
import type { Country } from '../settings/api'

/** 나라 → 도시로 묶습니다. 도시가 없으면 "도시 미정" */
export function groupWishes(places: MapPlace[]) {
  const wishes = places.filter((p) => p.wish)
  return (['KR', 'JP'] as Country[]).flatMap((country) => {
    const inCountry = wishes.filter((p) => p.cafe.country === country)
    if (inCountry.length === 0) return []
    const cities = new Map<string, MapPlace[]>()
    for (const p of inCountry) {
      const city = p.cafe.city || '도시 미정'
      cities.set(city, [...(cities.get(city) ?? []), p])
    }
    return [
      {
        country,
        cities: [...cities]
          .sort(([a], [b]) => a.localeCompare(b, 'ko'))
          .map(([city, list]) => ({
            city,
            places: list.sort((a, b) => a.cafe.name.localeCompare(b.cafe.name, 'ko')),
          })),
      },
    ]
  })
}
