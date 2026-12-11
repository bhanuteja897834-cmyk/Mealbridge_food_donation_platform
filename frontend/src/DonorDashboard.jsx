
import { useState, useEffect, useCallback } from 'react'
import { apiRequest } from './api'
import DemoModeBanner from './DemoModeBanner'
import ProfilePanel from './ProfilePanel'
import './DonorDashboard.css'

function DonorDashboard({ session, onLogout }) {
  const [donations, setDonations] = useState([])

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showProfile, setShowProfile] = useState(false)

  const token = session?.token
  const userId = session?.user?.id

  const [form, setForm] = useState({
    food_name: '',
    description: '',
    quantity: '',
    unit: 'kg',
    expiry_time: '',
    pickup_location: ''
  })

  // Get only the current donor's donations
  const fetchDonations = useCallback(async () => {
    if (!token || userId == null) {
      throw new Error('Invalid session. Please log in again.')
    }

    const data = await apiRequest('/donations/', { token })

    if (!Array.isArray(data)) {
      throw new Error('Unexpected response received from the server.')
    }

    return data.filter(
      donation => String(donation.donor_id) === String(userId)
    )
  }, [token, userId])

  // Load donations when the dashboard opens
  useEffect(() => {
    let cancelled = false

    async function loadDonations() {
      try {
        const data = await fetchDonations()

        if (!cancelled) {
          setDonations(data)
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load donations.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadDonations()

    return () => {
      cancelled = true
    }
  }, [fetchDonations])

  // Refresh donations
  async function handleRefresh() {
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const data = await fetchDonations()
      setDonations(data)
    } catch (err) {
      setError(err.message || 'Unable to refresh donations.')
    } finally {
      setLoading(false)
    }
  }

  // Handle form input changes
  function handleChange(event) {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  // Create a new food donation
  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    const quantity = Number(form.quantity)
    const expiryDate = new Date(form.expiry_time)

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Quantity must be greater than zero.')
      return
    }

    if (
      !form.expiry_time ||
      Number.isNaN(expiryDate.getTime()) ||
      expiryDate <= new Date()
    ) {
      setError('Please select a valid future expiry date and time.')
      return
    }

    try {
      setSubmitting(true)

      const donationData = {
        food_name: form.food_name.trim(),
        description: form.description.trim(),
        quantity,
        unit: form.unit,
        expiry_time: expiryDate.toISOString(),
        pickup_location: form.pickup_location.trim()
      }

      await apiRequest('/donations/', {
        method: 'POST',
        token,
        body: donationData
      })

      // Clear the form
      setForm({
        food_name: '',
        description: '',
        quantity: '',
        unit: 'kg',
        expiry_time: '',
        pickup_location: ''
      })

      // Refresh the donation list
      const updatedDonations = await fetchDonations()
      setDonations(updatedDonations)

      setSuccess('Your food donation was created successfully!')
    } catch (err) {
      setError(err.message || 'Unable to create donation.')
    } finally {
      setSubmitting(false)
    }
  }

  // Delete a donation
  async function handleDelete(donationId) {
    const confirmed = window.confirm(
      'Are you sure you want to remove this donation?'
    )

    if (!confirmed) {
      return
    }

    setError('')
    setSuccess('')

    try {
      setDeletingId(donationId)

      await apiRequest(`/donations/${donationId}`, {
        method: 'DELETE',
        token
      })

      const updatedDonations = await fetchDonations()
      setDonations(updatedDonations)

      setSuccess('Donation removed successfully.')
    } catch (err) {
      setError(err.message || 'Unable to remove donation.')
    } finally {
      setDeletingId(null)
    }
  }

  // Format date and time
  function formatDate(date) {
    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Invalid date'
    }

    return parsedDate.toLocaleString()
  }

  // Available quantity for a donation
  function getAvailableQuantity(donation) {
    return Number(
      donation.available_quantity ?? donation.quantity ?? 0
    )
  }

  // Dashboard statistics
  const activeDonationCount = donations.length

  // Group available quantities by unit
  const availableByUnit = donations.reduce((totals, donation) => {
    const unit = donation.unit || 'units'
    const quantity = getAvailableQuantity(donation)

    totals[unit] = (totals[unit] || 0) + quantity

    return totals
  }, {})

  const quantitySummary =
    Object.entries(availableByUnit)
      .map(([unit, quantity]) => `${quantity.toLocaleString()} ${unit}`)
      .join(' · ') || '0'

  return (
    <div className="donor-dashboard">

      {/* Navbar */}
      <header className="dashboard-navbar">
        <a href="#" className="dashboard-logo">
          <span className="logo-icon">M</span>
          MealBridge
        </a>

        <div className="dashboard-user">
          <div className="user-info">
            <strong>{session?.user?.name || 'Donor'}</strong>
            <span>Donor Account</span>
          </div>

          <button
            type="button"
            className="profile-trigger"
            onClick={() => setShowProfile(true)}
          >
            👤 Profile
          </button>

          <button
            type="button"
            className="logout-button"
            onClick={onLogout}
          >
            Logout
          </button>
        </div>
      </header>

      <ProfilePanel
        session={session}
        isOpen={showProfile}
        onClose={() => setShowProfile(false)}
      />

      {/* Interactive Demo Banner */}
      <DemoModeBanner
        isDemo={session?.user?.is_demo}
        role={session?.user?.role}
      />

      <main className="dashboard-content">

        {/* Welcome */}
        <section className="dashboard-welcome">
          <span className="dashboard-eyebrow">
            DONOR DASHBOARD
          </span>

          <h1>
            Welcome, {session?.user?.name || 'Donor'}!
          </h1>

          <p>
            Share surplus food with people who need it.
            Your contribution can make a difference.
          </p>
        </section>

        {/* Dashboard Statistics */}
        <section className="dashboard-stats">

          <article className="stat-card">
            <div className="stat-icon">🍱</div>

            <div>
              <span>Active donations</span>
              <h2>{activeDonationCount}</h2>
            </div>
          </article>

          <article className="stat-card">
            <div className="stat-icon">📦</div>

            <div>
              <span>Available quantity</span>
              <h2 className="stat-quantity">
                {quantitySummary}
              </h2>
            </div>
          </article>

        </section>

        {/* Success and Error Messages */}
        {error && (
          <div className="dashboard-message error-message">
            {error}
          </div>
        )}

        {success && (
          <div className="dashboard-message success-message">
            {success}
          </div>
        )}

        {/* Create Donation Form */}
        <section className="dashboard-grid">

          <div className="dashboard-panel donation-form-panel">

            <div className="panel-heading">
              <h2>Share food</h2>
              <p>
                Add details about the food you want to donate.
              </p>
            </div>

            <form onSubmit={handleSubmit}>

              <div className="form-group">
                <label htmlFor="food_name">
                  Food name
                </label>

                <input
                  id="food_name"
                  name="food_name"
                  type="text"
                  placeholder="e.g. Rice Meals"
                  value={form.food_name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">
                  Description
                </label>

                <textarea
                  id="description"
                  name="description"
                  placeholder="Describe the food..."
                  value={form.description}
                  onChange={handleChange}
                  rows={3}
                  required
                />
              </div>

              <div className="form-row">

                <div className="form-group">
                  <label htmlFor="quantity">
                    Quantity
                  </label>

                  <input
                    id="quantity"
                    name="quantity"
                    type="number"
                    min="0.01"
                    step="any"
                    placeholder="50"
                    value={form.quantity}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="unit">
                    Unit
                  </label>

                  <select
                    id="unit"
                    name="unit"
                    value={form.unit}
                    onChange={handleChange}
                  >
                    <option value="kg">Kilograms (kg)</option>
                    <option value="meals">Meals</option>
                    <option value="litres">Litres</option>
                    <option value="packets">Packets</option>
                    <option value="pieces">Pieces</option>
                    <option value="portions">Portions</option>
                  </select>
                </div>

              </div>

              <div className="form-group">
                <label htmlFor="expiry_time">
                  Food expiry date and time
                </label>

                <input
                  id="expiry_time"
                  name="expiry_time"
                  type="datetime-local"
                  value={form.expiry_time}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="pickup_location">
                  Pickup location
                </label>

                <input
                  id="pickup_location"
                  name="pickup_location"
                  type="text"
                  placeholder="Enter pickup address"
                  value={form.pickup_location}
                  onChange={handleChange}
                  required
                />
              </div>

              <button
                type="submit"
                className="add-donation-button"
                disabled={submitting}
              >
                {submitting
                  ? 'Adding donation...'
                  : '+ Add Food Donation'}
              </button>

            </form>
          </div>

        </section>

        {/* Donor's Donations */}
        <section className="dashboard-panel donor-donations-panel">

          <div className="panel-heading donations-heading">
            <div>
              <h2>Your donations</h2>
              <p>
                Manage the food donations shared by you.
              </p>
            </div>

            <button
              type="button"
              className="refresh-button"
              onClick={handleRefresh}
              disabled={loading}
            >
              ↻ Refresh
            </button>
          </div>

          {loading ? (
            <p className="empty-message">
              Loading your donations...
            </p>
          ) : donations.length === 0 ? (
            <div className="empty-state">
              <div>🍃</div>

              <h3>No active donations yet</h3>

              <p>
                Your food donations will appear here after you add them.
              </p>
            </div>
          ) : (
            <div className="donation-list">

              {donations.map(donation => (
                <article
                  className="donation-item"
                  key={donation.id}
                >

                  <div className="donation-item-top">
                    <div>
                      <h3>{donation.food_name}</h3>

                      <span className="donation-status">
                        {donation.status || 'available'}
                      </span>
                    </div>
                  </div>

                  <p className="donation-description">
                    {donation.description}
                  </p>

                  <div className="donation-details">
                    <span>
                      📦 Available: {getAvailableQuantity(donation)} {donation.unit}
                    </span>

                    <span>
                      📋 Original quantity: {donation.quantity} {donation.unit}
                    </span>

                    <span>
                      ⏰ Expires: {formatDate(donation.expiry_time)}
                    </span>

                    <span>
                      📍 {donation.pickup_location}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="delete-donation-button"
                    onClick={() => handleDelete(donation.id)}
                    disabled={deletingId === donation.id}
                  >
                    {deletingId === donation.id
                      ? 'Removing...'
                      : 'Remove Donation'}
                  </button>

                </article>
              ))}

            </div>
          )}

        </section>

      </main>
    </div>
  )
}

export default DonorDashboard
