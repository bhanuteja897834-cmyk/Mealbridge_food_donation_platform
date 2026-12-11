
import { useState, useEffect, useCallback } from 'react'
import { apiRequest } from './api'
import DemoModeBanner from './DemoModeBanner'
import ProfilePanel from './ProfilePanel'
import './NGODashboard.css'

function NGODashboard({ session, onLogout }) {
  const [donations, setDonations] = useState([])
  const [requests, setRequests] = useState([])
  const [history, setHistory] = useState([])
  const [showProfile, setShowProfile] = useState(false)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [allocating, setAllocating] = useState(false)
  const [removingRequestId, setRemovingRequestId] = useState(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const token = session?.token
  const userId = session?.user?.id

  // Food request form
  const [form, setForm] = useState({
    food_name: '',
    description: '',
    quantity: '',
    unit: 'kg',
    required_by: '',
    pickup_location: ''
  })

  // =========================================
  // FETCH DASHBOARD DATA
  // =========================================

  const fetchDashboardData = useCallback(async () => {
    if (!token || userId == null) {
      throw new Error('Invalid session. Please log in again.')
    }

    const [
      donationData,
      requestData,
      historyData
    ] = await Promise.all([
      apiRequest('/donations/', { token }),
      apiRequest('/food-requests/', { token }),
      apiRequest('/allocations/history', { token })
    ])

    if (
      !Array.isArray(donationData) ||
      !Array.isArray(requestData) ||
      !Array.isArray(historyData)
    ) {
      throw new Error('Unexpected response received from the server.')
    }

    // Show only requests created by this NGO
    const myRequests = requestData.filter(
      request => String(request.ngo_id) === String(userId)
    )

    return {
      availableDonations: donationData,
      myRequests,
      allocationHistory: historyData
    }
  }, [token, userId])

  // =========================================
  // INITIAL DATA LOADING
  // =========================================

  useEffect(() => {
    let cancelled = false

    async function loadDashboard() {
      try {
        const data = await fetchDashboardData()

        if (!cancelled) {
          setDonations(data.availableDonations)
          setRequests(data.myRequests)
          setHistory(data.allocationHistory)
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load dashboard.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      cancelled = true
    }
  }, [fetchDashboardData])

  // =========================================
  // AUTOMATIC DEMO DONATION SYNC
  // =========================================

  useEffect(() => {
    // Only demo NGO accounts need automatic donation syncing.
    if (!token || session?.user?.is_demo !== true) {
      return
    }

    let cancelled = false
    let refreshing = false

    async function syncDemoDonations() {
      if (
        cancelled ||
        refreshing ||
        document.visibilityState !== 'visible'
      ) {
        return
      }

      refreshing = true

      try {
        const data = await apiRequest('/donations/', {
          token
        })

        if (!cancelled && Array.isArray(data)) {
          setDonations(data)
        }
      } catch (err) {
        // Keep the last successful donation list if a background
        // refresh fails. The manual Refresh button reports errors.
        console.error('Demo donation sync failed:', err)
      } finally {
        refreshing = false
      }
    }

    // Check for new demo donations every 10 seconds.
    const intervalId = window.setInterval(
      syncDemoDonations,
      10000
    )

    // Refresh immediately when the user returns to this tab.
    window.addEventListener('focus', syncDemoDonations)
    document.addEventListener('visibilitychange', syncDemoDonations)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      window.removeEventListener('focus', syncDemoDonations)
      document.removeEventListener('visibilitychange', syncDemoDonations)
    }
  }, [token, session?.user?.is_demo])

  // =========================================
  // REFRESH DASHBOARD
  // =========================================

  async function handleRefresh() {
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const data = await fetchDashboardData()

      setDonations(data.availableDonations)
      setRequests(data.myRequests)
      setHistory(data.allocationHistory)
    } catch (err) {
      setError(err.message || 'Unable to refresh dashboard.')
    } finally {
      setLoading(false)
    }
  }

  // =========================================
  // HANDLE FORM INPUT CHANGES
  // =========================================

  function handleChange(event) {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  // =========================================
  // CREATE FOOD REQUEST
  // =========================================

  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    // Basic validation
    if (
      !form.food_name.trim() ||
      !form.description.trim() ||
      !form.pickup_location.trim()
    ) {
      setError('Please complete all required fields.')
      return
    }

    const quantity = Number(form.quantity)
    const requiredBy = new Date(form.required_by)

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Quantity must be greater than zero.')
      return
    }

    if (
      !form.required_by ||
      Number.isNaN(requiredBy.getTime()) ||
      requiredBy <= new Date()
    ) {
      setError('Please select a valid future required-by date and time.')
      return
    }

    try {
      setSubmitting(true)

      const requestData = {
        food_name: form.food_name.trim(),
        description: form.description.trim(),
        quantity,
        unit: form.unit,
        required_by: requiredBy.toISOString(),
        pickup_location: form.pickup_location.trim()
      }

      // Send request to FastAPI
      await apiRequest('/food-requests/', {
        method: 'POST',
        token,
        body: requestData
      })

      // Clear form after successful creation
      setForm({
        food_name: '',
        description: '',
        quantity: '',
        unit: 'kg',
        required_by: '',
        pickup_location: ''
      })

      setSuccess('Your food request was created successfully!')

      // Refresh dashboard data
      try {
        const updatedData = await fetchDashboardData()

        setDonations(updatedData.availableDonations)
        setRequests(updatedData.myRequests)
        setHistory(updatedData.allocationHistory)
      } catch (refreshError) {
        setError(
          `Request created, but dashboard refresh failed: ${refreshError.message}`
        )
      }
    } catch (err) {
      setError(err.message || 'Unable to create food request.')
    } finally {
      setSubmitting(false)
    }
  }

  // =========================================
  // CANCEL FOOD REQUEST
  // =========================================

  async function handleRemoveRequest(requestId) {
    if (removingRequestId !== null) {
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to remove this food request? ' +
      'Any previous allocations will remain in your history.'
    )

    if (!confirmed) {
      return
    }

    setError('')
    setSuccess('')

    try {
      setRemovingRequestId(requestId)

      await apiRequest(`/food-requests/${requestId}`, {
        method: 'DELETE',
        token
      })

      // Remove the cancelled request from the active dashboard.
      setRequests(previous =>
        previous.filter(request => request.id !== requestId)
      )

      setSuccess('Food request cancelled successfully.')

    } catch (err) {
      setError(
        err.message || 'Unable to cancel food request.'
      )
    } finally {
      setRemovingRequestId(null)
    }
  }

  // =========================================
  // RUN GREEDY FOOD ALLOCATION
  // =========================================

  async function handleAllocation() {
    setError('')
    setSuccess('')

    if (requests.length === 0) {
      setError('You do not have any active food requests.')
      return
    }

    if (donations.length === 0) {
      setError('No available food donations to allocate.')
      return
    }

    try {
      setAllocating(true)

      // Run allocation algorithm on backend
      const result = await apiRequest('/allocations/run', {
        method: 'POST',
        token
      })

      const totalAllocated = Number(result?.total_allocated || 0)

      // Refresh donations, requests and history
      try {
        const updatedData = await fetchDashboardData()

        setDonations(updatedData.availableDonations)
        setRequests(updatedData.myRequests)
        setHistory(updatedData.allocationHistory)
      } catch (refreshError) {
        setError(
          `Allocation request completed, but dashboard refresh failed: ${refreshError.message}`
        )
        return
      }

      if (totalAllocated > 0) {
        const recordCount = result.allocations?.length || 0

        setSuccess(
          `Successfully allocated ${totalAllocated} units of food. ` +
          `${recordCount} allocation record(s) created.`
        )
      } else {
        setError(
          result?.message ||
          'No compatible donations found. No food was allocated.'
        )
      }
    } catch (err) {
      setError(err.message || 'Unable to run food allocation.')
    } finally {
      setAllocating(false)
    }
  }

  // =========================================
  // FORMAT DATE
  // =========================================

  function formatDate(date) {
    if (!date) {
      return 'Date unavailable'
    }

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Invalid date'
    }

    return parsedDate.toLocaleString()
  }

  // =========================================
  // DASHBOARD STATISTICS
  // =========================================

  const availableDonationCount = donations.length

  const activeRequestCount = requests.length

  // Group remaining quantities by unit.
  // Different units should not be added together.
  const remainingByUnit = requests.reduce((totals, request) => {
    const unit = request.unit || 'units'
    const quantity = Number(request.remaining_quantity || 0)

    totals[unit] = (totals[unit] || 0) + quantity

    return totals
  }, {})

  const remainingSummary =
    Object.entries(remainingByUnit)
      .map(([unit, quantity]) => `${quantity.toLocaleString()} ${unit}`)
      .join(' · ') || '0'

  // Group allocated quantities by unit
  const allocatedByUnit = history.reduce((totals, item) => {
    const unit = item.unit || 'units'
    const quantity = Number(item.allocated_quantity || 0)

    totals[unit] = (totals[unit] || 0) + quantity

    return totals
  }, {})

  // =========================================
  // RENDER DASHBOARD
  // =========================================

  return (
    <div className="ngo-dashboard">

      {/* =====================================
          NAVBAR
      ===================================== */}

      <header className="dashboard-navbar">

        <a href="#" className="dashboard-logo">
          <span className="logo-icon">M</span>
          MealBridge
        </a>

        <div className="dashboard-user">

          <div className="user-info">
            <strong>{session?.user?.name || 'NGO'}</strong>
            <span>NGO Account</span>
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

        {/* =====================================
            WELCOME SECTION
        ===================================== */}

        <section className="dashboard-welcome">

          <span className="dashboard-eyebrow">
            NGO DASHBOARD
          </span>

          <h1>
            Welcome, {session?.user?.name || 'NGO'}!
          </h1>

          <p>
            Find available food, submit requests and help your
            community get the food it needs.
          </p>

        </section>

        {/* =====================================
            DASHBOARD STATISTICS
        ===================================== */}

        <section className="dashboard-stats">

          <article className="stat-card">

            <div className="stat-icon">🍱</div>

            <div>
              <span>Available donations</span>
              <h2>{availableDonationCount}</h2>
            </div>

          </article>

          <article className="stat-card">

            <div className="stat-icon">📋</div>

            <div>
              <span>Active requests</span>
              <h2>{activeRequestCount}</h2>
            </div>

          </article>

          <article className="stat-card">

            <div className="stat-icon">📦</div>

            <div>
              <span>Quantity remaining</span>
              <h2 className="stat-quantity">
                {remainingSummary}
              </h2>
            </div>

          </article>

        </section>

        {/* =====================================
            SUCCESS AND ERROR MESSAGES
        ===================================== */}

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

        {/* =====================================
            CREATE REQUEST AND AVAILABLE FOOD
        ===================================== */}

        <section className="dashboard-grid">

          {/* CREATE FOOD REQUEST */}

          <div className="dashboard-panel request-form-panel">

            <div className="panel-heading">
              <h2>Create a food request</h2>

              <p>
                Tell donors what food your organization needs.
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
                  placeholder="Describe your food requirement..."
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

                <label htmlFor="required_by">
                  Required by date and time
                </label>

                <input
                  id="required_by"
                  name="required_by"
                  type="datetime-local"
                  value={form.required_by}
                  onChange={handleChange}
                  required
                />

              </div>

              <div className="form-group">

                <label htmlFor="pickup_location">
                  Preferred pickup location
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
                  ? 'Creating request...'
                  : '+ Create Food Request'}
              </button>

            </form>

          </div>

          {/* AVAILABLE FOOD */}

          <div className="dashboard-panel donations-panel">

            <div className="panel-heading donations-heading">

              <div>
                <h2>Available food</h2>

                <p>
                  Food shared by donors.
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
                Loading available food...
              </p>
            ) : donations.length === 0 ? (

              <div className="empty-state">
                <div>🍃</div>

                <h3>No available food right now</h3>

                <p>
                  Check again later for new donations.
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
                        📦 {donation.available_quantity} {donation.unit} available
                      </span>

                      <span>
                        ⏰ Expires: {formatDate(donation.expiry_time)}
                      </span>

                      <span>
                        📍 {donation.pickup_location}
                      </span>

                    </div>

                  </article>
                ))}

              </div>

            )}

          </div>

        </section>

        {/* =====================================
            NGO FOOD REQUESTS
        ===================================== */}

        <section className="dashboard-panel ngo-requests-panel">

          <div className="panel-heading">

            <h2>Your food requests</h2>

            <p>
              Track the food requirements submitted by your organization.
            </p>

          </div>

          {loading ? (

            <p className="empty-message">
              Loading your requests...
            </p>

          ) : requests.length === 0 ? (

            <div className="empty-state">
              <div>📋</div>

              <h3>No active requests</h3>

              <p>
                Your open and partially fulfilled requests
                will appear here.
              </p>
            </div>

          ) : (

            <div className="donation-list">

              {requests.map(request => (
                <article
                  className="donation-item"
                  key={request.id}
                >

                  <div className="donation-item-top">

                    <div>
                      <h3>{request.food_name}</h3>

                      <span className="donation-status">
                        {request.status}
                      </span>
                    </div>

                  </div>

                  <p className="donation-description">
                    {request.description}
                  </p>

                  <div className="donation-details">

                    <span>
                      📦 Requested: {request.quantity} {request.unit}
                    </span>

                    <span>
                      📋 Remaining: {request.remaining_quantity} {request.unit}
                    </span>

                    <span>
                      ⏰ Required by: {formatDate(request.required_by)}
                    </span>

                    <span>
                      📍 {request.pickup_location}
                    </span>

                  </div>

                  {/* Cancel Request */}
                  <div className="request-actions">
                    <button
                      type="button"
                      className="remove-request-button"
                      onClick={() => handleRemoveRequest(request.id)}
                      disabled={removingRequestId !== null}
                    >
                      {removingRequestId === request.id
                        ? 'Removing...'
                        : '✕ Remove request'}
                    </button>
                  </div>

                </article>
              ))}

            </div>

          )}

        </section>

        {/* =====================================
            ALLOCATION HISTORY
        ===================================== */}

        <section
          id="allocation-history"
          className="dashboard-panel ngo-requests-panel allocation-history-section"
        >

          <div className="panel-heading donations-heading">

            <div>

              <span className="dashboard-eyebrow">
                YOUR FOOD RECORDS
              </span>

              <h2>Allocation History</h2>

              <p>
                View all food allocated to your organization.
              </p>

            </div>

            <span className="donation-status">
              {history.length} records
            </span>

          </div>

          {/* TOTAL QUANTITY RECEIVED */}

          <div className="allocation-summary">

            <h3>Total quantity received</h3>

            {Object.keys(allocatedByUnit).length === 0 ? (

              <p>No allocations recorded yet.</p>

            ) : (

              <div className="allocation-summary-values">

                {Object.entries(allocatedByUnit).map(
                  ([unit, quantity]) => (

                    <div
                      className="allocation-summary-item"
                      key={unit}
                    >

                      <strong>
                        {quantity.toLocaleString()}
                      </strong>

                      <span>{unit}</span>

                    </div>

                  )
                )}

              </div>

            )}

          </div>

          {/* ALLOCATION RECORDS */}

          {loading ? (

            <p className="empty-message">
              Loading allocation history...
            </p>

          ) : history.length === 0 ? (

            <div className="empty-state">
              <div>🗂️</div>

              <h3>No allocation history yet</h3>

              <p>
                Once food is allocated to your requests,
                the records will appear here.
              </p>
            </div>

          ) : (

            <div className="donation-list">

              {history.map(item => (
                <article
                  className="donation-item allocation-history-item"
                  key={item.id}
                >

                  <div className="donation-item-top">

                    <div>
                      <h3>{item.food_name}</h3>

                      <span className="donation-status">
                        Allocated
                      </span>
                    </div>

                    <strong className="allocated-quantity">
                      {item.allocated_quantity} {item.unit}
                    </strong>

                  </div>

                  <div className="donation-details">

                    <span>
                      🏪 Donor: {item.donor_name}
                    </span>

                    <span>
                      📍 Pickup: {item.pickup_location}
                    </span>

                    <span>
                      🧾 Donation ID: {item.donation_id}
                    </span>

                    <span>
                      📋 Request ID: {item.request_id}
                    </span>

                    <span>
                      🕒 Allocated: {formatDate(item.created_at)}
                    </span>

                  </div>

                </article>
              ))}

            </div>

          )}

        </section>

        {/* =====================================
            FOOD ALLOCATION
        ===================================== */}

        <section className="allocation-panel">

          <div>

            <span className="dashboard-eyebrow">
              FOOD ALLOCATION
            </span>

            <h2>Ready to match food?</h2>

            <p>
              Run the greedy allocation algorithm to match
              available donations with your organization's
              active requests.
            </p>

          </div>

          <button
            type="button"
            className="allocation-button"
            onClick={handleAllocation}
            disabled={
              allocating ||
              loading ||
              requests.length === 0 ||
              donations.length === 0
            }
          >
            {allocating
              ? 'Running allocation...'
              : 'Run Food Allocation →'}
          </button>

        </section>

      </main>

    </div>
  )
}

export default NGODashboard
