import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

function emptyMarkRows(subjects) {
  if (!subjects.length) return [{ subjectId: '', score: '' }]
  return [{ subjectId: subjects[0]._id, score: '' }]
}

function studentToMarkRows(student, subjects) {
  if (!student?.marks?.length) return emptyMarkRows(subjects)
  return student.marks.map((m) => ({
    subjectId: typeof m.subjectId === 'object' ? m.subjectId._id : m.subjectId,
    score: String(m.score),
  }))
}

function rowsToMarks(rows) {
  return rows
    .filter((r) => r.subjectId && r.score !== '')
    .map((r) => ({ subjectId: r.subjectId, score: Number(r.score) }))
}

function StaffDashboard({ onLogout, onSessionChange }) {
  const [subjects, setSubjects] = useState([])
  const [staffProfile, setStaffProfile] = useState(null)
  const [students, setStudents] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [form, setForm] = useState({
    name: '',
    email: '',
    markRows: [{ subjectId: '', score: '' }],
  })
  const [editing, setEditing] = useState(null)

  const loadAll = useCallback(async () => {
    setError('')
    const [subs, mine, studs] = await Promise.all([
      api.subjects.list(),
      api.staff.mine(),
      api.students.list(),
    ])
    setSubjects(subs)
    setStaffProfile(mine)
    setStudents(studs)
  }, [])

  useEffect(() => {
    loadAll().catch((e) => setError(e.message))
  }, [loadAll])

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
      await loadAll()
      onSessionChange?.()
    } catch (e) {
      setError(e.message || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const subjectIds = new Set((staffProfile?.subjectIds || []).map((s) => (typeof s === 'object' ? s._id : s)))

  const addMarkRow = () => {
    setForm((f) => ({
      ...f,
      markRows: [...f.markRows, { subjectId: subjects[0]?._id || '', score: '' }],
    }))
  }

  const updateMarkRow = (index, key, value) => {
    setForm((f) => {
      const rows = [...f.markRows]
      rows[index] = { ...rows[index], [key]: value }
      return { ...f, markRows: rows }
    })
  }

  const removeMarkRow = (index) => {
    setForm((f) => ({
      ...f,
      markRows: f.markRows.filter((_, i) => i !== index),
    }))
  }

  return (
    <div className="card dashboard">
      <div className="header-row">
        <h2>Staff</h2>
        <button type="button" onClick={onLogout} disabled={busy}>
          Logout
        </button>
      </div>

      <p className="helper-text">
        Welcome, {staffProfile?.name || 'staff member'}. You can add, edit, and remove student records and their marks.
        New students you create are assigned to you automatically.
      </p>

      {error && <p className="error">{error}</p>}

      <section className="panel">
        <h3>Your subjects</h3>
        <ul>
          {(staffProfile?.subjectIds || []).map((s) => (
            <li key={typeof s === 'object' ? s._id : s}>{typeof s === 'object' ? s.name : subjects.find((x) => x._id === s)?.name}</li>
          ))}
          {!staffProfile?.subjectIds?.length && <li className="fine-print">No subjects assigned yet.</li>}
        </ul>
      </section>

      <section className="panel">
        <h3>Students</h3>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              const marks = rowsToMarks(form.markRows)
              const payload = {
                name: form.name,
                email: form.email || undefined,
                marks,
              }
              if (editing) {
                await api.students.update(editing._id, payload)
                setEditing(null)
              } else {
                await api.students.create(payload)
              }
              setForm({ name: '', email: '', markRows: emptyMarkRows(subjects) })
            })
          }}
        >
          <label>Full name</label>
          <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          <label>Profile email (optional)</label>
          <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <div className="marks-editor">
            <label>Marks by subject</label>
            {form.markRows.map((row, i) => (
              <div key={i} className="mark-row">
                <select value={row.subjectId} onChange={(e) => updateMarkRow(i, 'subjectId', e.target.value)}>
                  <option value="">Subject</option>
                  {subjects.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="0–100"
                  value={row.score}
                  onChange={(e) => updateMarkRow(i, 'score', e.target.value)}
                />
                <button type="button" className="small danger" onClick={() => removeMarkRow(i)}>
                  Remove
                </button>
              </div>
            ))}
            <button type="button" className="small" onClick={addMarkRow}>
              Add mark row
            </button>
          </div>
          <button type="submit" disabled={busy}>
            {editing ? 'Save student' : 'Add student'}
          </button>
          {editing && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditing(null)
                setForm({ name: '', email: '', markRows: emptyMarkRows(subjects) })
              }}
            >
              Cancel
            </button>
          )}
        </form>

        <ul className="entity-list tall">
          {students.map((st) => (
            <li key={st._id} className="entity-block">
              <div className="entity-row">
                <strong>{st.name}</strong>
                <span className="actions">
                  <button
                    type="button"
                    className="small"
                    onClick={() => {
                      setEditing(st)
                      setForm({
                        name: st.name,
                        email: st.email || '',
                        markRows: studentToMarkRows(st, subjects),
                      })
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="small danger"
                    onClick={() => {
                      if (window.confirm('Delete this student?')) run(() => api.students.remove(st._id))
                    }}
                  >
                    Delete
                  </button>
                </span>
              </div>
              <ul>
                {(st.marks || []).map((m) => {
                  const sub = typeof m.subjectId === 'object' ? m.subjectId : null
                  const name = sub?.name || subjects.find((s) => s._id === m.subjectId)?.name || 'Subject'
                  const mine = subjectIds.has(typeof m.subjectId === 'object' ? m.subjectId._id : String(m.subjectId))
                  return (
                    <li key={`${st._id}-${name}`}>
                      {name}: {m.score}
                      {!mine && <span className="fine-print"> (outside your subjects)</span>}
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default StaffDashboard
