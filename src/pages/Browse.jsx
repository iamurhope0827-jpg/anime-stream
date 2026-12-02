import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, CardSkeleton, Chip, ErrorState } from '../components/ui'
import { FORMATS, GENRES, SEARCH_QUERY, SEASONS, STATUSES, gql } from '../api'
import { CATALOG_IDS, HAS_CATALOG } from '../catalog'
import { EmptyCatalog } from './Home'

const SORTS = {
  POPULARITY_DESC: 'Most popular',
  TRENDING_DESC: 'Trending',
  SCORE_DESC: 'Highest rated',
  START_DATE_DESC: 'Newest',
  FAVOURITES_DESC: 'Most favourited',
}

const thisYear = new Date().getFullYear()
const YEARS = Array.from({ length: thisYear - 1979 }, (_, i) => thisYear + 1 - i)

function Select({ label, value, onChange, options, any = 'Any' }) {
  const id = 'f-' + label.toLowerCase()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {any && <option value="">{any}</option>}
        {Object.entries(options).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  )
}

export default function Browse() {
  const [params, setParams] = useSearchParams()
  const filters = {
    q: params.get('q') || '',
    genre: params.get('genre') || '',
    season: params.get('season') || '',
    year: params.get('year') || '',
    format: params.get('format') || '',
    status: params.get('status') || '',
    sort: params.get('sort') || '',
  }
  const key = params.toString()
  const [state, setState] = useState({ items: [], page: 1, hasNext: false, total: 0, loading: true, error: null })
  const [attempt, setAttempt] = useState(0)

  const set = (k, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const load = (page, signal) => {
    const sort = filters.sort || (filters.q ? 'SEARCH_MATCH' : 'POPULARITY_DESC')
    const vars = {
      ids: CATALOG_IDS,
      page,
      search: filters.q || undefined,
      genre: filters.genre || undefined,
      season: filters.season || undefined,
      year: filters.year ? Number(filters.year) : undefined,
      format: filters.format || undefined,
      status: filters.status || undefined,
      sort: [sort],
    }
    setState((s) => ({ ...s, loading: true, error: null }))
    return gql(SEARCH_QUERY, vars, { signal })
      .then((d) =>
        setState((s) => ({
          items: page === 1 ? d.Page.media : [...s.items, ...d.Page.media.filter((m) => !s.items.some((x) => x.id === m.id))],
          page,
          hasNext: d.Page.pageInfo.hasNextPage,
          total: d.Page.pageInfo.total,
          loading: false,
          error: null,
        })),
      )
      .catch((error) => {
        if (error.name !== 'AbortError') setState((s) => ({ ...s, loading: false, error }))
      })
  }

  useEffect(() => {
    if (!HAS_CATALOG) return
    const controller = new AbortController()
    setState((s) => ({ ...s, items: [] }))
    load(1, controller.signal)
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  if (!HAS_CATALOG) return <EmptyCatalog />

  const active = Object.entries(filters).filter(([k, v]) => v && k !== 'sort' && k !== 'q')
  const heading = filters.q ? `Results for “${filters.q}”` : filters.genre ? filters.genre : 'All subtitled anime'

  return (
    <div className="browse page">
      <header className="page-head">
        <h1>{heading}</h1>
        {!state.loading && !state.error && (
          <p className="muted">{state.total ? `${state.total.toLocaleString()} titles` : ''}</p>
        )}
      </header>

      <div className="filters">
        <div className="field field-search">
          <label htmlFor="f-q">Title</label>
          <input id="f-q" type="search" defaultValue={filters.q} key={filters.q} placeholder="Any title" onKeyDown={(e) => e.key === 'Enter' && set('q', e.target.value.trim())} onBlur={(e) => e.target.value.trim() !== filters.q && set('q', e.target.value.trim())} />
        </div>
        <Select label="Format" value={filters.format} onChange={(v) => set('format', v)} options={FORMATS} />
        <Select label="Status" value={filters.status} onChange={(v) => set('status', v)} options={STATUSES} />
        <Select label="Season" value={filters.season} onChange={(v) => set('season', v)} options={SEASONS} />
        <Select label="Year" value={filters.year} onChange={(v) => set('year', v)} options={Object.fromEntries(YEARS.map((y) => [y, y]))} />
        <Select label="Sort by" value={filters.sort} onChange={(v) => set('sort', v)} options={SORTS} any={filters.q ? 'Best match' : 'Most popular'} />
      </div>

      <div className="chips" role="group" aria-label="Genre">
        <Chip active={!filters.genre} onClick={() => set('genre', '')}>
          All genres
        </Chip>
        {GENRES.map((g) => (
          <Chip key={g} active={filters.genre === g} onClick={() => set('genre', filters.genre === g ? '' : g)}>
            {g}
          </Chip>
        ))}
      </div>

      {active.length > 0 && (
        <button className="text-link" onClick={() => setParams(filters.q ? { q: filters.q } : {}, { replace: true })}>
          Clear filters
        </button>
      )}

      {state.error && state.items.length === 0 ? (
        <ErrorState error={state.error} onRetry={() => setAttempt((a) => a + 1)} />
      ) : !state.loading && state.items.length === 0 ? (
        <div className="state">
          <h2>No subtitled anime matches these filters</h2>
          <p>Try a different spelling, or remove a filter. Only shows with Mongolian subtitles are listed.</p>
          <button className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}>
            Reset search
          </button>
        </div>
      ) : (
        <div className="grid" aria-busy={state.loading}>
          {state.items.map((m) => (
            <Card key={m.id} media={m} />
          ))}
          {state.loading && Array.from({ length: 12 }, (_, i) => <CardSkeleton key={'s' + i} />)}
        </div>
      )}

      {state.hasNext && !state.loading && (
        <div className="more">
          {state.error && <p className="error-text">{state.error.message}</p>}
          <button className="btn btn-ghost" onClick={() => load(state.page + 1)}>
            Load more
          </button>
        </div>
      )}
    </div>
  )
}
