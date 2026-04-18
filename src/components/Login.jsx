import { useState } from 'react'
import { buildSchoolEmail, isValidSchoolPassword, schoolPasswordHint, SCHOOL_EMAIL_DOMAIN } from '../schoolAuth'

function Login({ onLogin }) {
  const [role, setRole] = useState('admin')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    let email
    try {
      email = buildSchoolEmail(username)
    } catch (e) {
      setError(e.message || 'Invalid username')
      return
    }
    const pwd = password.trim()
    if (!isValidSchoolPassword(pwd)) {
      setError(schoolPasswordHint())
      return
    }
    setLoading(true)
    try {
      await onLogin({ role, email, password: pwd })
    } catch (e) {
      setError(e.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card">
      <h2>Sign in</h2>
      <p className="helper-text">
        Use role <strong>Administrator</strong>, username <strong>admin</strong>, password <strong>Welcome1</strong>{' '}
        after a fresh seed. Your address is <strong>username{SCHOOL_EMAIL_DOMAIN}</strong>. {schoolPasswordHint()} If
        login always fails, run <code>npm run seed</code> in the project folder, then restart the API.
      </p>
      <form onSubmit={handleSubmit} className="form">
        <label htmlFor="role">Role</label>
        <select id="role" value={role} onChange={(e) => setRole(e.target.value)} required>
          <option value="admin">Administrator</option>
          <option value="staff">Staff</option>
          <option value="student">Student</option>
        </select>

        <label htmlFor="username">Username</label>
        <div className="username-field">
          <input
            id="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value.replace(/\s/g, ''))}
            placeholder="e.g. admin"
            required
            spellCheck={false}
          />
          <span className="username-suffix" aria-hidden="true">
            {SCHOOL_EMAIL_DOMAIN}
          </span>
        </div>

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="e.g. Welcome1"
          required
          minLength={6}
        />

        {error && <p className="error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}

export default Login
