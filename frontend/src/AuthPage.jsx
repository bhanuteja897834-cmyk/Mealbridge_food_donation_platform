
import { useState } from 'react'
import { apiRequest } from './api'
import './AuthPage.css'

function AuthPage({ onAuthenticated, onBack }) {
  const [mode, setMode] = useState('login')

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'donor'
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleChange(event) {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    setLoading(true)
    setError('')

    try {
      // Register new user if registration mode is selected
      if (mode === 'register') {
        await apiRequest('/users/register', {
          method: 'POST',
          body: {
            name: formData.name,
            email: formData.email,
            password: formData.password,
            role: formData.role
          }
        })
      }

      // Login user
      const loginResponse = await apiRequest('/users/login', {
        method: 'POST',
        body: {
          email: formData.email,
          password: formData.password
        }
      })

      const token = loginResponse.access_token

      // Fetch authenticated user's profile
      const user = await apiRequest('/users/me', {
        token
      })

      // Pass authenticated user and token to App
      onAuthenticated({
        token,
        user
      })

    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  const isRegister = mode === 'register'

  return (
    <div className="auth-page">
      <div className="auth-container">

        <button
          className="back-button"
          onClick={onBack}
          type="button"
        >
          ← Back to home
        </button>

        <div className="auth-card">

          <a href="/" className="auth-logo">
            <span className="logo-icon">M</span>
            MealBridge
          </a>

          <div className="auth-heading">
            <span className="eyebrow">
              {isRegister ? 'JOIN MEALBRIDGE' : 'WELCOME BACK'}
            </span>

            <h1>
              {isRegister
                ? 'Create your account'
                : 'Welcome back'}
            </h1>

            <p>
              {isRegister
                ? 'Join us in connecting surplus food with people who need it.'
                : 'Sign in to continue your MealBridge journey.'}
            </p>
          </div>

          <form onSubmit={handleSubmit}>

            {isRegister && (
              <>
                <div className="form-group">
                  <label htmlFor="name">Full name</label>

                  <input
                    id="name"
                    type="text"
                    name="name"
                    placeholder="Enter your full name"
                    value={formData.name}
                    onChange={handleChange}
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="role">Account type</label>

                  <select
                    id="role"
                    name="role"
                    value={formData.role}
                    onChange={handleChange}
                  >
                    <option value="donor">Food Donor</option>
                    <option value="ngo">NGO</option>
                  </select>
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="email">Email address</label>

              <input
                id="email"
                type="email"
                name="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>

              <input
                id="password"
                type="password"
                name="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                minLength={isRegister ? 8 : 1}
                maxLength={128}
                required
              />
            </div>

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : isRegister
                  ? 'Create Account'
                  : 'Sign In'}
              {!loading && <span>→</span>}
            </button>

          </form>

          <div className="auth-switch">
            {isRegister
              ? 'Already have an account?'
              : "Don't have an account?"}

            <button
              type="button"
              onClick={() => {
                setMode(isRegister ? 'login' : 'register')
                setError('')
              }}
            >
              {isRegister ? 'Sign in' : 'Create account'}
            </button>
          </div>

          <p className="auth-footer">
            Connecting surplus food with people who need it.
          </p>

        </div>
      </div>
    </div>
  )
}

export default AuthPage
