import { useState, useEffect } from 'react'
import { apiRequest } from './api'

import AuthPage from './AuthPage'
import RoleSelection from './RoleSelection'
import DemoRoleSelection from './DemoRoleSelection'
import ApiStatus from './ApiStatus'

import DonorDashboard from './DonorDashboard'
import NGODashboard from './NGODashboard'
import AdminDashboard from './AdminDashboard'

import './App.css'

const SESSION_KEY = 'mealbridge_session'

function App() {
  const [showRoleSelection, setShowRoleSelection] = useState(false)
  const [showDemoSelection, setShowDemoSelection] = useState(false)
  const [showAuth, setShowAuth] = useState(false)

  const [demoLoadingRole, setDemoLoadingRole] = useState(null)
  const [demoError, setDemoError] = useState('')

  const [selectedRole, setSelectedRole] = useState(null)
  const [session, setSession] = useState(null)

  const [isRestoringSession, setIsRestoringSession] = useState(true)
  const [restoreError, setRestoreError] = useState('')
  const [restoreAttempt, setRestoreAttempt] = useState(0)

  // =========================================
  // RESTORE SESSION AFTER PAGE REFRESH
  // =========================================

  useEffect(() => {
    let cancelled = false

    async function restoreSession() {
      try {
        const savedSession = localStorage.getItem(SESSION_KEY)

        // No previous login
        if (!savedSession) {
          return
        }

        const parsedSession = JSON.parse(savedSession)
        const token = parsedSession?.token

        if (!token) {
          localStorage.removeItem(SESSION_KEY)
          return
        }

        // Verify saved token with backend
        const userData = await apiRequest('/users/me', {
          token
        })

        if (!userData || !userData.role) {
          throw new Error('Invalid user session.')
        }

        if (
          !['donor', 'ngo', 'admin'].includes(userData.role)
        ) {
          throw new Error('Unknown account role.')
        }

        if (!cancelled) {
          setSession({
            token,
            user: userData
          })

          setRestoreError('')
        }
      } catch (err) {
        if (!cancelled) {
          setRestoreError(
            err.message ||
            'Unable to restore your session. Please try again.'
          )
        }
      } finally {
        if (!cancelled) {
          setIsRestoringSession(false)
        }
      }
    }

    restoreSession()

    return () => {
      cancelled = true
    }
  }, [restoreAttempt])

  // =========================================
  // OPEN ROLE SELECTION PAGE
  // =========================================

  function openRoleSelection(event) {
    event.preventDefault()

    setSelectedRole(null)
    setShowAuth(false)
    setShowDemoSelection(false)
    setDemoError('')
    setShowRoleSelection(true)
  }

  // =========================================
  // OPEN INTERACTIVE DEMO ROLE SELECTION
  // =========================================

  function openDemoSelection(event) {
    event.preventDefault()

    setSelectedRole(null)
    setShowRoleSelection(false)
    setShowAuth(false)
    setDemoError('')
    setShowDemoSelection(true)
  }

  // =========================================
  // SELECT USER ROLE
  // =========================================

  function handleRoleSelection(role) {
    if (!['donor', 'ngo', 'admin'].includes(role)) {
      return
    }

    setSelectedRole(role)
    setShowRoleSelection(false)
    setShowDemoSelection(false)
    setShowAuth(true)
  }

  // =========================================
  // SUCCESSFUL LOGIN OR REGISTRATION
  // =========================================

  function handleAuthenticated(authData) {
    // Persist only the JWT token
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        token: authData.token
      })
    )

    setSession(authData)

    setRestoreError('')
    setSelectedRole(null)

    setShowAuth(false)
    setShowRoleSelection(false)
    setShowDemoSelection(false)
    setDemoError('')
  }

  // =========================================
  // PASSWORDLESS INTERACTIVE DEMO LOGIN
  // =========================================

  async function handleDemoRoleSelection(role) {
    if (!['donor', 'ngo', 'admin'].includes(role)) {
      return
    }

    setDemoLoadingRole(role)
    setDemoError('')

    try {
      // Request a real JWT for the dedicated demo account.
      const loginResponse = await apiRequest('/users/demo', {
        method: 'POST',
        body: { role }
      })

      const token = loginResponse?.access_token

      if (!token) {
        throw new Error(
          'The demo authentication token was not received.'
        )
      }

      // Verify the token and fetch the actual demo profile.
      const user = await apiRequest('/users/me', {
        token
      })

      if (
        user?.role !== role ||
        user?.is_demo !== true
      ) {
        throw new Error(
          'The server returned an unexpected demo account.'
        )
      }

      handleAuthenticated({
        token,
        user
      })

    } catch (err) {
      setDemoError(
        err.message ||
        'Unable to open the demo account. Please try again.'
      )
    } finally {
      setDemoLoadingRole(null)
    }
  }

  // =========================================
  // BACK FROM DEMO ROLE SELECTION
  // =========================================

  function handleDemoBack() {
    setShowDemoSelection(false)
    setDemoError('')
  }

  // =========================================
  // BACK TO ROLE SELECTION
  // =========================================

  function handleAuthBack() {
    setShowAuth(false)
    setShowRoleSelection(true)
    setShowDemoSelection(false)
    setSelectedRole(null)
  }

  // =========================================
  // BACK TO LANDING PAGE
  // =========================================

  function handleRoleSelectionBack() {
    setShowRoleSelection(false)
    setSelectedRole(null)
  }

  // =========================================
  // LOGOUT
  // =========================================

  function handleLogout() {
    localStorage.removeItem(SESSION_KEY)

    setSession(null)

    setShowAuth(false)
    setShowRoleSelection(false)
    setShowDemoSelection(false)

    setDemoLoadingRole(null)
    setDemoError('')
    setSelectedRole(null)
    setRestoreError('')
    setIsRestoringSession(false)
  }

  // =========================================
  // RETRY SESSION RESTORATION
  // =========================================

  function retryRestore() {
    setRestoreError('')
    setIsRestoringSession(true)

    setRestoreAttempt(previous => previous + 1)
  }

  // =========================================
  // SESSION LOADING SCREEN
  // =========================================

  if (isRestoringSession) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h2>MealBridge</h2>
          <p>Restoring your session...</p>
        </div>
      </div>
    )
  }

  // =========================================
  // SESSION RESTORATION ERROR
  // =========================================

  if (restoreError) {
    return (
      <div className="auth-page">
        <div
          className="auth-card"
          style={{ maxWidth: '460px' }}
        >

          <h2>Unable to restore your session</h2>

          <p>{restoreError}</p>

          <button
            type="button"
            className="auth-submit"
            onClick={retryRestore}
          >
            Retry
          </button>

          <button
            type="button"
            className="auth-submit"
            onClick={handleLogout}
            style={{ marginTop: '12px' }}
          >
            Login Again
          </button>

        </div>
      </div>
    )
  }

  // =========================================
  // DONOR DASHBOARD
  // =========================================

  if (session?.user?.role === 'donor') {
    return (
      <DonorDashboard
        session={session}
        onLogout={handleLogout}
      />
    )
  }

  // =========================================
  // NGO DASHBOARD
  // =========================================

  if (session?.user?.role === 'ngo') {
    return (
      <NGODashboard
        session={session}
        onLogout={handleLogout}
      />
    )
  }

  // =========================================
  // ADMIN DASHBOARD
  // =========================================

  if (session?.user?.role === 'admin') {
    return (
      <AdminDashboard
        session={session}
        onLogout={handleLogout}
      />
    )
  }

  // =========================================
  // ROLE SELECTION PAGE
  // =========================================

  if (showRoleSelection && !session) {
    return (
      <RoleSelection
        onSelectRole={handleRoleSelection}
        onBack={handleRoleSelectionBack}
      />
    )
  }

  // =========================================
  // INTERACTIVE DEMO ROLE SELECTION PAGE
  // =========================================

  if (showDemoSelection && !session) {
    return (
      <DemoRoleSelection
        onSelectDemoRole={handleDemoRoleSelection}
        onBack={handleDemoBack}
        loadingRole={demoLoadingRole}
        error={demoError}
      />
    )
  }

  // =========================================
  // AUTHENTICATION PAGE
  // =========================================

  if (showAuth && !session) {
    return (
      <AuthPage
        selectedRole={selectedRole}
        onAuthenticated={handleAuthenticated}
        onBack={handleAuthBack}
      />
    )
  }

  // =========================================
  // UNKNOWN USER ROLE
  // =========================================

  if (session) {
    return (
      <div className="auth-page">
        <div
          className="auth-card"
          style={{ maxWidth: '460px' }}
        >

          <h2>Unable to identify your account role.</h2>

          <p>Please contact the administrator.</p>

          <button
            type="button"
            className="auth-submit"
            onClick={handleLogout}
          >
            Logout
          </button>

        </div>
      </div>
    )
  }

  // =========================================
  // LANDING PAGE
  // =========================================

  return (
    <div className="app">

      <ApiStatus />

      {/* Navbar */}
      <nav className="navbar">

        <a href="#" className="logo">
          <span className="logo-icon">M</span>
          MealBridge
        </a>

        <div className="nav-links">

          <a href="#how-it-works">
            How it works
          </a>

          <a href="#roles">
            For everyone
          </a>

          <a
            href="#demo"
            className="nav-demo-link"
            onClick={openDemoSelection}
          >
            <span className="nav-demo-dot" aria-hidden="true"></span>
            Explore Demo
          </a>

          <a
            href="http://localhost:8000/docs"
            target="_blank"
            rel="noreferrer"
          >
            API Docs
          </a>

        </div>

        <a
          href="#get-started"
          className="nav-button"
          onClick={openRoleSelection}
        >
          Get Started
        </a>

      </nav>

      <main>

        {/* Hero Section */}
        <section className="hero">

          <div className="hero-content">

            <span className="eyebrow">
              FOOD SHARING MADE SIMPLE
            </span>

            <h1>
              Good food deserves
              <span> a second destination.</span>
            </h1>

            <p className="hero-description">
              MealBridge connects food donors with NGOs to make
              surplus food sharing simpler, faster and more meaningful.
            </p>

            <div className="hero-actions">

              <a
                href="#get-started"
                className="primary-button"
                onClick={openRoleSelection}
              >
                Get Started <span>→</span>
              </a>

              <a
                href="#demo"
                className="demo-cta-button"
                onClick={openDemoSelection}
                aria-label="Try the interactive MealBridge demo. No signup required."
              >
                <span className="demo-cta-icon" aria-hidden="true">▶</span>
                <span className="demo-cta-copy">
                  <strong>Try Interactive Demo</strong>
                  <small>No signup required · Explore all three roles</small>
                </span>
                <span className="demo-cta-arrow" aria-hidden="true">→</span>
              </a>

              <a
                href="#how-it-works"
                className="secondary-button"
              >
                Discover how it works
              </a>

            </div>

            <div className="hero-note">
              <span className="status-dot"></span>
              Connecting donors, NGOs and available food
            </div>

          </div>

          <div className="hero-visual">

            <div className="visual-card">

              <div className="food-icon">🥗</div>

              <p className="visual-label">
                THE MEALBRIDGE MISSION
              </p>

              <h3>
                Share more.
                <br />
                Waste less.
              </h3>

              <p className="visual-description">
                Every available meal can make a difference.
              </p>

              <div className="visual-divider"></div>

              <div className="visual-bottom">
                <span>Donors</span>
                <span className="visual-arrow">→</span>
                <span>NGOs</span>
                <span className="visual-arrow">→</span>
                <span>People</span>
              </div>

            </div>

            <div className="floating-tag">
              <span>✦</span> Expiry-aware allocation
            </div>

          </div>

        </section>

        {/* How It Works Section */}
        <section
          className="how-section"
          id="how-it-works"
        >

          <div className="section-heading">

            <span className="eyebrow">
              HOW IT WORKS
            </span>

            <h2>
              A simple bridge between surplus and need.
            </h2>

            <p>
              Three steps bring food donors and NGOs together.
            </p>

          </div>

          <div className="steps-grid">

            <article className="step-card">

              <div className="step-number">01</div>
              <div className="step-icon">🍱</div>

              <h3>Donors share food</h3>

              <p>
                Restaurants, hostels and other donors list their
                available food with quantities and expiry times.
              </p>

            </article>

            <article className="step-card">

              <div className="step-number">02</div>
              <div className="step-icon">🤝</div>

              <h3>NGOs request food</h3>

              <p>
                NGOs submit their food requirements, quantities
                and collection deadlines.
              </p>

            </article>

            <article className="step-card">

              <div className="step-number">03</div>
              <div className="step-icon">🌱</div>

              <h3>Food gets allocated</h3>

              <p>
                An expiry-priority allocation algorithm matches
                compatible donations with NGO requirements.
              </p>

            </article>

          </div>

        </section>

        {/* User Roles Section */}
        <section
          className="roles-section"
          id="roles"
        >

          <div className="section-heading">

            <span className="eyebrow">
              BE PART OF THE CHANGE
            </span>

            <h2>Everyone has a role to play.</h2>

            <p>
              MealBridge brings both sides of food sharing together.
            </p>

          </div>

          <div className="roles-grid">

            <article className="role-card donor-card">

              <div className="role-icon">🏪</div>

              <h3>I'm a food donor</h3>

              <p>
                Share surplus food, manage your donations and
                help connect available meals with NGOs.
              </p>

              <a
                href="#get-started"
                className="role-link"
                onClick={openRoleSelection}
              >
                Donate food <span>→</span>
              </a>

            </article>

            <article className="role-card ngo-card">

              <div className="role-icon">💚</div>

              <h3>I'm an NGO</h3>

              <p>
                Submit food requirements, discover available
                donations and manage your requests.
              </p>

              <a
                href="#get-started"
                className="role-link"
                onClick={openRoleSelection}
              >
                Find food <span>→</span>
              </a>

            </article>

          </div>

        </section>

        {/* Closing Section */}
        <section className="closing-section">

          <h2>Let's make surplus food matter.</h2>

          <p>
            Small contributions can create meaningful change.
          </p>

          <a
            href="#get-started"
            className="primary-button"
            onClick={openRoleSelection}
          >
            Join MealBridge <span>→</span>
          </a>

          <a
            href="#demo"
            className="closing-demo-link"
            onClick={openDemoSelection}
          >
            Or explore the interactive demo — no signup required →
          </a>

        </section>

      </main>

      {/* Footer */}
      <footer className="footer">

        <a href="#" className="logo">
          <span className="logo-icon">M</span>
          MealBridge
        </a>

        <p>
          Connecting surplus food with people who need it.
        </p>

        <span>© 2026 MealBridge</span>

      </footer>

    </div>
  )
}

export default App