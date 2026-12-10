import './DemoModeBanner.css'

function DemoModeBanner({
  isDemo,
  role,
  onResetDemo,
  isResetting = false,
  resetMessage = ''
}) {
  if (!isDemo) {
    return null
  }

  const roleNames = {
    donor: 'Food Donor',
    ngo: 'NGO',
    admin: 'Administrator'
  }

  return (
    <section
      className="demo-mode-banner"
      aria-label="Interactive demo mode"
    >
      <div className="demo-mode-content">

        <div className="demo-mode-icon">
          ✦
        </div>

        <div className="demo-mode-text">

          <span className="demo-mode-label">
            INTERACTIVE DEMO MODE
          </span>

          <strong>
            You're exploring as a Demo {roleNames[role] || 'User'}.
          </strong>

          <p>
            You can test the features using sample data.
            Your changes stay separate from normal MealBridge accounts.
          </p>

          {resetMessage && (
            <span
              className="demo-reset-success"
              role="status"
            >
              ✓ {resetMessage}
            </span>
          )}

        </div>

      </div>

      {role === 'admin' && onResetDemo && (
        <button
          type="button"
          className="demo-reset-button"
          onClick={onResetDemo}
          disabled={isResetting}
        >
          {isResetting
            ? 'Resetting...'
            : '↻ Reset Demo Data'}
        </button>
      )}

    </section>
  )
}

export default DemoModeBanner