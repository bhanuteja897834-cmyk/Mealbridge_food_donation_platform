
import { useState, useEffect, useCallback } from 'react'
import { apiRequest } from './api'
import DemoModeBanner from './DemoModeBanner'
import ProfilePanel from './ProfilePanel'
import './DonorDashboard.css'

const MAX_FOOD_ITEMS = 10

function createEmptyFoodItem() {
  return {
    food_name: '',
    description: '',
    quantity: '',
    unit: 'kg'
  }
}

function isFoodItemComplete(item) {
  const foodName = typeof item.food_name === 'string'
    ? item.food_name.trim()
    : ''
  const description = typeof item.description === 'string'
    ? item.description.trim()
    : ''
  const quantity = Number(item.quantity)
  const validUnits = ['kg', 'litres', 'packets', 'pieces']

  return (
    foodName.length >= 2 &&
    description.length > 0 &&
    Number.isInteger(quantity) &&
    quantity > 0 &&
    validUnits.includes(item.unit)
  )
}

const RECORDS_PAGE_SIZE = 4

function DonorDashboard({ session, onLogout }) {
  const [donations, setDonations] = useState([])

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showProfile, setShowProfile] = useState(false)

  const [donationSearch, setDonationSearch] = useState('')
  const [donationUnitFilter, setDonationUnitFilter] = useState('all')
  const [donationExpiryFilter, setDonationExpiryFilter] = useState('all')
  const [filterNow, setFilterNow] = useState(null)

  // Keep expiry filters time-aware without reading the clock during render.
  useEffect(() => {
    const updateFilterTime = () => setFilterNow(Date.now())

    updateFilterTime()
    const intervalId = window.setInterval(updateFilterTime, 60000)

    return () => window.clearInterval(intervalId)
  }, [])

  const [donationSort, setDonationSort] = useState('expiry')
  const [donationPage, setDonationPage] = useState(1)

  const token = session?.token
  const userId = session?.user?.id

  const [activeItemIndex, setActiveItemIndex] = useState(0)

  const [form, setForm] = useState({
    items: [createEmptyFoodItem()],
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

  function handleItemChange(index, field, value) {
    setForm(previous => ({
      ...previous,
      items: previous.items.map((item, itemIndex) => (
        itemIndex === index ? { ...item, [field]: value } : item
      ))
    }))
  }

  function handleAddItem() {
    if (form.items.length >= MAX_FOOD_ITEMS) return

    if (!form.items.every(isFoodItemComplete)) {
      setError('Complete the current food item before adding another.')
      return
    }

    setError('')
    setActiveItemIndex(form.items.length)
    setForm(previous => ({
      ...previous,
      items: [...previous.items, createEmptyFoodItem()]
    }))
  }

  function handleRemoveItem(index) {
    if (form.items.length <= 1) return

    setForm(previous => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index)
    }))

    setActiveItemIndex(previous => {
      if (previous === null) return null
      if (previous === index) return Math.max(0, index - 1)
      if (previous > index) return previous - 1
      return previous
    })
  }

  // Create one or more donations with a shared expiry time and pickup location.
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!form.pickup_location.trim()) {
      setError('Please enter a pickup location.')
      return
    }

    const invalidItemIndex = form.items.findIndex(item => (
      !item.food_name.trim() ||
      !item.description.trim() ||
      !Number.isInteger(Number(item.quantity)) ||
      Number(item.quantity) <= 0
    ))

    if (invalidItemIndex !== -1) {
      setError(`Please check the name, description and whole-number quantity for food item ${invalidItemIndex + 1}.`)
      return
    }

    const expiryDate = new Date(form.expiry_time)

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

      const payload = {
        items: form.items.map(item => ({
          food_name: item.food_name.trim(),
          description: item.description.trim(),
          quantity: Number(item.quantity),
          unit: item.unit
        })),
        expiry_time: expiryDate.toISOString(),
        pickup_location: form.pickup_location.trim()
      }

      const createdDonations = await apiRequest('/donations/batch', {
        method: 'POST',
        token,
        body: payload
      })

      setForm({
        items: [createEmptyFoodItem()],
        expiry_time: '',
        pickup_location: ''
      })
      setActiveItemIndex(0)

      const updatedDonations = await fetchDonations()
      setDonations(updatedDonations)

      const createdCount = Array.isArray(createdDonations)
        ? createdDonations.length
        : payload.items.length

      setSuccess(`${createdCount} food donation${createdCount === 1 ? '' : 's'} created successfully!`)
    } catch (err) {
      setError(err.message || 'Unable to create food donations.')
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

  // Search, filter and paginate the donor's active donations.
  const donationSearchText = donationSearch.trim().toLowerCase()
  const donationUnitOptions = [...new Set(
    donations.map(donation => donation.unit).filter(Boolean)
  )].sort()

  const filteredDonations = donations
    .filter(donation => {
      const matchesSearch = !donationSearchText || [
        donation.food_name,
        donation.description,
        donation.pickup_location,
        donation.unit
      ].some(value => String(value || '').toLowerCase().includes(donationSearchText))

      const matchesUnit = donationUnitFilter === 'all' || donation.unit === donationUnitFilter
      const expiryTime = new Date(donation.expiry_time).getTime()
      const hoursFromNow = 24 * 60 * 60 * 1000
      const matchesExpiry = donationExpiryFilter === 'all' || (
        Number.isFinite(expiryTime) &&
        filterNow !== null &&
        expiryTime > filterNow &&
        expiryTime <= filterNow + (donationExpiryFilter === '24h' ? hoursFromNow : 3 * hoursFromNow)
      )

      return matchesSearch && matchesUnit && matchesExpiry
    })
    .sort((a, b) => {
      const aTime = new Date(donationSort === 'newest' ? a.created_at : a.expiry_time).getTime()
      const bTime = new Date(donationSort === 'newest' ? b.created_at : b.expiry_time).getTime()
      return donationSort === 'newest' ? bTime - aTime : aTime - bTime
    })

  const donationPageCount = Math.max(1, Math.ceil(filteredDonations.length / RECORDS_PAGE_SIZE))
  const currentDonationPage = Math.min(donationPage, donationPageCount)
  const visibleDonations = filteredDonations.slice(
    (currentDonationPage - 1) * RECORDS_PAGE_SIZE,
    currentDonationPage * RECORDS_PAGE_SIZE
  )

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
              <h2>Donate Food</h2>
              <p>
                Add details about the food you want to donate.
              </p>
            </div>

            <form onSubmit={handleSubmit}>

              <div className="food-items-toolbar">
                <div>
                  <strong>Food items</strong>
                  <span>{form.items.length} of {MAX_FOOD_ITEMS}</span>
                </div>
                <button
                  type="button"
                  className="add-food-item-button"
                  onClick={handleAddItem}
                  disabled={
                    submitting ||
                    form.items.length >= MAX_FOOD_ITEMS ||
                    !form.items.every(isFoodItemComplete)
                  }
                  title={
                    form.items.every(isFoodItemComplete)
                      ? 'Add another food item'
                      : 'Complete the current food item first'
                  }
                >
                  + Add another item
                </button>
              </div>

              <p className="food-items-hint" aria-live="polite">
                {form.items.length >= MAX_FOOD_ITEMS
                  ? `Maximum of ${MAX_FOOD_ITEMS} food items reached.`
                  : form.items.every(isFoodItemComplete)
                    ? 'All current items are complete. You can add another item.'
                    : 'Complete the current food item name, description and quantity to add another.'}
              </p>

              <div className="food-items-grid">
                {form.items.map((item, index) => (
                  <section
                    className={`food-item-card ${activeItemIndex === index ? 'is-expanded' : 'is-collapsed'}`}
                    key={index}
                  >
                    {activeItemIndex === index ? (
                      <>
                        <div className="food-item-card-header">
                          <h3>Food item {index + 1}</h3>
                          <div className="food-item-header-actions">
                            <button
                              type="button"
                              className="done-food-item-button"
                              onClick={() => setActiveItemIndex(null)}
                              disabled={submitting || !isFoodItemComplete(item)}
                            >
                              Done
                            </button>
                            {form.items.length > 1 && (
                              <button
                                type="button"
                                className="remove-food-item-button"
                                onClick={() => handleRemoveItem(index)}
                                disabled={submitting}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="form-group">
                          <label htmlFor={`donation-food-name-${index}`}>Food name</label>
                          <input
                            id={`donation-food-name-${index}`}
                            type="text"
                            placeholder="e.g. Rice, Vegetables"
                            value={item.food_name}
                            onChange={event => handleItemChange(index, 'food_name', event.target.value)}
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label htmlFor={`donation-description-${index}`}>Description</label>
                          <textarea
                            id={`donation-description-${index}`}
                            placeholder="Describe the food..."
                            value={item.description}
                            onChange={event => handleItemChange(index, 'description', event.target.value)}
                            rows={3}
                            required
                          />
                        </div>

                        <div className="form-row">
                          <div className="form-group">
                            <label htmlFor={`donation-quantity-${index}`}>Quantity</label>
                            <input
                              id={`donation-quantity-${index}`}
                              type="number"
                              min="1"
                              step="1"
                              placeholder="50"
                              value={item.quantity}
                              onChange={event => handleItemChange(index, 'quantity', event.target.value)}
                              required
                            />
                          </div>

                          <div className="form-group">
                            <label htmlFor={`donation-unit-${index}`}>Unit</label>
                            <select
                              id={`donation-unit-${index}`}
                              value={item.unit}
                              onChange={event => handleItemChange(index, 'unit', event.target.value)}
                            >
                              <option value="kg">Kilograms (kg)</option>
                              <option value="litres">Litres</option>
                              <option value="packets">Packets</option>
                              <option value="pieces">Pieces</option>
                            </select>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="food-item-summary">
                        <div className="food-item-summary-content">
                          <span className="food-item-kicker">Food item {index + 1}</span>
                          <h3>{item.food_name.trim() || 'Untitled food item'}</h3>
                          <p>{item.description.trim() || 'No description added yet.'}</p>
                          <span className="food-item-summary-meta">
                            {item.quantity ? `${Number(item.quantity).toLocaleString()} ${item.unit}` : 'Quantity not set'}
                          </span>
                        </div>
                        <div className="food-item-summary-actions">
                          <button
                            type="button"
                            className="edit-food-item-button"
                            onClick={() => setActiveItemIndex(index)}
                            disabled={submitting}
                          >
                            Edit
                          </button>
                          {form.items.length > 1 && (
                            <button
                              type="button"
                              className="remove-food-item-button"
                              onClick={() => handleRemoveItem(index)}
                              disabled={submitting}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                ))}
              </div>

              <div className="form-group">
                <label htmlFor="expiry_time">Food expiry date and time (shared by all items)</label>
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
                <label htmlFor="pickup_location">Pickup location (shared by all items)</label>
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
                  ? 'Creating donations...'
                  : `Donate ${form.items.length} Food Item${form.items.length === 1 ? '' : 's'}`}
              </button>

            </form>
          </div>

        </section>

        {/* Donor's Donations */}
        <section className="dashboard-panel donor-donations-panel">

          <div className="panel-heading donations-heading">
            <div>
              <h2>Your donations</h2>
              <p>Search and manage the food donations shared by you.</p>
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
            <p className="empty-message">Loading your donations...</p>
          ) : donations.length === 0 ? (
            <div className="empty-state">
              <div>🍃</div>
              <h3>No active donations yet</h3>
              <p>Your food donations will appear here after you add them.</p>
            </div>
          ) : (
            <>
              <div className="records-toolbar">
                <label className="records-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    placeholder="Search food, description or pickup location"
                    aria-label="Search donations"
                    value={donationSearch}
                    onChange={event => {
                      setDonationSearch(event.target.value)
                      setDonationPage(1)
                    }}
                  />
                </label>

                <div className="records-filters">
                  <select
                    aria-label="Filter donations by unit"
                    value={donationUnitFilter}
                    onChange={event => {
                      setDonationUnitFilter(event.target.value)
                      setDonationPage(1)
                    }}
                  >
                    <option value="all">All units</option>
                    {donationUnitOptions.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                  </select>

                  <select
                    aria-label="Filter donations by expiry"
                    value={donationExpiryFilter}
                    onChange={event => {
                      setDonationExpiryFilter(event.target.value)
                      setDonationPage(1)
                    }}
                  >
                    <option value="all">Any expiry</option>
                    <option value="24h">Expiring within 24 hours</option>
                    <option value="3d">Expiring within 3 days</option>
                  </select>

                  <select
                    aria-label="Sort donations"
                    value={donationSort}
                    onChange={event => {
                      setDonationSort(event.target.value)
                      setDonationPage(1)
                    }}
                  >
                    <option value="expiry">Soonest expiry</option>
                    <option value="newest">Recently added</option>
                  </select>
                </div>
              </div>

              <div className="records-result-count" aria-live="polite">
                {filteredDonations.length} donation{filteredDonations.length === 1 ? '' : 's'} found
              </div>

              {filteredDonations.length === 0 ? (
                <div className="records-empty-state">
                  <span>🔎</span>
                  <strong>No donations match these filters.</strong>
                  <button
                    type="button"
                    onClick={() => {
                      setDonationSearch('')
                      setDonationUnitFilter('all')
                      setDonationExpiryFilter('all')
                      setDonationSort('expiry')
                      setDonationPage(1)
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="donation-list compact-record-grid">
                    {visibleDonations.map(donation => (
                      <article className="donation-item compact-record-card" key={donation.id}>
                        <div className="donation-item-top">
                          <div>
                            <h3>{donation.food_name}</h3>
                            <span className="donation-status">{donation.status || 'available'}</span>
                          </div>
                          <strong className="record-quantity">
                            {getAvailableQuantity(donation)} {donation.unit}
                          </strong>
                        </div>

                        <p className="donation-description">{donation.description}</p>

                        <div className="donation-details compact-record-details">
                          <span>📦 Original: {donation.quantity} {donation.unit}</span>
                          <span>⏰ Expires: {formatDate(donation.expiry_time)}</span>
                          <span className="record-location">📍 {donation.pickup_location}</span>
                        </div>

                        <button
                          type="button"
                          className="delete-donation-button"
                          onClick={() => handleDelete(donation.id)}
                          disabled={deletingId === donation.id}
                        >
                          {deletingId === donation.id ? 'Removing...' : 'Remove Donation'}
                        </button>
                      </article>
                    ))}
                  </div>

                  <div className="records-pagination">
                    <span>
                      Showing {(currentDonationPage - 1) * RECORDS_PAGE_SIZE + 1}–{Math.min(currentDonationPage * RECORDS_PAGE_SIZE, filteredDonations.length)} of {filteredDonations.length}
                    </span>
                    <div>
                      <button type="button" onClick={() => setDonationPage(page => Math.max(1, page - 1))} disabled={currentDonationPage <= 1}>Previous</button>
                      <span>Page {currentDonationPage} of {donationPageCount}</span>
                      <button type="button" onClick={() => setDonationPage(page => Math.min(donationPageCount, page + 1))} disabled={currentDonationPage >= donationPageCount}>Next</button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </section>

      </main>
    </div>
  )
}

export default DonorDashboard
