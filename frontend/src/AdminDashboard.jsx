
import { useState, useEffect, useCallback } from 'react'
import { apiRequest } from './api'
import './AdminDashboard.css'

function AdminDashboard({ session, onLogout }) {
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [donations, setDonations] = useState([])
  const [requests, setRequests] = useState([])
  const [allocations, setAllocations] = useState([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const token = session?.token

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
      apiRequest('/admin/users', { token }),
      apiRequest('/admin/donations', { token }),
      apiRequest('/admin/requests', { token }),
      apiRequest('/admin/allocations', { token })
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

      {/* =====================================
          NAVBAR
      ===================================== */}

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
            className="admin-logout-button"
            onClick={onLogout}
          >
            Logout
          </button>

        </div>

      </header>

      <main className="admin-content">

        {/* =====================================
            WELCOME SECTION
        ===================================== */}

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

        {/* =====================================
            ERROR MESSAGE
        ===================================== */}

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

          {/* User Statistics */}

          <h3 className="admin-subheading">
            Registered Users
          </h3>

          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <div className="admin-stat-icon">👥</div>

              <div>
                <span>Total Users</span>
                <h3>
                  {overview?.users?.total ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🏪</div>

              <div>
                <span>Donors</span>
                <h3>
                  {overview?.users?.donors ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">💚</div>

              <div>
                <span>NGOs</span>
                <h3>
                  {overview?.users?.ngos ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🛡️</div>

              <div>
                <span>Admins</span>
                <h3>
                  {overview?.users?.admins ?? 0}
                </h3>
              </div>
            </article>

          </div>

          {/* Donation Statistics */}

          <h3 className="admin-subheading">
            Food Donations
          </h3>

          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🍱</div>

              <div>
                <span>Total Donations</span>
                <h3>
                  {overview?.donations?.total ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">✅</div>

              <div>
                <span>Available</span>
                <h3>
                  {overview?.donations?.available ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">⏰</div>

              <div>
                <span>Expired</span>
                <h3>
                  {overview?.donations?.expired ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">📦</div>

              <div>
                <span>Depleted</span>
                <h3>
                  {overview?.donations?.depleted ?? 0}
                </h3>
              </div>
            </article>

          </div>

          {/* Request Statistics */}

          <h3 className="admin-subheading">
            Food Requests
          </h3>

          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <div className="admin-stat-icon">📋</div>

              <div>
                <span>Total Requests</span>
                <h3>
                  {overview?.requests?.total ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🟡</div>

              <div>
                <span>Open</span>
                <h3>
                  {overview?.requests?.open ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">🔄</div>

              <div>
                <span>Partially Fulfilled</span>
                <h3>
                  {overview?.requests?.partially_fulfilled ?? 0}
                </h3>
              </div>
            </article>

            <article className="admin-stat-card">
              <div className="admin-stat-icon">✅</div>

              <div>
                <span>Fulfilled</span>
                <h3>
                  {overview?.requests?.fulfilled ?? 0}
                </h3>
              </div>
            </article>

          </div>

          {/* Allocation Statistics */}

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

          {/* Allocated Quantities by Unit */}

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
                View all accounts registered on MealBridge.
              </p>
            </div>

            <span className="admin-record-count">
              {users.length} records
            </span>

          </div>

          {users.length === 0 ? (

            <p className="admin-empty-message">
              No users found.
            </p>

          ) : (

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

                  {users.map(user => (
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
                Monitor donations shared by registered donors.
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

                  {donations.map(donation => (
                    <tr key={donation.id}>

                      <td>#{donation.id}</td>

                      <td>{donation.food_name}</td>

                      <td>
                        <div className="admin-table-person">
                          <strong>{donation.donor_name}</strong>
                          <small>{donation.donor_email}</small>
                        </div>
                      </td>

                      <td>
                        {formatQuantity(donation.quantity)} {donation.unit}
                      </td>

                      <td>
                        {formatQuantity(donation.available_quantity)} {donation.unit}
                      </td>

                      <td>{formatDate(donation.expiry_time)}</td>

                      <td>
                        <span className="admin-status-badge">
                          {donation.status}
                        </span>
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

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
                Monitor food requirements submitted by NGOs.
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

                  {requests.map(request => (
                    <tr key={request.id}>

                      <td>#{request.id}</td>

                      <td>{request.food_name}</td>

                      <td>
                        <div className="admin-table-person">
                          <strong>{request.ngo_name}</strong>
                          <small>{request.ngo_email}</small>
                        </div>
                      </td>

                      <td>
                        {formatQuantity(request.quantity)} {request.unit}
                      </td>

                      <td>
                        {formatQuantity(request.remaining_quantity)} {request.unit}
                      </td>

                      <td>{formatDate(request.required_by)}</td>

                      <td>
                        <span className="admin-status-badge">
                          {request.status}
                        </span>
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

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
                Track food allocations between donors and NGOs.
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

                  {allocations.map(allocation => (
                    <tr key={allocation.id}>

                      <td>#{allocation.id}</td>

                      <td>{allocation.food_name}</td>

                      <td>{allocation.donor_name}</td>

                      <td>{allocation.ngo_name}</td>

                      <td>
                        <strong>
                          {formatQuantity(allocation.allocated_quantity)}
                          {' '}
                          {allocation.unit}
                        </strong>
                      </td>

                      <td>{formatDate(allocation.created_at)}</td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

          )}

        </section>

        {/* =====================================
            FOOTER
        ===================================== */}

        <footer className="admin-footer">
          MealBridge Administration Panel
        </footer>

      </main>

    </div>
  )
}

export default AdminDashboard
