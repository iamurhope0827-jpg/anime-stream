import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Chip } from '../components/ui'
import { LIST_STATUSES, useList } from '../store'
import { inCatalog } from '../catalog'

export default function MyList() {
  const { list } = useList()
  const [filter, setFilter] = useState('all')
  const all = Object.values(list)
    .filter((i) => inCatalog(i.id))
    .sort((a, b) => b.addedAt - a.addedAt)
  const items = filter === 'all' ? all : all.filter((i) => i.status === filter)
  const counts = Object.fromEntries(Object.keys(LIST_STATUSES).map((k) => [k, all.filter((i) => i.status === k).length]))

  return (
    <div className="my-list page">
      <header className="page-head">
        <h1>My List</h1>
        <p className="muted">Saved in this browser.</p>
      </header>

      {all.length === 0 ? (
        <div className="state">
          <h2>Your list is empty</h2>
          <p>Add shows with “Add to My List” on any anime page to keep track of what you’re watching.</p>
          <Link to="/browse" className="btn btn-primary">
            Browse anime
          </Link>
        </div>
      ) : (
        <>
          <div className="chips" role="group" aria-label="Filter by status">
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
              All ({all.length})
            </Chip>
            {Object.entries(LIST_STATUSES).map(([k, label]) => (
              <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>
                {label} ({counts[k]})
              </Chip>
            ))}
          </div>
          {items.length === 0 ? (
            <p className="muted">Nothing marked “{LIST_STATUSES[filter]}” yet.</p>
          ) : (
            <div className="grid">
              {items.map((m) => (
                <Card key={m.id} media={m} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
