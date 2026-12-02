// The anime our team has subtitled. Edit catalog.json to add a show:
//   { "id": <AniList id from anilist.co/anime/<id>>, "subbed": <episodes 1..N have Mongolian subs> }
// Every list on the site is limited to these ids.
import entries from './catalog.json'

export const CATALOG = new Map(entries.map((e) => [e.id, e]))
export const CATALOG_IDS = [...CATALOG.keys()]
export const HAS_CATALOG = CATALOG_IDS.length > 0

export const inCatalog = (id) => CATALOG.has(id)
export const subbedCount = (id) => CATALOG.get(id)?.subbed ?? 0
