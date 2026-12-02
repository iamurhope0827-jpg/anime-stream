const ENDPOINT = 'https://graphql.anilist.co'
const CACHE_TTL = 10 * 60 * 1000

export const CARD = `
  id
  title { romaji english native }
  coverImage { large extraLarge color }
  bannerImage
  format
  status
  episodes
  averageScore
  seasonYear
  genres
  nextAiringEpisode { episode airingAt }
`

export class ApiError extends Error {
  constructor(message, { status, retryAfter } = {}) {
    super(message)
    this.status = status
    this.retryAfter = retryAfter
  }
}

function readCache(key) {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const { at, data } = JSON.parse(raw)
    return Date.now() - at < CACHE_TTL ? data : null
  } catch {
    return null
  }
}

function writeCache(key, data) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data }))
  } catch {
    // Storage full or blocked; the request still succeeded.
  }
}

const inflight = new Map()

function abortable(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

// Requests are shared between callers, so one caller aborting only stops it
// waiting; the fetch itself keeps going for anyone else (and fills the cache).
export function gql(query, variables = {}, { signal } = {}) {
  const key = 'koma:' + query.replace(/\s+/g, ' ') + JSON.stringify(variables)
  const cached = readCache(key)
  if (cached) return Promise.resolve(cached)
  if (!inflight.has(key)) {
    const request = send(query, variables, key)
    inflight.set(key, request)
    request.finally(() => inflight.delete(key)).catch(() => {})
  }
  return abortable(inflight.get(key), signal)
}

async function send(query, variables, key) {
  let res
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
    })
  } catch {
    throw new ApiError('Koma couldn’t reach the anime database. Check your connection and try again.')
  }
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get('Retry-After')) || 60
    throw new ApiError(`Too many requests. Wait ${retryAfter} seconds, then try again.`, { status: 429, retryAfter })
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.errors) {
    const msg = json.errors?.[0]?.message
    throw new ApiError(msg ? `The anime database returned an error: ${msg}` : 'The anime database returned an error. Try again.', { status: res.status })
  }
  writeCache(key, json.data)
  return json.data
}

export function currentSeason(date = new Date()) {
  const m = date.getMonth()
  const season = m < 3 ? 'WINTER' : m < 6 ? 'SPRING' : m < 9 ? 'SUMMER' : 'FALL'
  return { season, year: date.getFullYear() }
}

export const HOME_QUERY = `
query ($ids: [Int], $season: MediaSeason, $year: Int, $start: Int, $end: Int) {
  trending: Page(perPage: 18) {
    media(id_in: $ids, sort: TRENDING_DESC, type: ANIME, isAdult: false) { ${CARD} description(asHtml: false) }
  }
  season: Page(perPage: 18) {
    media(id_in: $ids, season: $season, seasonYear: $year, sort: POPULARITY_DESC, type: ANIME, isAdult: false) { ${CARD} }
  }
  top: Page(perPage: 10) {
    media(id_in: $ids, sort: SCORE_DESC, type: ANIME, isAdult: false) { ${CARD} }
  }
  movies: Page(perPage: 18) {
    media(id_in: $ids, sort: POPULARITY_DESC, type: ANIME, format: MOVIE, isAdult: false) { ${CARD} }
  }
  today: Page(perPage: 50) {
    airingSchedules(mediaId_in: $ids, airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
      id airingAt episode
      media { id isAdult format title { romaji english } coverImage { medium color } }
    }
  }
}`

export const DETAIL_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    ${CARD}
    description(asHtml: false)
    season
    duration
    source
    popularity
    favourites
    startDate { year month day }
    endDate { year month day }
    studios(isMain: true) { nodes { id name } }
    trailer { id site thumbnail }
    tags { name rank isMediaSpoiler }
    streamingEpisodes { title thumbnail url site }
    externalLinks { site url type color }
    characters(perPage: 12, sort: [ROLE, RELEVANCE]) {
      edges {
        role
        node { id name { full } image { medium } }
        voiceActors(language: JAPANESE) { id name { full } image { medium } }
      }
    }
    relations {
      edges { relationType node { id type format status title { romaji english } coverImage { large color } } }
    }
    recommendations(perPage: 12, sort: RATING_DESC) {
      nodes { mediaRecommendation { ${CARD} } }
    }
  }
}`

export const SEARCH_QUERY = `
query ($ids: [Int], $page: Int, $search: String, $genre: String, $season: MediaSeason, $year: Int, $format: MediaFormat, $status: MediaStatus, $sort: [MediaSort]) {
  Page(page: $page, perPage: 24) {
    pageInfo { hasNextPage total }
    media(id_in: $ids, type: ANIME, isAdult: false, search: $search, genre: $genre, season: $season, seasonYear: $year, format: $format, status: $status, sort: $sort) { ${CARD} }
  }
}`

export const SUGGEST_QUERY = `
query ($ids: [Int], $search: String) {
  Page(perPage: 6) {
    media(id_in: $ids, type: ANIME, isAdult: false, search: $search, sort: SEARCH_MATCH) {
      id format seasonYear episodes title { romaji english } coverImage { medium color }
    }
  }
}`

export const SCHEDULE_QUERY = `
query ($ids: [Int], $start: Int, $end: Int, $page: Int) {
  Page(page: $page, perPage: 50) {
    pageInfo { hasNextPage }
    airingSchedules(mediaId_in: $ids, airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
      id airingAt episode
      media { id isAdult format episodes averageScore genres title { romaji english } coverImage { large color } }
    }
  }
}`

export const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]

export const FORMATS = { TV: 'TV', TV_SHORT: 'TV short', MOVIE: 'Movie', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music' }
export const STATUSES = { RELEASING: 'Airing', FINISHED: 'Finished', NOT_YET_RELEASED: 'Upcoming', CANCELLED: 'Cancelled', HIATUS: 'On hiatus' }
export const SEASONS = { WINTER: 'Winter', SPRING: 'Spring', SUMMER: 'Summer', FALL: 'Fall' }

export function cleanDescription(text = '') {
  return (text || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&mdash;/g, '—')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\(Source:[^)]*\)\s*$/i, '')
    .trim()
}

export function score(media) {
  return media?.averageScore ? (media.averageScore / 10).toFixed(1) : null
}

export function episodeCount(media) {
  if (!media) return 0
  if (media.episodes) return media.episodes
  if (media.nextAiringEpisode) return Math.max(0, media.nextAiringEpisode.episode - 1)
  return media.streamingEpisodes?.length || 0
}
