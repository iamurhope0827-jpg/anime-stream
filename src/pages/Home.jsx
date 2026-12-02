import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import { Card, ErrorState, ListButton, Meta, Poster, Row, countdown, formatTime } from '../components/ui'
import { HOME_QUERY, SEASONS, cleanDescription, currentSeason } from '../api'
import { useHistory, useQuery, useTitle } from '../store'
import { CATALOG_IDS, HAS_CATALOG } from '../catalog'

function dayRange() {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start: Math.floor(start / 1000) - 1, end: Math.floor(end / 1000) }
}

function PanelHero({ items }) {
  const [index, setIndex] = useState(0)
  const title = useTitle()
  const main = items[index]
  const others = items.map((m, i) => ({ m, i })).filter(({ i }) => i !== index).slice(0, 3)

  return (
    <section className={'panels' + (others.length ? '' : ' panels-single')} aria-label="Featured this week">
      <article className="panel panel-main" key={main.id}>
        <img className="panel-bg" src={main.bannerImage || main.coverImage.extraLarge} alt="" />
        <div className="panel-copy">
          <p className="panel-rank">{items.length > 1 ? `Trending #${index + 1}` : 'Now with Mongolian subtitles'}</p>
          <h1 className="panel-title">{title(main.title)}</h1>
          <Meta media={main} />
          <p className="panel-desc">{cleanDescription(main.description)}</p>
          <div className="panel-actions">
            <Link to={`/watch/${main.id}`} className="btn btn-primary">
              <Icon name="play" />
              Watch now
            </Link>
            <Link to={`/anime/${main.id}`} className="btn btn-ghost">
              Details
            </Link>
            <ListButton media={main} compact />
          </div>
        </div>
      </article>
      {others.length > 0 && <div className="panel-stack">
        {others.map(({ m, i }) => (
          <button key={m.id} className="panel panel-side" onClick={() => setIndex(i)} aria-label={`Feature ${title(m.title)}`}>
            <img className="panel-bg" src={m.bannerImage || m.coverImage.extraLarge} alt="" loading="lazy" />
            <span className="panel-side-title">{title(m.title)}</span>
          </button>
        ))}
      </div>}
    </section>
  )
}

function HeroSkeleton() {
  return (
    <section className="panels" aria-hidden="true">
      <div className="panel panel-main skeleton" />
      <div className="panel-stack">
        <div className="panel panel-side skeleton" />
        <div className="panel panel-side skeleton" />
        <div className="panel panel-side skeleton" />
      </div>
    </section>
  )
}

function ContinueWatching() {
  const { history, clear } = useHistory()
  const title = useTitle()
  const items = Object.values(history)
    .filter((h) => CATALOG_IDS.includes(h.id))
    .sort((a, b) => b.at - a.at)
    .slice(0, 12)
  if (!items.length) return null
  return (
    <Row title="Continue watching">
      {items.map((h) => (
        <article className="card card-continue" key={h.id}>
          <Link to={`/watch/${h.id}?ep=${h.episode}`} className="card-link">
            <div className="card-art">
              <Poster media={h} />
              <span className="card-ep">Episode {h.episode}</span>
              {h.episodes ? <span className="card-progress" style={{ '--p': Math.min(1, h.episode / h.episodes) }} /> : null}
            </div>
            <h3 className="card-title">{title(h.title)}</h3>
          </Link>
          <button className="text-link small" onClick={() => clear(h.id)}>
            Remove
          </button>
        </article>
      ))}
    </Row>
  )
}

function TopTen({ items }) {
  const title = useTitle()
  return (
    <section className="top" aria-labelledby="top-heading">
      <h2 id="top-heading">Highest rated on Koma</h2>
      <ol className="top-list">
        {items.map((m, i) => (
          <li key={m.id}>
            <Link to={`/anime/${m.id}`}>
              <span className="top-rank" aria-hidden="true">
                {i + 1}
              </span>
              <img src={m.coverImage.large} alt="" loading="lazy" style={{ background: m.coverImage.color || undefined }} />
              <span className="top-info">
                <strong>{title(m.title)}</strong>
                <Meta media={m} />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

function AiringToday({ items }) {
  const title = useTitle()
  const now = Date.now() / 1000
  const list = items.filter((s) => !s.media.isAdult)
  return (
    <section className="today" aria-labelledby="today-heading">
      <header className="row-head">
        <h2 id="today-heading">Airing today</h2>
        <Link to="/schedule" className="text-link">
          Full schedule
        </Link>
      </header>
      {list.length === 0 ? (
        <p className="muted">Nothing is scheduled to air today.</p>
      ) : (
        <ul className="today-list">
          {list.map((s) => (
            <li key={s.id} className={s.airingAt < now ? 'is-aired' : ''}>
              <time dateTime={new Date(s.airingAt * 1000).toISOString()}>{formatTime(s.airingAt)}</time>
              <Link to={`/anime/${s.media.id}`}>{title(s.media.title)}</Link>
              <span className="today-ep">{s.airingAt < now ? `Ep ${s.episode} out` : `Ep ${s.episode} ${countdown(s.airingAt)}`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function EmptyCatalog() {
  return (
    <div className="state page">
      <h1>No subtitled anime yet</h1>
      <p>Shows appear here as soon as their Mongolian subtitles are added to the catalog.</p>
    </div>
  )
}

export default function Home() {
  const vars = useMemo(() => ({ ids: CATALOG_IDS, ...currentSeason(), ...dayRange() }), [])
  const { data, error, loading, retry } = useQuery(HOME_QUERY, vars, { skip: !HAS_CATALOG })
  const seasonLabel = `${SEASONS[vars.season]} ${vars.year}`

  if (!HAS_CATALOG) return <EmptyCatalog />
  if (error) return <ErrorState error={error} onRetry={retry} />

  // Shows with a banner make the best panels; fill up with the rest if there are too few.
  const trending = data?.trending.media ?? []
  const featured = [...trending.filter((m) => m.bannerImage), ...trending.filter((m) => !m.bannerImage)].slice(0, 4)
  const rows = data && {
    season: data.season.media,
    top: data.top.media,
    movies: data.movies.media,
    today: data.today.airingSchedules,
  }

  return (
    <div className="home">
      {loading || !data ? <HeroSkeleton /> : featured.length > 0 && <PanelHero items={featured} />}
      <ContinueWatching />
      <Row title="Trending on Koma" to="/browse?sort=TRENDING_DESC" loading={loading}>
        {trending.map((m) => <Card key={m.id} media={m} />)}
      </Row>
      {(loading || rows?.season.length > 0) && (
        <Row title={`New this season: ${seasonLabel}`} to={`/browse?season=${vars.season}&year=${vars.year}`} loading={loading}>
          {rows?.season.map((m) => <Card key={m.id} media={m} />)}
        </Row>
      )}
      {rows && (rows.top.length >= 3 || rows.today.length > 0) && (
        <div className={'split' + (rows.top.length >= 3 && rows.today.length > 0 ? '' : ' split-single')}>
          {rows.top.length >= 3 && <TopTen items={rows.top} />}
          {rows.today.length > 0 && <AiringToday items={rows.today} />}
        </div>
      )}
      {rows?.movies.length > 0 && (
        <Row title="Movies" to="/browse?format=MOVIE">
          {rows.movies.map((m) => <Card key={m.id} media={m} />)}
        </Row>
      )}
    </div>
  )
}
