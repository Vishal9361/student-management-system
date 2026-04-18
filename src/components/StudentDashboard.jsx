import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

function StudentDashboard({ onLogout, onSessionChange }) {
  const [student, setStudent] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setError('')
    const data = await api.students.me()
    setStudent(data)
    onSessionChange?.()
  }, [onSessionChange])

  useEffect(() => {
    load()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [load])

  if (loading) {
    return (
      <div className="card">
        <p className="helper-text">Loading your profile…</p>
      </div>
    )
  }

  return (
    <div className="card dashboard">
      <div className="header-row">
        <h2>Student</h2>
        <button type="button" onClick={onLogout}>
          Logout
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      <p className="helper-text">
        Welcome, {student?.name}. This view is read-only: you can confirm your details and see your marks.
      </p>

      <section className="panel">
        <h3>Your details</h3>
        <p>
          <strong>Name:</strong> {student?.name}
        </p>
        {student?.email && (
          <p>
            <strong>Email:</strong> {student.email}
          </p>
        )}
        <p>
          <strong>Assigned staff:</strong>{' '}
          {student?.assignedStaffId
            ? typeof student.assignedStaffId === 'object'
              ? student.assignedStaffId.name
              : '—'
            : '—'}
        </p>
      </section>

      <section className="panel">
        <h3>Your marks</h3>
        <ul>
          {(student?.marks || []).map((m) => {
            const sub = typeof m.subjectId === 'object' ? m.subjectId : null
            return (
              <li key={sub?._id || m.subjectId}>
                {sub?.name || 'Subject'}: {m.score}
              </li>
            )
          })}
          {!student?.marks?.length && <li className="fine-print">No marks recorded yet.</li>}
        </ul>
      </section>

      <section className="panel">
        <h3>Subject information</h3>
        <ul>
          {(student?.marks || []).map((m) => {
            const sub = typeof m.subjectId === 'object' ? m.subjectId : null
            if (!sub) return null
            return (
              <li key={`info-${sub._id}`}>
                <strong>{sub.name}</strong>
                {sub.description ? ` — ${sub.description}` : ''}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

export default StudentDashboard
