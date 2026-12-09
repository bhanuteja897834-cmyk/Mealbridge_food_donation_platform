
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

            {/* Password */}
            <div className="form-group">

              <label htmlFor="password">
                Password
              </label>

              <input
                id="password"
                type="password"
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
