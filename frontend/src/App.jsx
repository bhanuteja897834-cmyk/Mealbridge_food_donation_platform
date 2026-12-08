
import { useState } from 'react'
import AuthPage from './AuthPage'
import ApiStatus from './ApiStatus'
import DonorDashboard from './DonorDashboard'
import NGODashboard from './NGODashboard'
import './App.css'

function App() {
  const [showAuth, setShowAuth] = useState(false)
  const [session, setSession] = useState(null)

  // Open authentication page
  function openAuth(event) {
    event.preventDefault()
    setShowAuth(true)
  }

  // Handle successful login or registration
  function handleAuthenticated(authData) {
    setSession(authData)
    setShowAuth(false)
  }

  // Show login and registration page
  if (showAuth) {
    return (
      <AuthPage
        onAuthenticated={handleAuthenticated}
        onBack={() => setShowAuth(false)}
      />
    )
  }

  // Show donor dashboard
  if (session?.user?.role === 'donor') {
    return (
      <DonorDashboard
        session={session}
        onLogout={() => setSession(null)}
      />
    )
  }

  // Show NGO dashboard
  if (session?.user?.role === 'ngo') {
    return (
      <NGODashboard
        session={session}
        onLogout={() => setSession(null)}
      />
    )
  }

  // Handle unexpected session
  if (session) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ maxWidth: '460px' }}>
          <h1>Unable to identify your account role.</h1>

          <button
            type="button"
            className="auth-submit"
            onClick={() => setSession(null)}
          >
            Logout
          </button>
        </div>
      </div>
    )
  }

  // Landing page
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
          <a href="#how-it-works">How it works</a>
          <a href="#roles">For everyone</a>

          <a
            href="http://localhost:8000/docs"
            target="_blank"
            rel="noreferrer"
          >
            API Docs
          </a>
        </div>

        <a
          href="#auth"
          className="nav-button"
          onClick={openAuth}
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
                href="#auth"
                className="primary-button"
                onClick={openAuth}
              >
                Get Started <span>→</span>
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
        <section className="how-section" id="how-it-works">

          <div className="section-heading">
            <span className="eyebrow">HOW IT WORKS</span>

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
        <section className="roles-section" id="roles">

          <div className="section-heading">
            <span className="eyebrow">BE PART OF THE CHANGE</span>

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
                href="#auth"
                className="role-link"
                onClick={openAuth}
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
                href="#auth"
                className="role-link"
                onClick={openAuth}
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
            href="#auth"
            className="primary-button"
            onClick={openAuth}
          >
            Join MealBridge <span>→</span>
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
