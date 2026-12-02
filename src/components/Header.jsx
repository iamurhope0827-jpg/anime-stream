import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon'
import { FORMATS, SUGGEST_QUERY, gql } from '../api'
import { usePrefs, useTitle } from '../store'
import { CATALOG_IDS, HAS_CATALOG } from '../catalog'

const NAV = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/browse', label: 'Browse', icon: 'grid' },
  { to: '/schedule', label: 'Schedule', icon: 'calendar' },
  { to: '/my-list', label: 'My List', icon: 'bookmark' },
]

function Search() {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef(null)
  const navigate = useNavigate()
  const title = useTitle()
  const listId = useId()

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2 || !HAS_CATALOG) {
      setResults([])
      return
    }
    const controller = new AbortController()
    const t = setTimeout(() => {
      gql(SUGGEST_QUERY, { ids: CATALOG_IDS, search: term }, { signal: controller.signal })
        .then((d) => {
          setResults(d.Page.media)
          setActive(-1)
        })
        .catch(() => {})
    }, 280)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [q])

  const go = (path) => {
    setOpen(false)
    input.current?.blur()
    navigate(path)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, -1))
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (active >= 0 && results[active]) return go(`/anime/${results[active].id}`)
    if (q.trim()) go(`/browse?q=${encodeURIComponent(q.trim())}`)
  }

  const showList = open && results.length > 0

  return (
    <form className="search" role="search" onSubmit={onSubmit}>
      <Icon name="search" size={18} className="search-icon" />
      <label htmlFor="site-search" className="sr-only">
        Search anime
      </label>
      <input
        id="site-search"
        ref={input}
        type="search"
        placeholder="Search anime"
        autoComplete="off"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      />
      <kbd className="search-kbd" aria-hidden="true">/</kbd>
      {showList && (
        <ul className="suggest" id={listId} role="listbox">
          {results.map((m, i) => (
            <li
              key={m.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : ''}
              onMouseDown={(e) => {
                e.preventDefault()
                go(`/anime/${m.id}`)
              }}
            >
              <img src={m.coverImage.medium} alt="" style={{ background: m.coverImage.color || undefined }} />
              <span>
                <strong>{title(m.title)}</strong>
                <small>
                  {[FORMATS[m.format], m.seasonYear, m.episodes && `${m.episodes} ep`].filter(Boolean).join(', ')}
                </small>
              </span>
            </li>
          ))}
          <li
            role="option"
            aria-selected={false}
            className="suggest-all"
            onMouseDown={(e) => {
              e.preventDefault()
              go(`/browse?q=${encodeURIComponent(q.trim())}`)
            }}
          >
            See all results for “{q.trim()}”
          </li>
        </ul>
      )}
    </form>
  )
}

export default function Header() {
  const [prefs, setPref] = usePrefs()
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className={'site-header' + (scrolled ? ' is-scrolled' : '')}>
        <Link to="/" className="logo" aria-label="Koma home">
          <span className="logo-mark" aria-hidden="true">
            コマ
          </span>
          <span className="logo-word">Koma</span>
        </Link>
        <nav className="top-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <Search />
        <div className="lang-toggle" role="group" aria-label="Title language">
          <button aria-pressed={prefs.titleLang === 'english'} onClick={() => setPref('titleLang', 'english')}>
            EN
          </button>
          <button aria-pressed={prefs.titleLang === 'romaji'} onClick={() => setPref('titleLang', 'romaji')}>
            JP
          </button>
        </div>
      </header>
      <nav className="tab-bar" aria-label="Main">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}>
            <Icon name={n.icon} size={22} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  )
}
