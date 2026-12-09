
import './RoleSelection.css'

function RoleSelection({ onSelectRole, onBack }) {
  const roles = [
    {
      id: 'donor',
      icon: '🍱',
      title: 'Food Donor',
      description:
        'Share surplus food, manage donations and help reduce food waste.',
      action: 'Continue as Donor'
    },
    {
      id: 'ngo',
      icon: '💚',
      title: 'NGO',
      description:
        'Submit food requirements, discover donations and receive food.',
      action: 'Continue as NGO'
    },
    {
      id: 'admin',
      icon: '🛡️',
      title: 'Administrator',
      description:
        'Monitor users, donations, requests and allocation activity.',
      action: 'Admin Sign In'
    }
  ]

  return (
    <div className="role-selection-page">
      <div className="role-selection-container">

        <button
          type="button"
          className="role-back-button"
          onClick={onBack}
        >
          ← Back to home
        </button>

        <header className="role-selection-heading">
          <a href="#" className="role-selection-logo">
            <span className="role-logo-icon">M</span>
            MealBridge
          </a>

          <span className="role-eyebrow">
            GET STARTED
          </span>

          <h1>Choose your role</h1>

          <p>
            Select how you want to use MealBridge.
            We'll take you to the appropriate account page.
          </p>
        </header>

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
                onClick={() => onSelectRole(role.id)}
              >
                {role.action}
                <span>→</span>
              </button>

            </article>
          ))}

        </div>

        <footer className="role-selection-footer">
          Connecting surplus food with people who need it.
        </footer>

      </div>
    </div>
  )
}

export default RoleSelection
