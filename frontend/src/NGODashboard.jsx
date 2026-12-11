
import { useState, useEffect, useCallback } from 'react'
import { apiRequest } from './api'
import DemoModeBanner from './DemoModeBanner'
import ProfilePanel from './ProfilePanel'
import './NGODashboard.css'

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

function NGODashboard({ session, onLogout }) {
  const [donations, setDonations] = useState([])
  const [requests, setRequests] = useState([])
  const [history, setHistory] = useState([])
  const [showProfile, setShowProfile] = useState(false)

  const [availableSearch, setAvailableSearch] = useState('')
  const [availableUnitFilter, setAvailableUnitFilter] = useState('all')
  const [availableExpiryFilter, setAvailableExpiryFilter] = useState('all')
  const [filterNow, setFilterNow] = useState(null)

  // Keep expiry filters time-aware without reading the clock during render.
  useEffect(() => {
    const updateFilterTime = () => setFilterNow(Date.now())

    updateFilterTime()
    const intervalId = window.setInterval(updateFilterTime, 60000)

    return () => window.clearInterval(intervalId)
  }, [])

  const [availablePage, setAvailablePage] = useState(1)

  const [activeActivityTab, setActiveActivityTab] = useState('requests')
  const [requestSearch, setRequestSearch] = useState('')
  const [requestStatusFilter, setRequestStatusFilter] = useState('all')
  const [requestUnitFilter, setRequestUnitFilter] = useState('all')
  const [requestPage, setRequestPage] = useState(1)

  const [historySearch, setHistorySearch] = useState('')
  const [historyUnitFilter, setHistoryUnitFilter] = useState('all')
  const [historySort, setHistorySort] = useState('newest')
  const [historyPage, setHistoryPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [allocating, setAllocating] = useState(false)
  const [removingRequestId, setRemovingRequestId] = useState(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const token = session?.token
  const userId = session?.user?.id

  // Food request form
  const [activeItemIndex, setActiveItemIndex] = useState(0)

  const [form, setForm] = useState({
    items: [createEmptyFoodItem()],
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

  // Create multiple requests that share one required-by time and pickup location.
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!form.pickup_location.trim()) {
      setError('Please enter a preferred pickup location.')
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

    const requiredBy = new Date(form.required_by)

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

      const payload = {
        items: form.items.map(item => ({
          food_name: item.food_name.trim(),
          description: item.description.trim(),
          quantity: Number(item.quantity),
          unit: item.unit
        })),
        required_by: requiredBy.toISOString(),
        pickup_location: form.pickup_location.trim()
      }

      const createdRequests = await apiRequest('/food-requests/batch', {
        method: 'POST',
        token,
        body: payload
      })

      setForm({
        items: [createEmptyFoodItem()],
        required_by: '',
        pickup_location: ''
      })
      setActiveItemIndex(0)

      const createdCount = Array.isArray(createdRequests)
        ? createdRequests.length
        : payload.items.length

      setSuccess(`${createdCount} food request${createdCount === 1 ? '' : 's'} created successfully!`)

      try {
        const updatedData = await fetchDashboardData()
        setDonations(updatedData.availableDonations)
        setRequests(updatedData.myRequests)
        setHistory(updatedData.allocationHistory)
      } catch (refreshError) {
        setError(`Requests created, but dashboard refresh failed: ${refreshError.message}`)
      }
    } catch (err) {
      setError(err.message || 'Unable to create food requests.')
    } finally {
      setSubmitting(false)
    }
  }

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

  // Available-food search, filters and pagination.
  const availableSearchText = availableSearch.trim().toLowerCase()
  const availableUnitOptions = [...new Set(
    donations.map(donation => donation.unit).filter(Boolean)
  )].sort()
  const filteredAvailableFood = donations
    .filter(donation => {
      const matchesSearch = !availableSearchText || [
        donation.food_name,
        donation.description,
        donation.pickup_location,
        donation.unit
      ].some(value => String(value || '').toLowerCase().includes(availableSearchText))
      const matchesUnit = availableUnitFilter === 'all' || donation.unit === availableUnitFilter
      const expiryTime = new Date(donation.expiry_time).getTime()
      const oneDay = 24 * 60 * 60 * 1000
      const matchesExpiry = availableExpiryFilter === 'all' || (
        Number.isFinite(expiryTime) &&
        filterNow !== null &&
        expiryTime > filterNow &&
        expiryTime <= filterNow + (availableExpiryFilter === '24h' ? oneDay : 3 * oneDay)
      )
      return matchesSearch && matchesUnit && matchesExpiry
    })
    .sort((a, b) => new Date(a.expiry_time).getTime() - new Date(b.expiry_time).getTime())
  const availablePageCount = Math.max(1, Math.ceil(filteredAvailableFood.length / RECORDS_PAGE_SIZE))
  const currentAvailablePage = Math.min(availablePage, availablePageCount)
  const visibleAvailableFood = filteredAvailableFood.slice(
    (currentAvailablePage - 1) * RECORDS_PAGE_SIZE,
    currentAvailablePage * RECORDS_PAGE_SIZE
  )

  // Search and filter active NGO requests.
  const requestSearchText = requestSearch.trim().toLowerCase()
  const requestUnitOptions = [...new Set(
    requests.map(request => request.unit).filter(Boolean)
  )].sort()
  const filteredRequests = requests
    .filter(request => {
      const matchesSearch = !requestSearchText || [
        request.food_name,
        request.description,
        request.pickup_location,
        request.unit,
        request.id
      ].some(value => String(value || '').toLowerCase().includes(requestSearchText))
      const matchesStatus = requestStatusFilter === 'all' || request.status === requestStatusFilter
      const matchesUnit = requestUnitFilter === 'all' || request.unit === requestUnitFilter
      return matchesSearch && matchesStatus && matchesUnit
    })
    .sort((a, b) => new Date(a.required_by).getTime() - new Date(b.required_by).getTime())
  const requestPageCount = Math.max(1, Math.ceil(filteredRequests.length / RECORDS_PAGE_SIZE))
  const currentRequestPage = Math.min(requestPage, requestPageCount)
  const visibleRequests = filteredRequests.slice(
    (currentRequestPage - 1) * RECORDS_PAGE_SIZE,
    currentRequestPage * RECORDS_PAGE_SIZE
  )

  // Search, filter and sort allocation history.
  const historySearchText = historySearch.trim().toLowerCase()
  const historyUnitOptions = [...new Set(
    history.map(item => item.unit).filter(Boolean)
  )].sort()
  const filteredHistory = history
    .filter(item => {
      const matchesSearch = !historySearchText || [
        item.food_name,
        item.donor_name,
        item.pickup_location,
        item.id,
        item.donation_id,
        item.request_id
      ].some(value => String(value || '').toLowerCase().includes(historySearchText))
      const matchesUnit = historyUnitFilter === 'all' || item.unit === historyUnitFilter
      return matchesSearch && matchesUnit
    })
    .sort((a, b) => {
      const aTime = new Date(a.created_at).getTime()
      const bTime = new Date(b.created_at).getTime()
      return historySort === 'oldest' ? aTime - bTime : bTime - aTime
    })
  const historyPageCount = Math.max(1, Math.ceil(filteredHistory.length / RECORDS_PAGE_SIZE))
  const currentHistoryPage = Math.min(historyPage, historyPageCount)
  const visibleHistory = filteredHistory.slice(
    (currentHistoryPage - 1) * RECORDS_PAGE_SIZE,
    currentHistoryPage * RECORDS_PAGE_SIZE
  )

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
                          <label htmlFor={`request-food-name-${index}`}>Food name</label>
                          <input
                            id={`request-food-name-${index}`}
                            type="text"
                            placeholder="e.g. Rice, Vegetables"
                            value={item.food_name}
                            onChange={event => handleItemChange(index, 'food_name', event.target.value)}
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label htmlFor={`request-description-${index}`}>Description</label>
                          <textarea
                            id={`request-description-${index}`}
                            placeholder="Describe your food requirement..."
                            value={item.description}
                            onChange={event => handleItemChange(index, 'description', event.target.value)}
                            rows={3}
                            required
                          />
                        </div>

                        <div className="form-row">
                          <div className="form-group">
                            <label htmlFor={`request-quantity-${index}`}>Quantity</label>
                            <input
                              id={`request-quantity-${index}`}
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
                            <label htmlFor={`request-unit-${index}`}>Unit</label>
                            <select
                              id={`request-unit-${index}`}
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
                <label htmlFor="required_by">Required by date and time (shared by all items)</label>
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
                <label htmlFor="pickup_location">Preferred pickup location (shared by all items)</label>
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
                  ? 'Creating requests...'
                  : `Create ${form.items.length} Food Request${form.items.length === 1 ? '' : 's'}`}
              </button>

            </form>

          </div>

          <div className="ngo-right-column">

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
              <>

              <div className="records-toolbar records-toolbar-stacked">
                <label className="records-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    placeholder="Search available food or pickup location"
                    aria-label="Search available food"
                    value={availableSearch}
                    onChange={event => {
                      setAvailableSearch(event.target.value)
                      setAvailablePage(1)
                    }}
                  />
                </label>
                <div className="records-filters">
                  <select
                    aria-label="Filter available food by unit"
                    value={availableUnitFilter}
                    onChange={event => {
                      setAvailableUnitFilter(event.target.value)
                      setAvailablePage(1)
                    }}
                  >
                    <option value="all">All units</option>
                    {availableUnitOptions.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                  <select
                    aria-label="Filter available food by expiry"
                    value={availableExpiryFilter}
                    onChange={event => {
                      setAvailableExpiryFilter(event.target.value)
                      setAvailablePage(1)
                    }}
                  >
                    <option value="all">Any expiry</option>
                    <option value="24h">Expiring within 24 hours</option>
                    <option value="3d">Expiring within 3 days</option>
                  </select>
                </div>
              </div>

              <div className="records-result-count" aria-live="polite">
                {filteredAvailableFood.length} available item{filteredAvailableFood.length === 1 ? '' : 's'} found
              </div>

              {filteredAvailableFood.length === 0 ? (
                <div className="records-empty-state">
                  <span>🔎</span>
                  <strong>No available food matches these filters.</strong>
                  <button
                    type="button"
                    onClick={() => {
                      setAvailableSearch('')
                      setAvailableUnitFilter('all')
                      setAvailableExpiryFilter('all')
                      setAvailablePage(1)
                    }}
                  >Clear filters</button>
                </div>
              ) : (
                <>
                  <div className="donation-list compact-record-grid">
                    {visibleAvailableFood.map(donation => (
                      <article className="donation-item compact-record-card" key={donation.id}>
                        <div className="donation-item-top">
                          <div>
                            <h3>{donation.food_name}</h3>
                            <span className="donation-status">{donation.status || 'available'}</span>
                          </div>
                          <strong className="record-quantity">{donation.available_quantity} {donation.unit}</strong>
                        </div>
                        <p className="donation-description">{donation.description}</p>
                        <div className="donation-details compact-record-details">
                          <span>⏰ Expires: {formatDate(donation.expiry_time)}</span>
                          <span className="record-location">📍 {donation.pickup_location}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                  <div className="records-pagination">
                    <span>Showing {(currentAvailablePage - 1) * RECORDS_PAGE_SIZE + 1}–{Math.min(currentAvailablePage * RECORDS_PAGE_SIZE, filteredAvailableFood.length)} of {filteredAvailableFood.length}</span>
                    <div>
                      <button type="button" onClick={() => setAvailablePage(page => Math.max(1, page - 1))} disabled={currentAvailablePage <= 1}>Previous</button>
                      <span>Page {currentAvailablePage} of {availablePageCount}</span>
                      <button type="button" onClick={() => setAvailablePage(page => Math.min(availablePageCount, page + 1))} disabled={currentAvailablePage >= availablePageCount}>Next</button>
                    </div>
                  </div>
                </>
              )}
              </>
            )}
          </div>

          <section className="allocation-panel">
            <div>
              <span className="dashboard-eyebrow">FOOD ALLOCATION</span>
              <h2>Ready to match food?</h2>
              <p>Match available donations with your organization's active requests.</p>
            </div>
            <button
              type="button"
              className="allocation-button"
              onClick={handleAllocation}
              disabled={allocating || loading || requests.length === 0 || donations.length === 0}
            >
              {allocating ? 'Running allocation...' : 'Run Food Allocation →'}
            </button>
          </section>

          </div>

        </section>

        <section className="dashboard-panel ngo-activity-panel">
          <div className="panel-heading activity-panel-heading">
            <div>
              <span className="dashboard-eyebrow">YOUR FOOD RECORDS</span>
              <h2>Activity & records</h2>
              <p>Search, filter and review your requests and completed allocations.</p>
            </div>
            <span className="donation-status">{requests.length} requests · {history.length} allocations</span>
          </div>

          <div className="activity-tabs" role="tablist" aria-label="NGO activity records">
            <button
              type="button"
              role="tab"
              aria-selected={activeActivityTab === 'requests'}
              className={activeActivityTab === 'requests' ? 'is-active' : ''}
              onClick={() => setActiveActivityTab('requests')}
            >Food requests <span>{requests.length}</span></button>
            <button
              type="button"
              role="tab"
              aria-selected={activeActivityTab === 'history'}
              className={activeActivityTab === 'history' ? 'is-active' : ''}
              onClick={() => setActiveActivityTab('history')}
            >Allocation history <span>{history.length}</span></button>
          </div>

          {activeActivityTab === 'requests' ? (
            <>
              <div className="records-toolbar">
                <label className="records-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    placeholder="Search food, description, pickup or request ID"
                    aria-label="Search food requests"
                    value={requestSearch}
                    onChange={event => { setRequestSearch(event.target.value); setRequestPage(1) }}
                  />
                </label>
                <div className="records-filters">
                  <select aria-label="Filter requests by status" value={requestStatusFilter} onChange={event => { setRequestStatusFilter(event.target.value); setRequestPage(1) }}>
                    <option value="all">All statuses</option>
                    <option value="open">Open</option>
                    <option value="partially_fulfilled">Partially fulfilled</option>
                  </select>
                  <select aria-label="Filter requests by unit" value={requestUnitFilter} onChange={event => { setRequestUnitFilter(event.target.value); setRequestPage(1) }}>
                    <option value="all">All units</option>
                    {requestUnitOptions.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                </div>
              </div>

              <div className="records-result-count" aria-live="polite">
                {filteredRequests.length} request{filteredRequests.length === 1 ? '' : 's'} found · ordered by closest deadline
              </div>

              {loading ? (
                <p className="empty-message">Loading your requests...</p>
              ) : requests.length === 0 ? (
                <div className="empty-state compact-empty-state">
                  <div>📋</div><h3>No active requests</h3>
                  <p>Your open and partially fulfilled requests will appear here.</p>
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="records-empty-state">
                  <span>🔎</span><strong>No requests match these filters.</strong>
                  <button type="button" onClick={() => { setRequestSearch(''); setRequestStatusFilter('all'); setRequestUnitFilter('all'); setRequestPage(1) }}>Clear filters</button>
                </div>
              ) : (
                <>
                  <div className="donation-list compact-record-grid">
                    {visibleRequests.map(request => (
                      <article className="donation-item compact-record-card" key={request.id}>
                        <div className="donation-item-top">
                          <div><h3>{request.food_name}</h3><span className="donation-status">{request.status.replace('_', ' ')}</span></div>
                          <strong className="record-quantity">{request.remaining_quantity} / {request.quantity} {request.unit}</strong>
                        </div>
                        <p className="donation-description">{request.description}</p>
                        <div className="donation-details compact-record-details">
                          <span>⏰ Required by: {formatDate(request.required_by)}</span>
                          <span className="record-location">📍 {request.pickup_location}</span>
                          <span>🧾 Request #{request.id}</span>
                        </div>
                        <div className="request-actions">
                          <button type="button" className="remove-request-button" onClick={() => handleRemoveRequest(request.id)} disabled={removingRequestId !== null}>
                            {removingRequestId === request.id ? 'Removing...' : '✕ Remove request'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                  <div className="records-pagination">
                    <span>Showing {(currentRequestPage - 1) * RECORDS_PAGE_SIZE + 1}–{Math.min(currentRequestPage * RECORDS_PAGE_SIZE, filteredRequests.length)} of {filteredRequests.length}</span>
                    <div>
                      <button type="button" onClick={() => setRequestPage(page => Math.max(1, page - 1))} disabled={currentRequestPage <= 1}>Previous</button>
                      <span>Page {currentRequestPage} of {requestPageCount}</span>
                      <button type="button" onClick={() => setRequestPage(page => Math.min(requestPageCount, page + 1))} disabled={currentRequestPage >= requestPageCount}>Next</button>
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="allocation-summary compact-allocation-summary">
                <h3>Total quantity received</h3>
                {Object.keys(allocatedByUnit).length === 0 ? (
                  <p>No allocations recorded yet.</p>
                ) : (
                  <div className="allocation-summary-values">
                    {Object.entries(allocatedByUnit).map(([unit, quantity]) => (
                      <div className="allocation-summary-item" key={unit}>
                        <strong>{quantity.toLocaleString()}</strong><span>{unit}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="records-toolbar">
                <label className="records-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    placeholder="Search food, donor, pickup or record ID"
                    aria-label="Search allocation history"
                    value={historySearch}
                    onChange={event => { setHistorySearch(event.target.value); setHistoryPage(1) }}
                  />
                </label>
                <div className="records-filters">
                  <select aria-label="Filter allocation history by unit" value={historyUnitFilter} onChange={event => { setHistoryUnitFilter(event.target.value); setHistoryPage(1) }}>
                    <option value="all">All units</option>
                    {historyUnitOptions.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                  <select aria-label="Sort allocation history" value={historySort} onChange={event => { setHistorySort(event.target.value); setHistoryPage(1) }}>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                </div>
              </div>

              <div className="records-result-count" aria-live="polite">
                {filteredHistory.length} allocation record{filteredHistory.length === 1 ? '' : 's'} found
              </div>

              {loading ? (
                <p className="empty-message">Loading allocation history...</p>
              ) : history.length === 0 ? (
                <div className="empty-state compact-empty-state">
                  <div>🗂️</div><h3>No allocation history yet</h3>
                  <p>Once food is allocated to your requests, records will appear here.</p>
                </div>
              ) : filteredHistory.length === 0 ? (
                <div className="records-empty-state">
                  <span>🔎</span><strong>No allocations match these filters.</strong>
                  <button type="button" onClick={() => { setHistorySearch(''); setHistoryUnitFilter('all'); setHistorySort('newest'); setHistoryPage(1) }}>Clear filters</button>
                </div>
              ) : (
                <>
                  <div className="donation-list compact-record-grid">
                    {visibleHistory.map(item => (
                      <article className="donation-item allocation-history-item compact-record-card" key={item.id}>
                        <div className="donation-item-top">
                          <div><h3>{item.food_name}</h3><span className="donation-status">Allocated</span></div>
                          <strong className="allocated-quantity">{item.allocated_quantity} {item.unit}</strong>
                        </div>
                        <div className="donation-details compact-record-details">
                          <span>🏪 Donor: {item.donor_name}</span>
                          <span className="record-location">📍 {item.pickup_location}</span>
                          <span>🧾 Donation #{item.donation_id}</span>
                          <span>📋 Request #{item.request_id}</span>
                          <span>🕒 {formatDate(item.created_at)}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                  <div className="records-pagination">
                    <span>Showing {(currentHistoryPage - 1) * RECORDS_PAGE_SIZE + 1}–{Math.min(currentHistoryPage * RECORDS_PAGE_SIZE, filteredHistory.length)} of {filteredHistory.length}</span>
                    <div>
                      <button type="button" onClick={() => setHistoryPage(page => Math.max(1, page - 1))} disabled={currentHistoryPage <= 1}>Previous</button>
                      <span>Page {currentHistoryPage} of {historyPageCount}</span>
                      <button type="button" onClick={() => setHistoryPage(page => Math.min(historyPageCount, page + 1))} disabled={currentHistoryPage >= historyPageCount}>Next</button>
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

export default NGODashboard
