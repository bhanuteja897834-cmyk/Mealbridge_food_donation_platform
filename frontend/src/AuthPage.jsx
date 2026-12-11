
import { useState } from 'react'
import { apiRequest } from './api'
import './AuthPage.css'

function AuthPage({
  selectedRole,
  onAuthenticated,
  onBack
}) {
  const [mode, setMode] = useState('login')

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: selectedRole || 'donor'
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const isAdmin = selectedRole === 'admin'
  const isRegister = mode === 'register'

  const roleNames = {
    donor: 'Food Donor',
    ngo: 'NGO',
    admin: 'Administrator'
  }

  // Handle input changes
  function handleChange(event) {
    const { name, value } = event.target

    setFormData(previous => ({
      ...previous,
      [name]: value
    }))
  }

  // Switch between login and registration
  function switchMode() {
    if (isAdmin) {
      return
    }

    setMode(previous => (
      previous === 'login' ? 'register' : 'login'
    ))

    setFormData(previous => ({
      ...previous,
      name: '',
      password: ''
    }))

    setShowPassword(false)
    setError('')
  }

  // Handle login and registration
  async function handleSubmit(event) {
    event.preventDefault()

    setLoading(true)
    setError('')

    try {
      // Admin registration is not allowed
      if (isAdmin && isRegister) {
        throw new Error(
          'Admin accounts cannot be created through public registration.'
        )
      }

      // Register donor or NGO
      if (isRegister) {
        await apiRequest('/users/register', {
          method: 'POST',
          body: {
            name: formData.name.trim(),
            email: formData.email.trim(),
            password: formData.password,
            role: selectedRole
          }
        })
      }

      // Authenticate user
      const loginResponse = await apiRequest('/users/login', {
        method: 'POST',
        body: {
          email: formData.email.trim(),
          password: formData.password
        }
      })

      const token = loginResponse.access_token

      if (!token) {
        throw new Error('Authentication token was not received.')
      }

      // Fetch authenticated user's profile
      const user = await apiRequest('/users/me', {
        token
      })

      // Verify account role
      if (user.role !== selectedRole) {
        throw new Error(
          `This account belongs to ${roleNames[user.role] || 'another role'}. ` +
          `Please select the correct account type.`
        )
      }

      // Send authenticated user to App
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

  return (
    <div className="auth-page">

      <div className="auth-container">

        {/* Back Button */}
        <button
          className="back-button"
          onClick={onBack}
          type="button"
        >
          ← Back to role selection
        </button>

        <div className="auth-card">

          {/* Logo */}
          <a href="/" className="auth-logo">
            <span className="logo-icon">M</span>
            MealBridge
          </a>

          {/* Authentication Heading */}
          <div className="auth-heading">

            <span className="eyebrow">
              {isAdmin
                ? 'ADMINISTRATION'
                : isRegister
                  ? 'JOIN MEALBRIDGE'
                  : 'WELCOME BACK'}
            </span>

            <h1>
              {isAdmin
                ? 'Administrator Login'
                : isRegister
                  ? 'Create your account'
                  : 'Welcome back'}
            </h1>

            <p>
              {isAdmin
                ? 'Sign in to access the MealBridge administration panel.'
                : isRegister
                  ? 'Join us in connecting surplus food with people who need it.'
                  : `Sign in to continue as ${roleNames[selectedRole]}.`}
            </p>

          </div>

          <form onSubmit={handleSubmit}>

            {/* Selected Account Type */}
            <div className="form-group">

              <label htmlFor="selected-role">
                Account type
              </label>

              <input
                id="selected-role"
                type="text"
                value={roleNames[selectedRole] || 'Unknown'}
                disabled
              />

            </div>

            {/* Registration Fields */}
            {isRegister && (

              <div className="form-group">

                <label htmlFor="name">
                  Full name
                </label>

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

            )}

            {/* Email */}
            <div className="form-group">

              <label htmlFor="email">
                Email address
              </label>

              <input
                id="email"
                type="email"
                name="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                autoComplete="username"
                required
              />

            </div>

            {/* Password with visibility toggle */}
            <div className="form-group">

              <label htmlFor="password">
                Password
              </label>

              <div className="password-input-wrapper">

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete={
                    isRegister ? 'new-password' : 'current-password'
                  }
                  minLength={isRegister ? 8 : 1}
                  maxLength={128}
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(previous => !previous)}
                  aria-label={
                    showPassword ? 'Hide password' : 'Show password'
                  }
                  aria-pressed={showPassword}
                  title={
                    showPassword ? 'Hide password' : 'Show password'
                  }
                >

                  {showPassword ? (

                    /* Eye with slash */
                    <svg
                      viewBox="0 0 24 24"
                      width="21"
                      height="21"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 3l18 18" />
                      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a15.7 15.7 0 0 1-3.2 3.9" />
                      <path d="M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7c1.5 0 2.8-.3 4-.8" />
                    </svg>

                  ) : (

                    /* Normal eye */
                    <svg
                      viewBox="0 0 24 24"
                      width="21"
                      height="21"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>

                  )}

                </button>

              </div>

            </div>

            {/* Error Message */}
            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            {/* Submit Button */}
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

          {/* Registration Switch */}
          {!isAdmin && (
            <div className="auth-switch">

              {isRegister
                ? 'Already have an account?'
                : "Don't have an account?"}

              <button
                type="button"
                onClick={switchMode}
              >
                {isRegister ? 'Sign in' : 'Create account'}
              </button>

            </div>
          )}

          {/* Admin Registration Information */}
          {isAdmin && (
            <p className="auth-footer">
              Administrator accounts are created through
              the authorized backend setup process.
            </p>
          )}

          {!isAdmin && (
            <p className="auth-footer">
              Connecting surplus food with people who need it.
            </p>
          )}

        </div>

      </div>

    </div>
  )
}

export default AuthPage
