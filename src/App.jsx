import { useCallback, useEffect, useState } from 'react'
import Login from './components/Login'
import AdminDashboard from './components/AdminDashboard'
import StaffDashboard from './components/StaffDashboard'
import StudentDashboard from './components/StudentDashboard'
import { api, setToken } from './api'

function App() {
  const [session, setSession] = useState(null)
  const [booting, setBooting] = useState(true)

  const loadSession = useCallback(async () => {
    const data = await api.me()
    setSession(data.user)
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('sms_token')
    if (!token) {
      setBooting(false)
      return
    }
    loadSession()
      .catch(() => {
        setToken(null)
        setSession(null)
      })
      .finally(() => setBooting(false))
  }, [loadSession])

  const handleLogin = async ({ role, email, password }) => {
    setToken(null)
    const pwd = String(password).trim()
    const data = await api.login({ role, email: email.trim().toLowerCase(), password: pwd })
    const token = data?.token
    if (!token || typeof token !== 'string') {
      throw new Error('Login did not return a valid token.')
    }
    setToken(token)
    try {
      const verified = await api.me()
      if (verified?.user?.role) {
        setSession(verified.user)
        return
      }
    } catch {
      /* fall through: use login payload if /me fails (e.g. CORS edge cases) */
    }
    if (data?.user?.role) {
      setSession(data.user)
      return
    }
    setToken(null)
    throw new Error('Session could not be verified. Check that the API is running and try again.')
  }

  const handleLogout = () => {
    setToken(null)
    setSession(null)
  }

  if (booting) {
    return (
      <main className="container">
        <h1>Student Management System</h1>
        <p className="helper-text">Loading session…</p>
      </main>
    )
  }

  return (
    <main className="container">
      <h1>Student Management System</h1>

      {!session && <Login onLogin={handleLogin} />}

      {session?.role === 'admin' && <AdminDashboard onLogout={handleLogout} onSessionChange={loadSession} />}

      {session?.role === 'staff' && <StaffDashboard onLogout={handleLogout} onSessionChange={loadSession} />}

      {session?.role === 'student' && <StudentDashboard onLogout={handleLogout} onSessionChange={loadSession} />}
    </main>
  )
}

export default App
