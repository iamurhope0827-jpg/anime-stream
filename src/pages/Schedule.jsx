import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, countdown, formatTime } from '../components/ui'
import { FORMATS, SCHEDULE_QUERY } from '../api'
import { useQuery, useTitle } from '../store'
import { CATALOG_IDS, HAS_CATALOG } from '../catalog'
import { EmptyCatalog } from './Home'

function days() {
  const base = new Date()
  base.setHours(0, 0, 0, 0)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base)
    d.setDate(base.getDate() + i)
    return d
  })
}

export default function Schedule() {
  const week = useMemo(days, [])
  const [index, setIndex] = useState(0)
  const day = week[index]
  const vars = useMemo(() => {
    const start = Math.floor(day / 1000)
    return { ids: CATALOG_IDS, start: start - 1, end: start + 86400, page: 1 }
  }, [day])
  const { data, error, loading, retry } = useQuery(SCHEDULE_QUERY, vars, { skip: !HAS_CATALOG })
  const title = useTitle()
  const now = Date.now() / 1000
  const items = data?.Page.airingSchedules.filter((s) => !s.media.isAdult) ?? []

  if (!HAS_CATALOG) return <EmptyCatalog />

  const onKeyDown = (e) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!dir) return
    const next = (index + dir + 7) % 7
    setIndex(next)
    e.currentTarget.parentElement.children[next].focus()
  }

  return (
    <div className="schedule page">
      <header className="page-head">
        <h1>Airing schedule</h1>
        <p className="muted">New episodes of shows we subtitle. Times shown in your time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
      </header>

      <div className="days" role="tablist" aria-label="Day">
        {week.map((d, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={i === index}
            tabIndex={i === index ? 0 : -1}
            onClick={() => setIndex(i)}
            onKeyDown={onKeyDown}
          >
            <span>{i === 0 ? 'Today' : d.toLocaleDateString([], { weekday: 'short' })}</span>
            <strong>{d.getDate()}</strong>
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-busy={loading}>
        {error ? (
          <ErrorState error={error} onRetry={retry} />
        ) : loading ? (
          <ul className="slots">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="slot skeleton" style={{ height: 96 }} />
            ))}
          </ul>
        ) : items.length === 0 ? (
          <div className="state">
            <h2>None of our shows air on this day</h2>
            <p>Pick another day to see what’s coming.</p>
          </div>
        ) : (
          <ul className="slots">
            {items.map((s) => {
              const aired = s.airingAt < now
              return (
                <li key={s.id} className={'slot' + (aired ? ' is-aired' : '')}>
                  <time dateTime={new Date(s.airingAt * 1000).toISOString()}>{formatTime(s.airingAt)}</time>
                  <img src={s.media.coverImage.large} alt="" loading="lazy" style={{ background: s.media.coverImage.color || undefined }} />
                  <div className="slot-info">
                    <Link to={`/anime/${s.media.id}`}>{title(s.media.title)}</Link>
                    <span className="muted">
                      Episode {s.episode}
                      {s.media.episodes ? ` of ${s.media.episodes}` : ''}, {FORMATS[s.media.format] ?? s.media.format}
                    </span>
                  </div>
                  <span className={'slot-when' + (aired ? '' : ' is-upcoming')}>{aired ? 'Out now' : countdown(s.airingAt)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
