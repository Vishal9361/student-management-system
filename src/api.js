const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

function getToken() {
  return localStorage.getItem('sms_token')
}

export function setToken(token) {
  if (token) localStorage.setItem('sms_token', token)
  else localStorage.removeItem('sms_token')
}

function isPublicAuthPath(path) {
  return path === '/api/auth/login'
}

async function request(path, options = {}) {
  const { body: rawBody, headers: rawHeaders = {}, ...rest } = options
  const headers = { ...rawHeaders }

  let body = rawBody
  if (rawBody != null && typeof rawBody === 'object' && !(rawBody instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(rawBody)
  }

  const t = getToken()
  if (t && !isPublicAuthPath(path)) {
    headers.Authorization = `Bearer ${t}`
  }

  let res
  try {
    res = await fetch(`${BASE}${path}`, { ...rest, headers, body })
  } catch (err) {
    const msg =
      err?.message === 'Failed to fetch'
        ? 'Cannot reach the API. Start the backend (e.g. npm run dev) and ensure it is listening on the same URL as VITE_API_URL or use the Vite dev proxy for /api.'
        : err?.message || 'Network error'
    throw new Error(msg)
  }

  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      throw new Error(
        res.status === 404
          ? 'API route not found. Run the Express server and, in development, open the app via Vite (npm run dev) so /api is proxied.'
          : 'Server returned non-JSON. Check that the backend is running and VITE_API_URL points to it.',
      )
    }
  }
  if (!res.ok) {
    const msg = data?.message || res.statusText || 'Request failed'
    throw new Error(msg)
  }
  return data
}

export const api = {
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  me: () => request('/api/auth/me'),
  subjects: {
    list: () => request('/api/subjects'),
    create: (body) => request('/api/subjects', { method: 'POST', body }),
    update: (id, body) => request(`/api/subjects/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/subjects/${id}`, { method: 'DELETE' }),
  },
  staff: {
    list: () => request('/api/staff'),
    mine: () => request('/api/staff/mine'),
    create: (body) => request('/api/staff', { method: 'POST', body }),
    update: (id, body) => request(`/api/staff/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/staff/${id}`, { method: 'DELETE' }),
  },
  students: {
    me: () => request('/api/students/me'),
    list: () => request('/api/students'),
    get: (id) => request(`/api/students/${id}`),
    create: (body) => request('/api/students', { method: 'POST', body }),
    update: (id, body) => request(`/api/students/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/students/${id}`, { method: 'DELETE' }),
    assignStaff: (id, staffId) =>
      request(`/api/students/${id}/assign-staff`, { method: 'PATCH', body: { staffId } }),
    setMarks: (id, marks) => request(`/api/students/${id}/marks`, { method: 'PATCH', body: { marks } }),
  },
}
