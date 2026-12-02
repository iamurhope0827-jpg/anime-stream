import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { ErrorState, ListButton, Meta } from '../components/ui'
import { DETAIL_QUERY, episodeCount } from '../api'
import { useHistory, useQuery, useTitle } from '../store'
import { inCatalog, subbedCount } from '../catalog'
import { NotSubtitled } from './Anime'

const RANGE = 100

function parseEpisodes(list = []) {
  const map = new Map()
  for (const ep of list) {
    const n = Number(ep.title.match(/Episode\s+(\d+)/i)?.[1])
    if (n && !map.has(n)) map.set(n, { ...ep, name: ep.title.replace(/^Episode\s+\d+\s*[-:]\s*/i, '') })
  }
  return map
}

function Trailer({ trailer, label }) {
  if (trailer?.site !== 'youtube') {
    return (
      <div className="stage-empty">
        <Icon name="film" size={32} />
        <p>No trailer is available for this title.</p>
      </div>
    )
  }
  return (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${trailer.id}?rel=0&modestbranding=1`}
      title={`${label} trailer`}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  )
}

function EpisodeStage({ ep, number, media, fallbackLinks, label }) {
  if (ep) {
    return (
      <a className="stage-episode" href={ep.url} target="_blank" rel="noreferrer noopener">
        <img src={ep.thumbnail} alt="" />
        <span className="stage-play" aria-hidden="true">
          <Icon name="play" size={34} />
        </span>
        <span className="stage-caption">
          <strong>
            Episode {number}
            {ep.name && `: ${ep.name}`}
          </strong>
          <span>
            Play on {ep.site} <Icon name="external" size={14} />
          </span>
        </span>
      </a>
    )
  }
  return (
    <div className="stage-empty" style={{ '--tone': media.coverImage.color || 'var(--ink-3)' }}>
      {media.bannerImage && <img src={media.bannerImage} alt="" className="stage-backdrop" />}
      <div className="stage-empty-copy">
        <h2>Episode {number} of {label}</h2>
        {fallbackLinks.length ? (
          <>
            <p>Watch this episode on an official service:</p>
            <div className="stage-links">
              {fallbackLinks.map((l) => (
                <a key={l.url} href={l.url} className="btn btn-ghost" target="_blank" rel="noreferrer noopener">
                  {l.site}
                  <Icon name="external" size={16} />
                </a>
              ))}
            </div>
          </>
        ) : (
          <p>No official stream is listed for this episode yet.</p>
        )}
      </div>
    </div>
  )
}

export default function Watch() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const listed = inCatalog(Number(id))
  const subbed = subbedCount(Number(id))
  const { data, error, loading, retry } = useQuery(DETAIL_QUERY, { id: Number(id) }, { skip: !listed })
  const title = useTitle()
  const { record } = useHistory()
  const m = data?.Media

  const count = episodeCount(m)
  const episodes = useMemo(() => parseEpisodes(m?.streamingEpisodes), [m])
  const current = Math.min(Math.max(1, Number(params.get('ep')) || 1), Math.max(1, count))
  const [tab, setTab] = useState(null)
  const view = tab ?? (count === 0 || (!episodes.get(current) && m?.trailer && !m.externalLinks?.some((l) => l.type === 'STREAMING')) ? 'trailer' : 'episode')
  const [range, setRange] = useState(0)

  useEffect(() => {
    setRange(Math.floor((current - 1) / RANGE))
  }, [current])
  useEffect(() => {
    if (m && count > 0) record(m, current)
  }, [m, count, current, record])

  if (!listed) return <NotSubtitled />
  if (error) return <ErrorState error={error} onRetry={retry} title="The player didn’t load" />
  if (loading || !m) {
    return (
      <div className="watch page" aria-busy="true">
        <div className="stage skeleton" />
      </div>
    )
  }

  const label = title(m.title)
  const go = (n) => {
    setTab('episode')
    setParams({ ep: String(n) }, { replace: false })
  }
  const streamLinks = m.externalLinks?.filter((l) => l.type === 'STREAMING') ?? []
  const epClass = (n) => [n === current && 'is-current', n > subbed && 'is-unsubbed'].filter(Boolean).join(' ')
  const ranges = Math.ceil(count / RANGE)
  const from = range * RANGE + 1
  const to = Math.min(count, from + RANGE - 1)

  return (
    <div className="watch page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to={`/anime/${m.id}`}>
          <Icon name="chevronLeft" size={16} />
          {label}
        </Link>
      </nav>

      <div className="watch-layout">
        <div className="watch-main">
          <div className="stage-tabs" role="tablist" aria-label="Player">
            {count > 0 && (
              <button role="tab" aria-selected={view === 'episode'} onClick={() => setTab('episode')}>
                Episode {current}
              </button>
            )}
            <button role="tab" aria-selected={view === 'trailer'} onClick={() => setTab('trailer')}>
              Trailer
            </button>
          </div>
          <div className="stage" role="tabpanel">
            {view === 'trailer' ? (
              <Trailer trailer={m.trailer} label={label} />
            ) : (
              <EpisodeStage ep={episodes.get(current)} number={current} media={m} fallbackLinks={streamLinks} label={label} />
            )}
          </div>

          {count > 0 && (
            <div className="stage-nav">
              <button className="btn btn-ghost" disabled={current <= 1} onClick={() => go(current - 1)}>
                <Icon name="chevronLeft" />
                Previous
              </button>
              <span className="muted">
                Episode {current} of {m.episodes || `${count} aired`}
              </span>
              <button className="btn btn-ghost" disabled={current >= count} onClick={() => go(current + 1)}>
                Next
                <Icon name="chevronRight" />
              </button>
            </div>
          )}

          <div className="watch-info">
            <div>
              <h1>{label}</h1>
              <Meta media={m} />
            </div>
            <ListButton media={m} />
          </div>
        </div>

        <aside className="episodes" aria-labelledby="ep-heading">
          <header className="episodes-head">
            <h2 id="ep-heading">Episodes</h2>
            {ranges > 1 && (
              <select aria-label="Episode range" value={range} onChange={(e) => setRange(Number(e.target.value))}>
                {Array.from({ length: ranges }, (_, i) => (
                  <option key={i} value={i}>
                    {i * RANGE + 1} to {Math.min(count, (i + 1) * RANGE)}
                  </option>
                ))}
              </select>
            )}
          </header>
          {count === 0 ? (
            <p className="muted">Episodes appear here once the first one airs.</p>
          ) : episodes.size > 0 && count <= 60 ? (
            <ol className="ep-list">
              {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => {
                const ep = episodes.get(n)
                return (
                  <li key={n}>
                    <button className={epClass(n)} aria-current={n === current ? 'true' : undefined} onClick={() => go(n)}>
                      <span className="ep-num">{n}</span>
                      {ep?.thumbnail ? <img src={ep.thumbnail} alt="" loading="lazy" /> : <span className="ep-thumb-empty" />}
                      <span className="ep-text">
                        <span className="ep-name">{ep?.name || `Episode ${n}`}</span>
                        <small>{n <= subbed ? 'Mongolian subs' : 'Not subtitled yet'}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          ) : (
            <ol className="ep-grid">
              {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => (
                <li key={n}>
                  <button
                    className={epClass(n)}
                    aria-current={n === current ? 'true' : undefined}
                    aria-label={`Episode ${n}${n <= subbed ? ', Mongolian subtitles' : ', not subtitled yet'}`}
                    onClick={() => go(n)}
                  >
                    {n}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  )
}
