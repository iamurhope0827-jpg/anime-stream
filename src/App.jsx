import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import Header from './components/Header'
import Home from './pages/Home'
import Browse from './pages/Browse'
import Anime from './pages/Anime'
import Watch from './pages/Watch'
import Schedule from './pages/Schedule'
import MyList from './pages/MyList'

function ScrollToTop() {
  const { pathname } = useLocation()
  // Braces matter: newer Chromium returns a Promise from scrollTo, which React would treat as a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function NotFound() {
  return (
    <div className="state page">
      <h1>This page doesn’t exist</h1>
      <p>The link may be broken or the page was moved.</p>
      <Link to="/" className="btn btn-primary">
        Go to home
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Header />
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/anime/:id" element={<Anime />} />
          <Route path="/watch/:id" element={<Watch />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/my-list" element={<MyList />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <p>
          Koma is an anime guide. Show data comes from{' '}
          <a href="https://anilist.co" target="_blank" rel="noreferrer noopener">
            AniList
          </a>
          , and episodes open on the official services that license them.
        </p>
      </footer>
    </>
  )
}
