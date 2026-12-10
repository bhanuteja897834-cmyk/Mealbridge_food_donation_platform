import './RoleSelection.css'

function DemoRoleSelection({
  onSelectDemoRole,
  onBack,
  loadingRole,
  error
}) {
  const roles = [
    {
      id: 'donor',
      icon: '🍱',
      title: 'Food Donor',
      description:
        'Create and manage food donations. See how donors share surplus food.',
      action: 'Explore as Donor'
    },
    {
      id: 'ngo',
      icon: '💚',
      title: 'NGO',
      description:
        'Create food requests, run the greedy allocation algorithm and view history.',
      action: 'Explore as NGO'
    },
    {
      id: 'admin',
      icon: '🛡️',
      title: 'Administrator',
      description:
        'Monitor demo users, donations, food requests and allocation activity.',
      action: 'Explore as Admin'
    }
  ]

  return (
    <div className="role-selection-page">
      <div className="role-selection-container">

        <button
          type="button"
          className="role-back-button"
          onClick={onBack}
          disabled={Boolean(loadingRole)}
        >
          ← Back to home
        </button>

        <header className="role-selection-heading">

          <a href="/" className="role-selection-logo">
            <span className="role-logo-icon">M</span>
            MealBridge
          </a>

          <span className="role-eyebrow">
            INTERACTIVE DEMO
          </span>

          <h1>Explore MealBridge</h1>

          <p>
            Choose a demo account and explore the actual
            MealBridge features without entering an email
            address or password.
          </p>

        </header>

        <div className="demo-selection-note">
          <span>✦</span>
          Demo mode uses separate sample data. You can
          create donations, submit requests and test allocation.
        </div>

        {error && (
          <div className="demo-selection-error" role="alert">
            {error}
          </div>
        )}

        <div className="role-selection-grid">

          {roles.map(role => (
            <article
              key={role.id}
              className={`role-selection-card ${role.id}-selection-card`}
            >

              <div className="role-selection-icon">
                {role.icon}
              </div>

              <h2>{role.title}</h2>

              <p>{role.description}</p>

              <button
                type="button"
                className="role-selection-button"
                disabled={Boolean(loadingRole)}
                onClick={() => onSelectDemoRole(role.id)}
              >
                {loadingRole === role.id
                  ? 'Connecting...'
                  : role.action}

                {!loadingRole && <span>→</span>}
              </button>

            </article>
          ))}

        </div>

        <footer className="role-selection-footer">
          Your demo actions stay separate from normal MealBridge accounts.
        </footer>

      </div>
    </div>
  )
}

export default DemoRoleSelection