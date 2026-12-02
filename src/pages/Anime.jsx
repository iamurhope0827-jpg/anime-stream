import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { Card, ErrorState, ListButton, Meta, Poster, Row, countdown } from '../components/ui'
import { DETAIL_QUERY, FORMATS, SEASONS, STATUSES, cleanDescription, episodeCount } from '../api'
import { useHistory, useQuery, useTitle } from '../store'
import { inCatalog, subbedCount } from '../catalog'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fmtDate = (d) => (d?.year ? [d.day, d.month && MONTHS[d.month - 1], d.year].filter(Boolean).join(' ') : null)
const pretty = (s) => s?.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

function Description({ text }) {
  const [open, setOpen] = useState(false)
  const clean = cleanDescription(text)
  if (!clean) return <p className="muted">No synopsis yet.</p>
  const long = clean.length > 420
  return (
    <div className="synopsis">
      <p className={long && !open ? 'is-clamped' : ''}>{clean}</p>
      {long && (
        <button className="text-link" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  )
}

export function NotSubtitled() {
  return (
    <div className="state page">
      <h1>Not subtitled yet</h1>
      <p>This anime doesn’t have Mongolian subtitles on Koma yet.</p>
      <Link to="/browse" className="btn btn-primary">
        Browse subtitled anime
      </Link>
    </div>
  )
}

export default function Anime() {
  const { id } = useParams()
  const listed = inCatalog(Number(id))
  const { data, error, loading, retry } = useQuery(DETAIL_QUERY, { id: Number(id) }, { skip: !listed })
  const title = useTitle()
  const { history } = useHistory()

  if (!listed) return <NotSubtitled />
  if (error) return <ErrorState error={error} onRetry={retry} title="This anime didn’t load" />
  if (loading || !data) {
    return (
      <div className="detail" aria-busy="true">
        <div className="detail-banner skeleton" />
        <div className="detail-body">
          <div className="poster skeleton detail-poster" />
          <div>
            <div className="skeleton skeleton-line" style={{ height: 40, width: '60%' }} />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line short" />
          </div>
        </div>
      </div>
    )
  }

  const m = data.Media
  const count = episodeCount(m)
  const resume = history[m.id]
  const streaming = m.externalLinks?.filter((l) => l.type === 'STREAMING') ?? []
  const characters = m.characters.edges
  const subbed = subbedCount(m.id)
  const relations = m.relations.edges.filter((e) => e.node.type === 'ANIME' && inCatalog(e.node.id))
  const recs = m.recommendations.nodes.map((n) => n.mediaRecommendation).filter((r) => r && inCatalog(r.id))
  const tags = m.tags.filter((t) => !t.isMediaSpoiler).slice(0, 10)

  const facts = [
    ['Format', FORMATS[m.format]],
    ['Episodes', m.episodes || (count ? `${count} so far` : null)],
    ['Length', m.duration && `${m.duration} min`],
    ['Status', STATUSES[m.status]],
    ['Season', m.season && `${SEASONS[m.season]} ${m.seasonYear}`],
    ['Aired', [fmtDate(m.startDate), fmtDate(m.endDate)].filter(Boolean).join(' to ')],
    ['Studio', m.studios.nodes.map((s) => s.name).join(', ')],
    ['Source', pretty(m.source)],
    ['Native title', m.title.native],
  ].filter(([, v]) => v)

  return (
    <div className="detail">
      <div className="detail-banner" style={{ '--tone': m.coverImage.color || 'var(--ink-3)' }}>
        {m.bannerImage && <img src={m.bannerImage} alt="" />}
      </div>

      <div className="detail-body">
        <div className="detail-side">
          <Poster media={m} eager alt={`${title(m.title)} poster`} />
          {streaming.length > 0 && (
            <div className="where">
              <h2>Official streams</h2>
              <ul>
                {streaming.map((l) => (
                  <li key={l.url}>
                    <a href={l.url} target="_blank" rel="noreferrer noopener" style={{ '--brand': l.color || 'var(--paper-dim)' }}>
                      <span className="where-dot" aria-hidden="true" />
                      {l.site}
                      <Icon name="external" size={14} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="detail-main">
          <h1 className="detail-title">{title(m.title)}</h1>
          {m.title.english && m.title.romaji && m.title.english !== m.title.romaji && (
            <p className="detail-alt">{title(m.title) === m.title.english ? m.title.romaji : m.title.english}</p>
          )}
          <Meta media={m} />
          <p className="detail-subs">
            {subbed > 0
              ? `Mongolian subtitles: ${subbed === 1 ? 'episode 1' : `episodes 1 to ${subbed}`}${count > subbed ? ` of ${count}` : ''}`
              : 'Mongolian subtitles coming soon'}
          </p>
          {m.nextAiringEpisode && (
            <p className="detail-next">
              Episode {m.nextAiringEpisode.episode} airs {countdown(m.nextAiringEpisode.airingAt)}
            </p>
          )}

          <div className="panel-actions">
            {count > 0 || m.trailer ? (
              <Link to={`/watch/${m.id}${resume ? `?ep=${resume.episode}` : ''}`} className="btn btn-primary">
                <Icon name="play" />
                {resume ? `Resume episode ${resume.episode}` : count > 0 ? 'Watch episode 1' : 'Watch trailer'}
              </Link>
            ) : (
              <span className="btn btn-disabled">Not released yet</span>
            )}
            <ListButton media={m} />
          </div>

          <ul className="genres" aria-label="Genres">
            {m.genres.map((g) => (
              <li key={g}>
                <Link to={`/browse?genre=${encodeURIComponent(g)}`} className="chip">
                  {g}
                </Link>
              </li>
            ))}
          </ul>

          <Description text={m.description} />

          <dl className="facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          {tags.length > 0 && (
            <p className="tags">
              <span className="muted">Tags: </span>
              {tags.map((t) => t.name).join(', ')}
            </p>
          )}
        </div>
      </div>

      {characters.length > 0 && (
        <section className="cast" aria-labelledby="cast-heading">
          <h2 id="cast-heading">Characters and voice cast</h2>
          <ul className="cast-grid">
            {characters.map((c) => {
              const va = c.voiceActors[0]
              return (
                <li key={c.node.id} className="cast-item">
                  <img src={c.node.image.medium} alt="" loading="lazy" />
                  <span className="cast-names">
                    <strong>{c.node.name.full}</strong>
                    <small>{pretty(c.role)}</small>
                  </span>
                  {va && (
                    <span className="cast-names cast-va">
                      <strong>{va.name.full}</strong>
                      <small>Japanese</small>
                    </span>
                  )}
                  {va && <img src={va.image.medium} alt="" loading="lazy" />}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {relations.length > 0 && (
        <Row title="Related">
          {relations.map((e) => (
            <Card key={e.node.id} media={e.node} badge={<span className="card-badge">{pretty(e.relationType)}</span>} />
          ))}
        </Row>
      )}

      {recs.length > 0 && (
        <Row title="If you like this">
          {recs.map((r) => (
            <Card key={r.id} media={r} />
          ))}
        </Row>
      )}
    </div>
  )
}
