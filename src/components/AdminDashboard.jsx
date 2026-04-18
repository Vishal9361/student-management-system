import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { isValidSchoolPassword, schoolPasswordHint, SCHOOL_EMAIL_DOMAIN } from '../schoolAuth'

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

function AdminDashboard({ onLogout, onSessionChange }) {
  const [subjects, setSubjects] = useState([])
  const [staffList, setStaffList] = useState([])
  const [students, setStudents] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [subForm, setSubForm] = useState({ name: '', description: '' })
  const [editingSubject, setEditingSubject] = useState(null)

  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    password: '',
    subjectIds: [],
  })
  const [editingStaff, setEditingStaff] = useState(null)

  const [studentForm, setStudentForm] = useState({
    name: '',
    email: '',
    emailLogin: '',
    password: '',
    assignedStaffId: '',
    markRows: [{ subjectId: '', score: '' }],
  })
  const [editingStudent, setEditingStudent] = useState(null)

  const loadAll = useCallback(async () => {
    setError('')
    const [s, st, stud] = await Promise.all([api.subjects.list(), api.staff.list(), api.students.list()])
    setSubjects(s)
    setStaffList(st)
    setStudents(stud)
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

  const toggleStaffSubject = (id) => {
    setStaffForm((f) => {
      const set = new Set(f.subjectIds)
      if (set.has(id)) set.delete(id)
      else set.add(id)
      return { ...f, subjectIds: [...set] }
    })
  }

  const addMarkRow = () => {
    setStudentForm((f) => ({
      ...f,
      markRows: [...f.markRows, { subjectId: subjects[0]?._id || '', score: '' }],
    }))
  }

  const updateMarkRow = (index, key, value) => {
    setStudentForm((f) => {
      const rows = [...f.markRows]
      rows[index] = { ...rows[index], [key]: value }
      return { ...f, markRows: rows }
    })
  }

  const removeMarkRow = (index) => {
    setStudentForm((f) => ({
      ...f,
      markRows: f.markRows.filter((_, i) => i !== index),
    }))
  }

  return (
    <div className="card dashboard">
      <div className="header-row">
        <h2>Administrator</h2>
        <button type="button" onClick={onLogout} disabled={busy}>
          Logout
        </button>
      </div>

      <p className="helper-text">
        Manage subjects, staff accounts, student records, marks, and which staff member is responsible for each student.
      </p>

      {error && <p className="error">{error}</p>}

      <section className="panel">
        <h3>Subjects</h3>
        <form
          className="form inline"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              if (editingSubject) {
                await api.subjects.update(editingSubject._id, subForm)
                setEditingSubject(null)
              } else {
                await api.subjects.create(subForm)
              }
              setSubForm({ name: '', description: '' })
            })
          }}
        >
          <input
            placeholder="Name"
            value={subForm.name}
            onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <input
            placeholder="Description"
            value={subForm.description}
            onChange={(e) => setSubForm((f) => ({ ...f, description: e.target.value }))}
          />
          <button type="submit" disabled={busy}>
            {editingSubject ? 'Save subject' : 'Add subject'}
          </button>
          {editingSubject && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditingSubject(null)
                setSubForm({ name: '', description: '' })
              }}
            >
              Cancel
            </button>
          )}
        </form>
        <ul className="entity-list">
          {subjects.map((s) => (
            <li key={s._id} className="entity-row">
              <span>
                <strong>{s.name}</strong> — {s.description}
              </span>
              <span className="actions">
                <button
                  type="button"
                  className="small"
                  onClick={() => {
                    setEditingSubject(s)
                    setSubForm({ name: s.name, description: s.description })
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="small danger"
                  onClick={() => {
                    if (window.confirm('Delete this subject?')) run(() => api.subjects.remove(s._id))
                  }}
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h3>Staff</h3>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              if (editingStaff) {
                await api.staff.update(editingStaff._id, {
                  name: staffForm.name,
                  subjectIds: staffForm.subjectIds,
                })
                setEditingStaff(null)
                setStaffForm({ name: '', email: '', password: '', subjectIds: [] })
              } else {
                if (!isValidSchoolPassword(staffForm.password)) {
                  throw new Error(schoolPasswordHint())
                }
                await api.staff.create({
                  name: staffForm.name,
                  email: staffForm.email.trim(),
                  password: staffForm.password,
                  subjectIds: staffForm.subjectIds,
                })
                setStaffForm({ name: '', email: '', password: '', subjectIds: [] })
              }
            })
          }}
        >
          <label>Name</label>
          <input
            value={staffForm.name}
            onChange={(e) => setStaffForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          {!editingStaff && (
            <>
              <label htmlFor="staff-login-user">Login username (new account)</label>
              <div className="username-field">
                <input
                  id="staff-login-user"
                  type="text"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm((f) => ({ ...f, email: e.target.value.replace(/\s/g, '') }))}
                  required={!editingStaff}
                  spellCheck={false}
                  placeholder="e.g. jdoe"
                />
                <span className="username-suffix">{SCHOOL_EMAIL_DOMAIN}</span>
              </div>
              <p className="fine-print">Password: {schoolPasswordHint()}</p>
              <label htmlFor="staff-login-pass">Login password</label>
              <input
                id="staff-login-pass"
                type="password"
                value={staffForm.password}
                onChange={(e) => setStaffForm((f) => ({ ...f, password: e.target.value }))}
                required={!editingStaff}
                minLength={6}
              />
            </>
          )}
          <fieldset className="checkbox-group">
            <legend>Subjects they teach</legend>
            {subjects.map((s) => (
              <label key={s._id} className="check">
                <input
                  type="checkbox"
                  checked={staffForm.subjectIds.includes(s._id)}
                  onChange={() => toggleStaffSubject(s._id)}
                />
                {s.name}
              </label>
            ))}
          </fieldset>
          <button type="submit" disabled={busy}>
            {editingStaff ? 'Save staff' : 'Add staff'}
          </button>
          {editingStaff && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditingStaff(null)
                setStaffForm({ name: '', email: '', password: '', subjectIds: [] })
              }}
            >
              Cancel
            </button>
          )}
        </form>
        <ul className="entity-list">
          {staffList.map((t) => (
            <li key={t._id} className="entity-row">
              <span>
                <strong>{t.name}</strong> —{' '}
                {(t.subjectIds || []).map((s) => (typeof s === 'object' ? s.name : subjects.find((x) => x._id === s)?.name)).filter(Boolean).join(', ') || 'No subjects'}
              </span>
              <span className="actions">
                <button
                  type="button"
                  className="small"
                  onClick={() => {
                    setEditingStaff(t)
                    setStaffForm({
                      name: t.name,
                      email: '',
                      password: '',
                      subjectIds: (t.subjectIds || []).map((s) => (typeof s === 'object' ? s._id : s)),
                    })
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="small danger"
                  onClick={() => {
                    if (window.confirm('Delete this staff member and their login?')) run(() => api.staff.remove(t._id))
                  }}
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h3>Students</h3>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              const marks = rowsToMarks(studentForm.markRows)
              const payload = {
                name: studentForm.name,
                email: studentForm.email || undefined,
                marks,
                assignedStaffId: studentForm.assignedStaffId || undefined,
              }
              if (!editingStudent) {
                const u = studentForm.emailLogin?.trim()
                const p = studentForm.password
                if (u && p) {
                  if (!isValidSchoolPassword(p)) {
                    throw new Error(schoolPasswordHint())
                  }
                  payload.emailLogin = u
                  payload.password = p
                } else if (u || p) {
                  throw new Error('Provide both student login username and password, or leave both empty.')
                }
              }
              if (editingStudent) {
                await api.students.update(editingStudent._id, {
                  ...payload,
                  assignedStaffId: studentForm.assignedStaffId || null,
                })
                setEditingStudent(null)
              } else {
                await api.students.create(payload)
              }
              setStudentForm({
                name: '',
                email: '',
                emailLogin: '',
                password: '',
                assignedStaffId: '',
                markRows: emptyMarkRows(subjects),
              })
            })
          }}
        >
          <label>Full name</label>
          <input
            value={studentForm.name}
            onChange={(e) => setStudentForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <label>Profile email (optional)</label>
          <input
            type="email"
            value={studentForm.email}
            onChange={(e) => setStudentForm((f) => ({ ...f, email: e.target.value }))}
          />
          <label>Assigned staff</label>
          <select
            value={studentForm.assignedStaffId}
            onChange={(e) => setStudentForm((f) => ({ ...f, assignedStaffId: e.target.value }))}
          >
            <option value="">— None —</option>
            {staffList.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
          {!editingStudent && (
            <>
              <p className="fine-print">
                Optional: student login (username{SCHOOL_EMAIL_DOMAIN}). Password: {schoolPasswordHint()}
              </p>
              <label htmlFor="student-login-user">Student login username</label>
              <div className="username-field">
                <input
                  id="student-login-user"
                  type="text"
                  value={studentForm.emailLogin}
                  onChange={(e) => setStudentForm((f) => ({ ...f, emailLogin: e.target.value.replace(/\s/g, '') }))}
                  spellCheck={false}
                  placeholder="e.g. asmith"
                />
                <span className="username-suffix">{SCHOOL_EMAIL_DOMAIN}</span>
              </div>
              <label htmlFor="student-login-pass">Student login password</label>
              <input
                id="student-login-pass"
                type="password"
                value={studentForm.password}
                onChange={(e) => setStudentForm((f) => ({ ...f, password: e.target.value }))}
                minLength={6}
              />
            </>
          )}
          <div className="marks-editor">
            <label>Marks by subject</label>
            {studentForm.markRows.map((row, i) => (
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
            {editingStudent ? 'Save student' : 'Add student'}
          </button>
          {editingStudent && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditingStudent(null)
                setStudentForm({
                  name: '',
                  email: '',
                  emailLogin: '',
                  password: '',
                  assignedStaffId: '',
                  markRows: emptyMarkRows(subjects),
                })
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
                      setEditingStudent(st)
                      setStudentForm({
                        name: st.name,
                        email: st.email || '',
                        emailLogin: '',
                        password: '',
                        assignedStaffId: st.assignedStaffId?._id || st.assignedStaffId || '',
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
              <p className="fine-print">
                Staff:{' '}
                {st.assignedStaffId
                  ? typeof st.assignedStaffId === 'object'
                    ? st.assignedStaffId.name
                    : staffList.find((x) => x._id === st.assignedStaffId)?.name
                  : '—'}
              </p>
              <ul>
                {(st.marks || []).map((m) => {
                  const sub = typeof m.subjectId === 'object' ? m.subjectId : null
                  const name = sub?.name || subjects.find((s) => s._id === m.subjectId)?.name || 'Subject'
                  return (
                    <li key={`${st._id}-${name}`}>
                      {name}: {m.score}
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

export default AdminDashboard
