import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { ApiError, gql } from './api'

// Small persisted stores: saved list, watch history and the title language preference.
function createStore(key, fallback) {
  let value = fallback
  try {
    const raw = localStorage.getItem(key)
    if (raw) value = JSON.parse(raw)
  } catch {
    // Private mode or blocked storage: keep the in-memory default.
  }
  const listeners = new Set()
  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? next(value) : next
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // Not persisted, but the session still works.
      }
      listeners.forEach((l) => l())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export const listStore = createStore('koma:list', {})
export const historyStore = createStore('koma:history', {})
export const prefStore = createStore('koma:prefs', { titleLang: 'english' })

const useStore = (store) => useSyncExternalStore(store.subscribe, store.get, store.get)

export const LIST_STATUSES = { watching: 'Watching', planning: 'Plan to watch', completed: 'Completed' }

export function snapshot(media) {
  return {
    id: media.id,
    title: media.title,
    coverImage: { large: media.coverImage?.large, color: media.coverImage?.color },
    format: media.format,
    episodes: media.episodes,
    averageScore: media.averageScore,
    seasonYear: media.seasonYear,
  }
}

export function useList() {
  const list = useStore(listStore)
  const save = useCallback((media, status = 'planning') => {
    listStore.set((l) => ({ ...l, [media.id]: { ...snapshot(media), status, addedAt: l[media.id]?.addedAt ?? Date.now() } }))
  }, [])
  const remove = useCallback((id) => {
    listStore.set((l) => {
      const next = { ...l }
      delete next[id]
      return next
    })
  }, [])
  return { list, save, remove }
}

export function useHistory() {
  const history = useStore(historyStore)
  const record = useCallback((media, episode) => {
    historyStore.set((h) => ({ ...h, [media.id]: { ...snapshot(media), episode, at: Date.now() } }))
  }, [])
  const clear = useCallback((id) => {
    historyStore.set((h) => {
      const next = { ...h }
      delete next[id]
      return next
    })
  }, [])
  return { history, record, clear }
}

export function usePrefs() {
  const prefs = useStore(prefStore)
  const setPref = useCallback((k, v) => prefStore.set((p) => ({ ...p, [k]: v })), [])
  return [prefs, setPref]
}

export function useTitle() {
  const [{ titleLang }] = usePrefs()
  return useCallback(
    (t) => (t ? (titleLang === 'romaji' ? t.romaji || t.english : t.english || t.romaji) || 'Untitled' : ''),
    [titleLang],
  )
}

export function useQuery(query, variables, { skip = false } = {}) {
  const varsKey = JSON.stringify(variables)
  const [state, setState] = useState({ data: null, error: null, loading: !skip })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (skip) return
    const controller = new AbortController()
    setState((s) => ({ data: s.data, error: null, loading: true }))
    gql(query, JSON.parse(varsKey), { signal: controller.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error.name === 'AbortError') return
        setState({ data: null, error: error instanceof ApiError ? error : new ApiError(error.message), loading: false })
      })
    return () => controller.abort()
  }, [query, varsKey, skip, attempt])

  return { ...state, retry: () => setAttempt((a) => a + 1) }
}
