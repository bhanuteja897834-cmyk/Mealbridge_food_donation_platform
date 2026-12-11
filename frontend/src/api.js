const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '')

export async function apiRequest(endpoint, options = {}) {
  const {
    method = 'GET',
    token,
    body
  } = options

  const headers = {
    Accept: 'application/json'
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,

    // Prevent browser caching of GET API responses
    cache: method.toUpperCase() === 'GET'
      ? 'no-store'
      : 'default',

    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {})
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.detail || 'Something went wrong')
  }

  return data
}