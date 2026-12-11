import { useState, useEffect, useCallback } from 'react'
import { apiRequest } from './api'
import DemoModeBanner from './DemoModeBanner'
import ProfilePanel from './ProfilePanel'
import './AdminDashboard.css'

const USERS_PER_PAGE = 10
const DONATIONS_PER_PAGE = 10
const REQUESTS_PER_PAGE = 10
const ALLOCATIONS_PER_PAGE = 10

function AdminDashboard({ session, onLogout }) {
  // =========================================
  // DASHBOARD DATA
  // =========================================

  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [donations, setDonations] = useState([])
  const [requests, setRequests] = useState([])
  const [allocations, setAllocations] = useState([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [resettingDemo, setResettingDemo] = useState(false)
  const [demoResetMessage, setDemoResetMessage] = useState('')
  const [showProfile, setShowProfile] = useState(false)

  const token = session?.token

  // =========================================
  // USER MANAGEMENT FILTER STATES
  // =========================================

  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('all')
  const [userPage, setUserPage] = useState(1)

  // =========================================
  // DONATION MANAGEMENT FILTER STATES
  // =========================================

  const [donationSearch, setDonationSearch] = useState('')
  const [donationStatusFilter, setDonationStatusFilter] = useState('all')
  const [donationUnitFilter, setDonationUnitFilter] = useState('all')
  const [donationPage, setDonationPage] = useState(1)

  // =========================================
  // REQUEST MANAGEMENT FILTER STATES
  // =========================================

  const [requestSearch, setRequestSearch] = useState('')
  const [requestStatusFilter, setRequestStatusFilter] = useState('all')
  const [requestUnitFilter, setRequestUnitFilter] = useState('all')
  const [requestPage, setRequestPage] = useState(1)

  // =========================================
  // ALLOCATION MANAGEMENT FILTER STATES
  // =========================================

  const [allocationSearch, setAllocationSearch] = useState('')
  const [allocationUnitFilter, setAllocationUnitFilter] = useState('all')
  const [allocationPage, setAllocationPage] = useState(1)

  // Timestamp for donation expiry calculations.
  const [currentTime, setCurrentTime] = useState(null)

  // =========================================
  // FETCH ADMIN DASHBOARD DATA
  // =========================================

  const fetchAdminData = useCallback(async () => {
    if (!token) {
      throw new Error('Admin authentication required.')
    }

    const [
      dashboardData,
      usersData,
      donationsData,
      requestsData,
      allocationsData
    ] = await Promise.all([
      apiRequest('/admin/dashboard', { token }),
      apiRequest('/admin/users?limit=500', { token }),
      apiRequest('/admin/donations?limit=500', { token }),
      apiRequest('/admin/requests?limit=500', { token }),
      apiRequest('/admin/allocations?limit=500', { token })
    ])

    if (
      !dashboardData ||
      !Array.isArray(usersData) ||
      !Array.isArray(donationsData) ||
      !Array.isArray(requestsData) ||
      !Array.isArray(allocationsData)
    ) {
      throw new Error('Unexpected response received from the server.')
    }

    return {
      dashboardData,
      usersData,
      donationsData,
      requestsData,
      allocationsData
    }
  }, [token])

  // =========================================
  // UPDATE DASHBOARD STATE
  // =========================================

  function updateDashboard(data) {
    setOverview(data.dashboardData)
    setUsers(data.usersData)
    setDonations(data.donationsData)
    setRequests(data.requestsData)
    setAllocations(data.allocationsData)

    // Capture time outside the render calculation.
    setCurrentTime(Date.now())
  }

  // =========================================
  // INITIAL DATA LOADING
  // =========================================

  useEffect(() => {
    let cancelled = false

    async function loadDashboard() {
      try {
        const data = await fetchAdminData()

        if (!cancelled) {
          updateDashboard(data)
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || 'Unable to load Admin dashboard.'
          )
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
  }, [fetchAdminData])

  // =========================================
  // REFRESH DASHBOARD
  // =========================================

  async function handleRefresh() {
    setRefreshing(true)
    setError('')

    try {
      const data = await fetchAdminData()
      updateDashboard(data)
    } catch (err) {
      setError(
        err.message || 'Unable to refresh Admin dashboard.'
      )
    } finally {
      setRefreshing(false)
    }
  }

  // =========================================
  // RESET DEMO WORKSPACE
  // =========================================

  async function handleDemoReset() {
    // Only the dedicated demo administrator can reset demo data.
    if (
      !session?.user?.is_demo ||
      session?.user?.role !== 'admin'
    ) {
      return
    }

    const confirmed = window.confirm(
      'Reset the entire demo workspace?\n\n' +
      'This will remove demo donations, requests and allocation records, ' +
      'then recreate the initial sample data.\n\n' +
      'Normal MealBridge accounts and their data will not be affected.'
    )

    if (!confirmed) {
      return
    }

    setResettingDemo(true)
    setDemoResetMessage('')
    setError('')

    try {
      const result = await apiRequest('/admin/demo/reset', {
        method: 'POST',
        token
      })

      setDemoResetMessage(
        result?.message || 'Demo workspace reset successfully.'
      )

      // Remove active filters so the restored sample records are visible.
      setUserSearch('')
      setUserRoleFilter('all')
      setUserPage(1)
      setDonationSearch('')
      setDonationStatusFilter('all')
      setDonationUnitFilter('all')
      setDonationPage(1)
      setRequestSearch('')
      setRequestStatusFilter('all')
      setRequestUnitFilter('all')
      setRequestPage(1)
      setAllocationSearch('')
      setAllocationUnitFilter('all')
      setAllocationPage(1)

      // Reload all Admin dashboard information.
      const updatedData = await fetchAdminData()
      updateDashboard(updatedData)
    } catch (err) {
      setError(
        err.message || 'Unable to reset the demo workspace.'
      )
    } finally {
      setResettingDemo(false)
    }
  }

  // =========================================
  // USER SEARCH AND FILTERING
  // =========================================

  const filteredUsers = users.filter(user => {
    const searchTerm = userSearch.trim().toLowerCase()

    const matchesSearch =
      !searchTerm ||
      String(user.name || '').toLowerCase().includes(searchTerm) ||
      String(user.email || '').toLowerCase().includes(searchTerm)

    const matchesRole =
      userRoleFilter === 'all' ||
      user.role === userRoleFilter

    return matchesSearch && matchesRole
  })

  // =========================================
  // USER PAGINATION
  // =========================================

  const totalUserPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / USERS_PER_PAGE)
  )

  const currentUserPage = Math.min(userPage, totalUserPages)

  const startUserIndex =
    (currentUserPage - 1) * USERS_PER_PAGE

  const paginatedUsers = filteredUsers.slice(
    startUserIndex,
    startUserIndex + USERS_PER_PAGE
  )

  const firstUserResult =
    filteredUsers.length === 0 ? 0 : startUserIndex + 1

  const lastUserResult = Math.min(
    startUserIndex + USERS_PER_PAGE,
    filteredUsers.length
  )

  function handleUserSearch(event) {
    setUserSearch(event.target.value)
    setUserPage(1)
  }

  function handleUserRoleFilter(event) {
    setUserRoleFilter(event.target.value)
    setUserPage(1)
  }

  function resetUserFilters() {
    setUserSearch('')
    setUserRoleFilter('all')
    setUserPage(1)
  }

  function goToPreviousUserPage() {
    setUserPage(previous => Math.max(1, previous - 1))
  }

  function goToNextUserPage() {
    setUserPage(previous =>
      Math.min(totalUserPages, previous + 1)
    )
  }

  // =========================================
  // DONATION STATUS HELPER
  // =========================================

  function getDonationDisplayStatus(donation) {
    const status = String(
      donation.status || 'unknown'
    ).toLowerCase()

    if (status === 'removed' || status === 'expired') {
      return status
    }

    const expiryTime = new Date(
      donation.expiry_time
    ).getTime()

    const availableQuantity = Number(
      donation.available_quantity ?? 0
    )

    if (
      currentTime !== null &&
      availableQuantity > 0 &&
      Number.isFinite(expiryTime) &&
      expiryTime < currentTime
    ) {
      return 'expired'
    }

    return status
  }

  // =========================================
  // DONATION FILTER OPTIONS
  // =========================================

  const donationStatusOptions = [
    ...new Set([
      'available',
      'allocated',
      'expired',
      'removed',
      ...donations
        .map(getDonationDisplayStatus)
        .filter(status => status && status !== 'unknown')
    ])
  ].sort((a, b) => a.localeCompare(b))

  const donationUnits = [
    ...new Set(
      donations
        .map(donation => String(donation.unit || '').trim())
        .filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b))

  // =========================================
  // DONATION SEARCH AND FILTERING
  // =========================================

  const filteredDonations = donations.filter(donation => {
    const searchTerm = donationSearch.trim().toLowerCase()

    const foodName = String(
      donation.food_name || ''
    ).toLowerCase()

    const donorName = String(
      donation.donor_name || ''
    ).toLowerCase()

    const donorEmail = String(
      donation.donor_email || ''
    ).toLowerCase()

    const matchesSearch =
      !searchTerm ||
      foodName.includes(searchTerm) ||
      donorName.includes(searchTerm) ||
      donorEmail.includes(searchTerm)

    const matchesStatus =
      donationStatusFilter === 'all' ||
      getDonationDisplayStatus(donation) === donationStatusFilter

    const matchesUnit =
      donationUnitFilter === 'all' ||
      String(donation.unit || '').trim().toLowerCase() ===
        donationUnitFilter.toLowerCase()

    return matchesSearch && matchesStatus && matchesUnit
  })

  // =========================================
  // DONATION PAGINATION
  // =========================================

  const totalDonationPages = Math.max(
    1,
    Math.ceil(filteredDonations.length / DONATIONS_PER_PAGE)
  )

  const currentDonationPage = Math.min(
    donationPage,
    totalDonationPages
  )

  const startDonationIndex =
    (currentDonationPage - 1) * DONATIONS_PER_PAGE

  const paginatedDonations = filteredDonations.slice(
    startDonationIndex,
    startDonationIndex + DONATIONS_PER_PAGE
  )

  const firstDonationResult =
    filteredDonations.length === 0 ? 0 : startDonationIndex + 1

  const lastDonationResult = Math.min(
    startDonationIndex + DONATIONS_PER_PAGE,
    filteredDonations.length
  )

  function handleDonationSearch(event) {
    setDonationSearch(event.target.value)
    setDonationPage(1)
  }

  function handleDonationStatusFilter(event) {
    setDonationStatusFilter(event.target.value)
    setDonationPage(1)
  }

  function handleDonationUnitFilter(event) {
    setDonationUnitFilter(event.target.value)
    setDonationPage(1)
  }

  function resetDonationFilters() {
    setDonationSearch('')
    setDonationStatusFilter('all')
    setDonationUnitFilter('all')
    setDonationPage(1)
  }

  function goToPreviousDonationPage() {
    setDonationPage(Math.max(1, currentDonationPage - 1))
  }

  function goToNextDonationPage() {
    setDonationPage(
      Math.min(totalDonationPages, currentDonationPage + 1)
    )
  }

  // =========================================
  // REQUEST STATUS HELPER
  // =========================================

  function getRequestDisplayStatus(request) {
    return String(
      request.status || 'unknown'
    ).toLowerCase()
  }

  // =========================================
  // REQUEST FILTER OPTIONS
  // =========================================

  const requestStatusOptions = [
    ...new Set([
      'open',
      'partially_fulfilled',
      'fulfilled',
      'cancelled',
      ...requests
        .map(getRequestDisplayStatus)
        .filter(status => status && status !== 'unknown')
    ])
  ].sort((a, b) => a.localeCompare(b))

  const requestUnits = [
    ...new Set(
      requests
        .map(request => String(request.unit || '').trim())
        .filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b))

  // =========================================
  // REQUEST SEARCH AND FILTERING
  // =========================================

  const filteredRequests = requests.filter(request => {
    const searchTerm = requestSearch.trim().toLowerCase()

    const foodName = String(
      request.food_name || ''
    ).toLowerCase()

    const ngoName = String(
      request.ngo_name || ''
    ).toLowerCase()

    const ngoEmail = String(
      request.ngo_email || ''
    ).toLowerCase()

    const matchesSearch =
      !searchTerm ||
      foodName.includes(searchTerm) ||
      ngoName.includes(searchTerm) ||
      ngoEmail.includes(searchTerm)

    const matchesStatus =
      requestStatusFilter === 'all' ||
      getRequestDisplayStatus(request) === requestStatusFilter

    const matchesUnit =
      requestUnitFilter === 'all' ||
      String(request.unit || '').trim().toLowerCase() ===
        requestUnitFilter.toLowerCase()

    return matchesSearch && matchesStatus && matchesUnit
  })

  // =========================================
  // REQUEST PAGINATION
  // =========================================

  const totalRequestPages = Math.max(
    1,
    Math.ceil(filteredRequests.length / REQUESTS_PER_PAGE)
  )

  const currentRequestPage = Math.min(
    requestPage,
    totalRequestPages
  )

  const startRequestIndex =
    (currentRequestPage - 1) * REQUESTS_PER_PAGE

  const paginatedRequests = filteredRequests.slice(
    startRequestIndex,
    startRequestIndex + REQUESTS_PER_PAGE
  )

  const firstRequestResult =
    filteredRequests.length === 0 ? 0 : startRequestIndex + 1

  const lastRequestResult = Math.min(
    startRequestIndex + REQUESTS_PER_PAGE,
    filteredRequests.length
  )

  function handleRequestSearch(event) {
    setRequestSearch(event.target.value)
    setRequestPage(1)
  }

  function handleRequestStatusFilter(event) {
    setRequestStatusFilter(event.target.value)
    setRequestPage(1)
  }

  function handleRequestUnitFilter(event) {
    setRequestUnitFilter(event.target.value)
    setRequestPage(1)
  }

  function resetRequestFilters() {
    setRequestSearch('')
    setRequestStatusFilter('all')
    setRequestUnitFilter('all')
    setRequestPage(1)
  }

  function goToPreviousRequestPage() {
    setRequestPage(Math.max(1, currentRequestPage - 1))
  }

  function goToNextRequestPage() {
    setRequestPage(
      Math.min(totalRequestPages, currentRequestPage + 1)
    )
  }

  // =========================================
  // ALLOCATION FILTER OPTIONS
  // =========================================

  const allocationUnits = [
    ...new Set(
      allocations
        .map(allocation => String(allocation.unit || '').trim())
        .filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b))

  // =========================================
  // ALLOCATION SEARCH AND FILTERING
  // =========================================

  const filteredAllocations = allocations.filter(allocation => {
    const searchTerm = allocationSearch.trim().toLowerCase()

    const foodName = String(
      allocation.food_name || ''
    ).toLowerCase()

    const donorName = String(
      allocation.donor_name || ''
    ).toLowerCase()

    const ngoName = String(
      allocation.ngo_name || ''
    ).toLowerCase()

    const matchesSearch =
      !searchTerm ||
      foodName.includes(searchTerm) ||
      donorName.includes(searchTerm) ||
      ngoName.includes(searchTerm)

    const matchesUnit =
      allocationUnitFilter === 'all' ||
      String(allocation.unit || '').trim().toLowerCase() ===
        allocationUnitFilter.toLowerCase()

    return matchesSearch && matchesUnit
  })

  // =========================================
  // ALLOCATION PAGINATION
  // =========================================

  const totalAllocationPages = Math.max(
    1,
    Math.ceil(filteredAllocations.length / ALLOCATIONS_PER_PAGE)
  )

  const currentAllocationPage = Math.min(
    allocationPage,
    totalAllocationPages
  )

  const startAllocationIndex =
    (currentAllocationPage - 1) * ALLOCATIONS_PER_PAGE

  const paginatedAllocations = filteredAllocations.slice(
    startAllocationIndex,
    startAllocationIndex + ALLOCATIONS_PER_PAGE
  )

  const firstAllocationResult =
    filteredAllocations.length === 0 ? 0 : startAllocationIndex + 1

  const lastAllocationResult = Math.min(
    startAllocationIndex + ALLOCATIONS_PER_PAGE,
    filteredAllocations.length
  )

  function handleAllocationSearch(event) {
    setAllocationSearch(event.target.value)
    setAllocationPage(1)
  }

  function handleAllocationUnitFilter(event) {
    setAllocationUnitFilter(event.target.value)
    setAllocationPage(1)
  }

  function resetAllocationFilters() {
    setAllocationSearch('')
    setAllocationUnitFilter('all')
    setAllocationPage(1)
  }

  function goToPreviousAllocationPage() {
    setAllocationPage(Math.max(1, currentAllocationPage - 1))
  }

  function goToNextAllocationPage() {
    setAllocationPage(
      Math.min(totalAllocationPages, currentAllocationPage + 1)
    )
  }

  // =========================================
  // FORMAT DATE
  // =========================================

  function formatDate(date) {
    if (!date) {
      return 'Not available'
    }

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Invalid date'
    }

    return parsedDate.toLocaleString()
  }

  // =========================================
  // FORMAT QUANTITY
  // =========================================

  function formatQuantity(quantity) {
    return Number(quantity || 0).toLocaleString()
  }

  // =========================================
  // FORMAT STATUS LABEL
  // =========================================

  function formatStatus(status) {
    return String(status || 'unknown')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, character => character.toUpperCase())
  }

  // =========================================
  // LOADING SCREEN
  // =========================================

  if (loading) {
    return (
      <div className="admin-dashboard">
        <div className="admin-loading">
          <div className="admin-loading-icon">M</div>
          <h2>Loading Admin Dashboard</h2>
          <p>Fetching MealBridge platform data...</p>
        </div>
      </div>
    )
  }

  // =========================================
  // MAIN DASHBOARD
  // =========================================

  return (
    <div className="admin-dashboard">

      {/* NAVBAR */}

      <header className="admin-navbar">

        <a href="#" className="admin-logo">
          <span className="admin-logo-icon">M</span>
          MealBridge
          <span className="admin-label">ADMIN</span>
        </a>

        <div className="admin-user">

          <div className="admin-user-info">
            <strong>
              {session?.user?.name || 'Administrator'}
            </strong>

            <span>Administrator Account</span>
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
            className="admin-logout-button"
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
        onResetDemo={
          session?.user?.is_demo
            ? handleDemoReset
            : undefined
        }
        isResetting={resettingDemo}
        resetMessage={demoResetMessage}
      />

      <main className="admin-content">

        {/* WELCOME SECTION */}

        <section className="admin-welcome">

          <div>
            <span className="admin-eyebrow">
              PLATFORM ADMINISTRATION
            </span>

            <h1>
              Welcome, {session?.user?.name || 'Admin'}!
            </h1>

            <p>
              Monitor users, donations, food requests and
              allocations across MealBridge.
            </p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            {refreshing ? 'Refreshing...' : '↻ Refresh Data'}
          </button>

        </section>

        {/* ERROR MESSAGE */}

        {error && (
          <div className="admin-error-message" role="alert">
            {error}
          </div>
        )}

        {/* =====================================
            PLATFORM OVERVIEW
        ===================================== */}

        <section className="admin-section">

          <div className="admin-section-heading">
            <div>
              <span className="admin-eyebrow">
                PLATFORM OVERVIEW
              </span>

              <h2>Dashboard Statistics</h2>
            </div>
          </div>

          {/* REGISTERED USERS */}

          <h3 className="admin-subheading">
            Registered Users
          </h3>

          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <div className="admin-stat-icon">👥</div>
              <div>
                <span>Total Users</span>
                <h3>{overview?.users?.total ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🏪</div>
              <div>
                <span>Donors</span>
                <h3>{overview?.users?.donors ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">💚</div>
              <div>
                <span>NGOs</span>
                <h3>{overview?.users?.ngos ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🛡️</div>
              <div>
                <span>Admins</span>
                <h3>{overview?.users?.admins ?? 0}</h3>
              </div>
            </article>

          </div>

          {/* DONATION STATISTICS */}

          <h3 className="admin-subheading">
            Food Donations
          </h3>

          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🍱</div>
              <div>
                <span>Total Donations</span>
                <h3>{overview?.donations?.total ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">✅</div>
              <div>
                <span>Available</span>
                <h3>{overview?.donations?.available ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">⏰</div>
              <div>
                <span>Expired</span>
                <h3>{overview?.donations?.expired ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">📦</div>
              <div>
                <span>Depleted</span>
                <h3>{overview?.donations?.depleted ?? 0}</h3>
              </div>
            </article>

          </div>

          {/* REQUEST STATISTICS */}

          <h3 className="admin-subheading">
            Food Requests
          </h3>

          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <div className="admin-stat-icon">📋</div>
              <div>
                <span>Total Requests</span>
                <h3>{overview?.requests?.total ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🟡</div>
              <div>
                <span>Open</span>
                <h3>{overview?.requests?.open ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🔄</div>
              <div>
                <span>Partially Fulfilled</span>
                <h3>{overview?.requests?.partially_fulfilled ?? 0}</h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">✅</div>
              <div>
                <span>Fulfilled</span>
                <h3>{overview?.requests?.fulfilled ?? 0}</h3>
              </div>
            </article>

          </div>

          {/* ALLOCATION STATISTICS */}

          <h3 className="admin-subheading">
            Food Allocations
          </h3>

          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <div className="admin-stat-icon">📊</div>
              <div>
                <span>Total Allocation Records</span>
                <h3>
                  {overview?.allocations?.total_records ?? 0}
                </h3>
              </div>
            </article>

          </div>

          {/* ALLOCATED QUANTITIES BY UNIT */}

          <div className="admin-quantity-panel">

            <h3>Total Food Allocated</h3>

            <div className="admin-quantity-list">

              {Object.entries(
                overview?.allocations?.quantity_by_unit || {}
              ).length === 0 ? (

                <p>No allocation records available.</p>

              ) : (

                Object.entries(
                  overview?.allocations?.quantity_by_unit || {}
                ).map(([unit, quantity]) => (

                  <div
                    className="admin-quantity-item"
                    key={unit}
                  >
                    <strong>
                      {formatQuantity(quantity)}
                    </strong>

                    <span>{unit}</span>
                  </div>

                ))

              )}

            </div>

          </div>

        </section>

        {/* =====================================
            USER MANAGEMENT
        ===================================== */}

        <section className="admin-section" id="admin-users">

          <div className="admin-section-heading">

            <div>
              <span className="admin-eyebrow">
                ACCOUNT MANAGEMENT
              </span>

              <h2>Registered Users</h2>

              <p>
                Search and filter all accounts registered on MealBridge.
              </p>
            </div>

            <span className="admin-record-count">
              {users.length} records
            </span>

          </div>

          {/* USER SEARCH AND FILTER CONTROLS */}

          <div className="admin-user-tools">

            <div className="admin-search-group">

              <label htmlFor="admin-user-search">
                Search users
              </label>

              <input
                id="admin-user-search"
                type="search"
                className="admin-search-input"
                placeholder="Search by name or email..."
                value={userSearch}
                onChange={handleUserSearch}
              />

            </div>

            <div className="admin-filter-group">

              <label htmlFor="admin-user-role">
                Filter by role
              </label>

              <select
                id="admin-user-role"
                className="admin-filter-select"
                value={userRoleFilter}
                onChange={handleUserRoleFilter}
              >
                <option value="all">All Roles</option>
                <option value="donor">Donors</option>
                <option value="ngo">NGOs</option>
                <option value="admin">Admins</option>
              </select>

            </div>

            <button
              type="button"
              className="admin-reset-filters"
              onClick={resetUserFilters}
              disabled={!userSearch && userRoleFilter === 'all'}
            >
              Reset Filters
            </button>

          </div>

          {/* USER RESULTS COUNT */}

          <div className="admin-user-results">
            Showing {firstUserResult}–{lastUserResult} of{' '}
            {filteredUsers.length} matching users

            <span>
              ({users.length} total users)
            </span>
          </div>

          {/* USER TABLE */}

          {filteredUsers.length === 0 ? (

            <div className="admin-empty-message">
              <h3>No matching users found.</h3>

              <p>
                Try another name, email or role.
              </p>

              <button
                type="button"
                className="admin-reset-filters"
                onClick={resetUserFilters}
              >
                Clear Filters
              </button>
            </div>

          ) : (

            <>

              <div className="admin-table-wrapper">

                <table className="admin-table">

                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Registered</th>
                    </tr>
                  </thead>

                  <tbody>

                    {paginatedUsers.map(user => (
                      <tr key={user.id}>

                        <td>#{user.id}</td>
                        <td>{user.name}</td>
                        <td>{user.email}</td>

                        <td>
                          <span
                            className={`admin-role-badge ${user.role}`}
                          >
                            {user.role}
                          </span>
                        </td>

                        <td>{formatDate(user.created_at)}</td>

                      </tr>
                    ))}

                  </tbody>

                </table>

              </div>

              {/* USER PAGINATION */}

              <div className="admin-pagination">

                <span className="admin-pagination-info">
                  Page {currentUserPage} of {totalUserPages}
                </span>

                <div className="admin-pagination-controls">

                  <button
                    type="button"
                    className="admin-page-button"
                    onClick={goToPreviousUserPage}
                    disabled={currentUserPage === 1}
                  >
                    ← Previous
                  </button>

                  <span className="admin-current-page">
                    {currentUserPage}
                  </span>

                  <button
                    type="button"
                    className="admin-page-button"
                    onClick={goToNextUserPage}
                    disabled={currentUserPage >= totalUserPages}
                  >
                    Next →
                  </button>

                </div>

              </div>

            </>

          )}

        </section>

        {/* =====================================
            DONATION MANAGEMENT
        ===================================== */}

        <section className="admin-section" id="admin-donations">

          <div className="admin-section-heading">

            <div>
              <span className="admin-eyebrow">
                DONATION MONITORING
              </span>

              <h2>All Food Donations</h2>

              <p>
                Search, filter and monitor donations shared by registered donors.
              </p>
            </div>

            <span className="admin-record-count">
              {donations.length} records
            </span>

          </div>

          {donations.length === 0 ? (

            <p className="admin-empty-message">
              No donations found.
            </p>

          ) : (

            <>

              {/* DONATION SEARCH AND FILTER CONTROLS */}

              <div className="admin-user-tools admin-donation-tools">

                <div className="admin-search-group">

                  <label htmlFor="admin-donation-search">
                    Search donations
                  </label>

                  <input
                    id="admin-donation-search"
                    type="search"
                    className="admin-search-input"
                    placeholder="Search food, donor or email..."
                    value={donationSearch}
                    onChange={handleDonationSearch}
                  />

                </div>

                <div className="admin-filter-group">

                  <label htmlFor="admin-donation-status">
                    Filter by status
                  </label>

                  <select
                    id="admin-donation-status"
                    className="admin-filter-select"
                    value={donationStatusFilter}
                    onChange={handleDonationStatusFilter}
                  >

                    <option value="all">All Statuses</option>

                    {donationStatusOptions.map(status => (
                      <option key={status} value={status}>
                        {formatStatus(status)}
                      </option>
                    ))}

                  </select>

                </div>

                <div className="admin-filter-group">

                  <label htmlFor="admin-donation-unit">
                    Filter by unit
                  </label>

                  <select
                    id="admin-donation-unit"
                    className="admin-filter-select"
                    value={donationUnitFilter}
                    onChange={handleDonationUnitFilter}
                  >

                    <option value="all">All Units</option>

                    {donationUnits.map(unit => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}

                  </select>

                </div>

                <button
                  type="button"
                  className="admin-reset-filters"
                  onClick={resetDonationFilters}
                  disabled={
                    !donationSearch &&
                    donationStatusFilter === 'all' &&
                    donationUnitFilter === 'all'
                  }
                >
                  Reset Filters
                </button>

              </div>

              {/* DONATION RESULTS COUNT */}

              <div className="admin-user-results">

                Showing {firstDonationResult}–{lastDonationResult} of{' '}
                {filteredDonations.length} matching donations

                <span>
                  ({donations.length} total donations)
                </span>

              </div>

              {/* DONATION TABLE */}

              {filteredDonations.length === 0 ? (

                <div className="admin-empty-message">

                  <h3>No matching donations found.</h3>

                  <p>
                    Try another food name, donor, status or unit.
                  </p>

                  <button
                    type="button"
                    className="admin-reset-filters"
                    onClick={resetDonationFilters}
                  >
                    Clear Filters
                  </button>

                </div>

              ) : (

                <>

                  <div className="admin-table-wrapper">

                    <table className="admin-table">

                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Food</th>
                          <th>Donor</th>
                          <th>Quantity</th>
                          <th>Available</th>
                          <th>Expiry</th>
                          <th>Status</th>
                        </tr>
                      </thead>

                      <tbody>

                        {paginatedDonations.map(donation => (
                          <tr key={donation.id}>

                            <td>#{donation.id}</td>
                            <td>{donation.food_name}</td>

                            <td>
                              <div className="admin-table-person">

                                <strong>
                                  {donation.donor_name}
                                </strong>

                                <small>
                                  {donation.donor_email}
                                </small>

                              </div>
                            </td>

                            <td>
                              {formatQuantity(donation.quantity)}{' '}
                              {donation.unit}
                            </td>

                            <td>
                              {formatQuantity(donation.available_quantity)}{' '}
                              {donation.unit}
                            </td>

                            <td>
                              {formatDate(donation.expiry_time)}
                            </td>

                            <td>
                              <span className="admin-status-badge">
                                {formatStatus(
                                  getDonationDisplayStatus(donation)
                                )}
                              </span>
                            </td>

                          </tr>
                        ))}

                      </tbody>

                    </table>

                  </div>

                  {/* DONATION PAGINATION */}

                  <div className="admin-pagination">

                    <span className="admin-pagination-info">
                      Page {currentDonationPage} of {totalDonationPages}
                    </span>

                    <div className="admin-pagination-controls">

                      <button
                        type="button"
                        className="admin-page-button"
                        onClick={goToPreviousDonationPage}
                        disabled={currentDonationPage === 1}
                      >
                        ← Previous
                      </button>

                      <span className="admin-current-page">
                        {currentDonationPage}
                      </span>

                      <button
                        type="button"
                        className="admin-page-button"
                        onClick={goToNextDonationPage}
                        disabled={currentDonationPage >= totalDonationPages}
                      >
                        Next →
                      </button>

                    </div>

                  </div>

                </>

              )}

            </>

          )}

        </section>

        {/* =====================================
            FOOD REQUEST MANAGEMENT
        ===================================== */}

        <section className="admin-section" id="admin-requests">

          <div className="admin-section-heading">

            <div>
              <span className="admin-eyebrow">
                REQUEST MONITORING
              </span>

              <h2>All Food Requests</h2>

              <p>
                Search, filter and monitor food requirements submitted by NGOs.
              </p>
            </div>

            <span className="admin-record-count">
              {requests.length} records
            </span>

          </div>

          {requests.length === 0 ? (

            <p className="admin-empty-message">
              No food requests found.
            </p>

          ) : (

            <>

              {/* REQUEST SEARCH AND FILTER CONTROLS */}

              <div className="admin-user-tools admin-donation-tools">

                <div className="admin-search-group">

                  <label htmlFor="admin-request-search">
                    Search requests
                  </label>

                  <input
                    id="admin-request-search"
                    type="search"
                    className="admin-search-input"
                    placeholder="Search food, NGO or email..."
                    value={requestSearch}
                    onChange={handleRequestSearch}
                  />

                </div>

                <div className="admin-filter-group">

                  <label htmlFor="admin-request-status">
                    Filter by status
                  </label>

                  <select
                    id="admin-request-status"
                    className="admin-filter-select"
                    value={requestStatusFilter}
                    onChange={handleRequestStatusFilter}
                  >

                    <option value="all">All Statuses</option>

                    {requestStatusOptions.map(status => (
                      <option key={status} value={status}>
                        {formatStatus(status)}
                      </option>
                    ))}

                  </select>

                </div>

                <div className="admin-filter-group">

                  <label htmlFor="admin-request-unit">
                    Filter by unit
                  </label>

                  <select
                    id="admin-request-unit"
                    className="admin-filter-select"
                    value={requestUnitFilter}
                    onChange={handleRequestUnitFilter}
                  >

                    <option value="all">All Units</option>

                    {requestUnits.map(unit => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}

                  </select>

                </div>

                <button
                  type="button"
                  className="admin-reset-filters"
                  onClick={resetRequestFilters}
                  disabled={
                    !requestSearch &&
                    requestStatusFilter === 'all' &&
                    requestUnitFilter === 'all'
                  }
                >
                  Reset Filters
                </button>

              </div>

              {/* REQUEST RESULTS COUNT */}

              <div className="admin-user-results">

                Showing {firstRequestResult}–{lastRequestResult} of{' '}
                {filteredRequests.length} matching requests

                <span>
                  ({requests.length} total requests)
                </span>

              </div>

              {/* REQUEST TABLE */}

              {filteredRequests.length === 0 ? (

                <div className="admin-empty-message">

                  <h3>No matching requests found.</h3>

                  <p>
                    Try another food name, NGO, status or unit.
                  </p>

                  <button
                    type="button"
                    className="admin-reset-filters"
                    onClick={resetRequestFilters}
                  >
                    Clear Filters
                  </button>

                </div>

              ) : (

                <>

                  <div className="admin-table-wrapper">

                    <table className="admin-table">

                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Food</th>
                          <th>NGO</th>
                          <th>Requested</th>
                          <th>Remaining</th>
                          <th>Required By</th>
                          <th>Status</th>
                        </tr>
                      </thead>

                      <tbody>

                        {paginatedRequests.map(request => (
                          <tr key={request.id}>

                            <td>#{request.id}</td>
                            <td>{request.food_name}</td>

                            <td>
                              <div className="admin-table-person">

                                <strong>
                                  {request.ngo_name}
                                </strong>

                                <small>
                                  {request.ngo_email}
                                </small>

                              </div>
                            </td>

                            <td>
                              {formatQuantity(request.quantity)}{' '}
                              {request.unit}
                            </td>

                            <td>
                              {formatQuantity(request.remaining_quantity)}{' '}
                              {request.unit}
                            </td>

                            <td>
                              {formatDate(request.required_by)}
                            </td>

                            <td>
                              <span className="admin-status-badge">
                                {formatStatus(
                                  getRequestDisplayStatus(request)
                                )}
                              </span>
                            </td>

                          </tr>
                        ))}

                      </tbody>

                    </table>

                  </div>

                  {/* REQUEST PAGINATION */}

                  <div className="admin-pagination">

                    <span className="admin-pagination-info">
                      Page {currentRequestPage} of {totalRequestPages}
                    </span>

                    <div className="admin-pagination-controls">

                      <button
                        type="button"
                        className="admin-page-button"
                        onClick={goToPreviousRequestPage}
                        disabled={currentRequestPage === 1}
                      >
                        ← Previous
                      </button>

                      <span className="admin-current-page">
                        {currentRequestPage}
                      </span>

                      <button
                        type="button"
                        className="admin-page-button"
                        onClick={goToNextRequestPage}
                        disabled={currentRequestPage >= totalRequestPages}
                      >
                        Next →
                      </button>

                    </div>

                  </div>

                </>

              )}

            </>

          )}

        </section>

        {/* =====================================
            ALLOCATION MONITORING
        ===================================== */}

        <section className="admin-section" id="admin-allocations">

          <div className="admin-section-heading">

            <div>
              <span className="admin-eyebrow">
                ALLOCATION MONITORING
              </span>

              <h2>All Allocation Records</h2>

              <p>
                Search and monitor food allocations between donors and NGOs.
              </p>
            </div>

            <span className="admin-record-count">
              {allocations.length} records
            </span>

          </div>

          {allocations.length === 0 ? (

            <p className="admin-empty-message">
              No allocation records found.
            </p>

          ) : (

            <>

              {/* ALLOCATION SEARCH AND FILTER CONTROLS */}

              <div className="admin-user-tools">

                <div className="admin-search-group">

                  <label htmlFor="admin-allocation-search">
                    Search allocations
                  </label>

                  <input
                    id="admin-allocation-search"
                    type="search"
                    className="admin-search-input"
                    placeholder="Search food, donor or NGO..."
                    value={allocationSearch}
                    onChange={handleAllocationSearch}
                  />

                </div>

                <div className="admin-filter-group">

                  <label htmlFor="admin-allocation-unit">
                    Filter by unit
                  </label>

                  <select
                    id="admin-allocation-unit"
                    className="admin-filter-select"
                    value={allocationUnitFilter}
                    onChange={handleAllocationUnitFilter}
                  >

                    <option value="all">All Units</option>

                    {allocationUnits.map(unit => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}

                  </select>

                </div>

                <button
                  type="button"
                  className="admin-reset-filters"
                  onClick={resetAllocationFilters}
                  disabled={
                    !allocationSearch && allocationUnitFilter === 'all'
                  }
                >
                  Reset Filters
                </button>

              </div>

              {/* ALLOCATION RESULTS COUNT */}

              <div className="admin-user-results">

                Showing {firstAllocationResult}–{lastAllocationResult} of{' '}
                {filteredAllocations.length} matching allocations

                <span>
                  ({allocations.length} total allocations)
                </span>

              </div>

              {/* ALLOCATION TABLE */}

              {filteredAllocations.length === 0 ? (

                <div className="admin-empty-message">

                  <h3>No matching allocations found.</h3>

                  <p>
                    Try another food name, donor, NGO or unit.
                  </p>

                  <button
                    type="button"
                    className="admin-reset-filters"
                    onClick={resetAllocationFilters}
                  >
                    Clear Filters
                  </button>

                </div>

              ) : (

                <>

                  <div className="admin-table-wrapper">

                    <table className="admin-table">

                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Food</th>
                          <th>Donor</th>
                          <th>NGO</th>
                          <th>Allocated Quantity</th>
                          <th>Allocation Date</th>
                        </tr>
                      </thead>

                      <tbody>

                        {paginatedAllocations.map(allocation => (
                          <tr key={allocation.id}>

                            <td>#{allocation.id}</td>

                            <td>{allocation.food_name}</td>

                            <td>{allocation.donor_name}</td>

                            <td>{allocation.ngo_name}</td>

                            <td>
                              <strong>
                                {formatQuantity(allocation.allocated_quantity)}{' '}
                                {allocation.unit}
                              </strong>
                            </td>

                            <td>
                              {formatDate(allocation.created_at)}
                            </td>

                          </tr>
                        ))}

                      </tbody>

                    </table>

                  </div>

                  {/* ALLOCATION PAGINATION */}

                  <div className="admin-pagination">

                    <span className="admin-pagination-info">
                      Page {currentAllocationPage} of {totalAllocationPages}
                    </span>

                    <div className="admin-pagination-controls">

                      <button
                        type="button"
                        className="admin-page-button"
                        onClick={goToPreviousAllocationPage}
                        disabled={currentAllocationPage === 1}
                      >
                        ← Previous
                      </button>

                      <span className="admin-current-page">
                        {currentAllocationPage}
                      </span>

                      <button
                        type="button"
                        className="admin-page-button"
                        onClick={goToNextAllocationPage}
                        disabled={currentAllocationPage >= totalAllocationPages}
                      >
                        Next →
                      </button>

                    </div>

                  </div>

                </>

              )}

            </>

          )}

        </section>

        {/* FOOTER */}

        <footer className="admin-footer">
          MealBridge Administration Panel
        </footer>

      </main>

    </div>
  )
}

export default AdminDashboard