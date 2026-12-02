import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { FORMATS, score } from '../api'
import { LIST_STATUSES, useList, useTitle } from '../store'
import { subbedCount } from '../catalog'

export function Meta({ media, showYear = true }) {
  const s = score(media)
  return (
    <span className="meta">
      {media.format && <span>{FORMATS[media.format] ?? media.format}</span>}
      {media.episodes ? <span>{media.episodes} ep</span> : null}
      {showYear && media.seasonYear && <span>{media.seasonYear}</span>}
      {s && (
        <span className="meta-score">
          <Icon name="star" size={12} />
          {s}
        </span>
      )}
    </span>
  )
}

export function Poster({ media, alt = '', sizes, eager = false }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="poster" style={{ '--tone': media.coverImage?.color || 'var(--ink-3)' }}>
      {media.coverImage?.large && (
        <img
          src={media.coverImage.large}
          alt={alt}
          sizes={sizes}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className={loaded ? 'is-loaded' : ''}
          onLoad={() => setLoaded(true)}
        />
      )}
    </div>
  )
}

export function Card({ media, badge }) {
  const title = useTitle()
  const airing = media.nextAiringEpisode
  return (
    <article className="card">
      <Link to={`/anime/${media.id}`} className="card-link">
        <div className="card-art">
          <Poster media={media} />
          {badge}
          {subbedCount(media.id) > 0 && (
            <span className="card-subs" aria-label={`Mongolian subtitles for ${subbedCount(media.id)} episodes`}>
              MN {subbedCount(media.id)}
            </span>
          )}
          {airing && <span className="card-airing">Ep {airing.episode} soon</span>}
        </div>
        <h3 className="card-title">{title(media.title)}</h3>
      </Link>
      <Meta media={media} />
    </article>
  )
}

export function CardSkeleton() {
  return (
    <div className="card" aria-hidden="true">
      <div className="poster skeleton" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line short" />
    </div>
  )
}

export function Row({ title, to, children, loading, count = 8 }) {
  const track = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  const update = () => {
    const el = track.current
    if (!el) return
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
  }
  useEffect(() => {
    update()
  }, [children])

  const page = (dir) => {
    const el = track.current
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  return (
    <section className="row" aria-label={title}>
      <header className="row-head">
        <h2>{title}</h2>
        <div className="row-tools">
          {to && (
            <Link to={to} className="text-link">
              See all
            </Link>
          )}
          <button className="icon-btn" onClick={() => page(-1)} disabled={edges.start} aria-label={`Scroll ${title} back`}>
            <Icon name="chevronLeft" />
          </button>
          <button className="icon-btn" onClick={() => page(1)} disabled={edges.end} aria-label={`Scroll ${title} forward`}>
            <Icon name="chevronRight" />
          </button>
        </div>
      </header>
      <div className="row-track" ref={track} onScroll={update}>
        {loading ? Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />) : children}
      </div>
    </section>
  )
}

export function ErrorState({ error, onRetry, title = 'This page didn’t load' }) {
  const [wait, setWait] = useState(error?.retryAfter || 0)
  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])
  return (
    <div className="state" role="alert">
      <Icon name="alert" size={28} />
      <h2>{title}</h2>
      <p>{error?.message}</p>
      {onRetry && (
        <button className="btn btn-ghost" onClick={onRetry} disabled={wait > 0}>
          {wait > 0 ? `Try again in ${wait}s` : 'Try again'}
        </button>
      )}
    </div>
  )
}

export function ListButton({ media, compact = false }) {
  const { list, save, remove } = useList()
  const entry = list[media.id]
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!entry) {
    return (
      <button className={compact ? 'btn btn-ghost btn-icon' : 'btn btn-ghost'} onClick={() => save(media)} aria-label={compact ? 'Add to My List' : undefined}>
        <Icon name="plus" />
        {!compact && 'Add to My List'}
      </button>
    )
  }

  return (
    <div className="menu-wrap" ref={ref}>
      <button className="btn btn-ghost is-saved" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="check" />
        {LIST_STATUSES[entry.status]}
      </button>
      {open && (
        <div className="menu" role="menu">
          {Object.entries(LIST_STATUSES).map(([key, label]) => (
            <button
              key={key}
              role="menuitemradio"
              aria-checked={entry.status === key}
              onClick={() => {
                save(media, key)
                setOpen(false)
              }}
            >
              {label}
              {entry.status === key && <Icon name="check" size={16} />}
            </button>
          ))}
          <button
            role="menuitem"
            className="menu-danger"
            onClick={() => {
              remove(media.id)
              setOpen(false)
            }}
          >
            Remove from My List
          </button>
        </div>
      )}
    </div>
  )
}

export function Chip({ active, onClick, children }) {
  return (
    <button className={'chip' + (active ? ' is-active' : '')} aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  )
}

export function formatTime(unix) {
  return new Date(unix * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function countdown(unix) {
  const s = unix - Math.floor(Date.now() / 1000)
  if (s <= 0) return 'Out now'
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  return d ? `in ${d}d ${h}h` : h ? `in ${h}h ${m}m` : `in ${m}m`
}
