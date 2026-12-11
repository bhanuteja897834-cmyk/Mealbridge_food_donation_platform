
import { useState } from 'react'
import { apiRequest } from './api'
import './ProfilePanel.css'

function ProfilePanel({ session, isOpen, onClose }) {
  const user = session?.user
  const token = session?.token
  const isDemo = user?.is_demo === true

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  if (!isOpen) {
    return null
  }

  const roleNames = {
    donor: 'Food Donor',
    ngo: 'NGO',
    admin: 'Administrator'
  }

  function formatDate(value) {
    if (!value) return 'Not available'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
      return 'Not available'
    }

    return date.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  }

  function handleClose() {
    if (submitting) return

    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setSuccess('')

    onClose()
  }

  async function handlePasswordChange(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Please complete all password fields.')
      return
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      setError('New password must contain 8 to 128 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    try {
      setSubmitting(true)

      const result = await apiRequest('/users/change-password', {
        method: 'POST',
        token,
        body: {
          current_password: currentPassword,
          new_password: newPassword
        }
      })

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      setSuccess(
        result?.message || 'Password changed successfully.'
      )
    } catch (err) {
      setError(err.message || 'Unable to change password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="profile-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose()
        }
      }}
    >
      <section
        className="profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
      >
        <header className="profile-modal-header">
          <div>
            <span className="profile-eyebrow">
              ACCOUNT SETTINGS
            </span>

            <h2 id="profile-title">My Profile</h2>

            <p>View your account information and manage security.</p>
          </div>

          <button
            type="button"
            className="profile-close-button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close profile"
          >
            ×
          </button>
        </header>

        <div className="profile-identity">
          <div className="profile-avatar">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </div>

          <div className="profile-identity-info">
            <h3>{user?.name || 'User'}</h3>
            <span>{roleNames[user?.role] || user?.role}</span>
          </div>

          {isDemo && (
            <span className="profile-demo-badge">
              DEMO
            </span>
          )}
        </div>

        <section className="profile-details">
          <h3>Account Information</h3>

          <div className="profile-details-grid">
            <div className="profile-detail-item">
              <span>Full Name</span>
              <strong>{user?.name || 'Not available'}</strong>
            </div>

            <div className="profile-detail-item">
              <span>Email Address</span>
              <strong>{user?.email || 'Not available'}</strong>
            </div>

            <div className="profile-detail-item">
              <span>Account Role</span>
              <strong>{roleNames[user?.role] || user?.role}</strong>
            </div>

            <div className="profile-detail-item">
              <span>Account ID</span>
              <strong>#{user?.id ?? '—'}</strong>
            </div>

            <div className="profile-detail-item">
              <span>Member Since</span>
              <strong>{formatDate(user?.created_at)}</strong>
            </div>

            <div className="profile-detail-item">
              <span>Account Type</span>
              <strong>{isDemo ? 'Demo Account' : 'Regular Account'}</strong>
            </div>
          </div>
        </section>

        <section className="profile-password-section">
          <div className="profile-section-heading">
            <h3>Change Password</h3>
            <p>Use a password you do not use elsewhere.</p>
          </div>

          {isDemo ? (
            <div className="profile-demo-note">
              Password changes are disabled for shared demo accounts.
              You can still explore the profile information.
            </div>
          ) : (
            <form
              className="profile-password-form"
              onSubmit={handlePasswordChange}
            >
              <div className="profile-form-group">
                <label htmlFor="profile-current-password">
                  Current Password
                </label>

                <input
                  id="profile-current-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  maxLength={128}
                  required
                />
              </div>

              <div className="profile-form-group">
                <label htmlFor="profile-new-password">
                  New Password
                </label>

                <input
                  id="profile-new-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  minLength={8}
                  maxLength={128}
                  required
                />

                <small>Use at least 8 characters.</small>
              </div>

              <div className="profile-form-group">
                <label htmlFor="profile-confirm-password">
                  Confirm New Password
                </label>

                <input
                  id="profile-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  maxLength={128}
                  required
                />
              </div>

              {error && (
                <div className="profile-message profile-error" role="alert">
                  {error}
                </div>
              )}

              {success && (
                <div className="profile-message profile-success" role="status">
                  {success}
                </div>
              )}

              <button
                type="submit"
                className="profile-update-button"
                disabled={submitting}
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          )}
        </section>
      </section>
    </div>
  )
}

export default ProfilePanel
