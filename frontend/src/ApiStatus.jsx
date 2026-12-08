import { useEffect, useState } from 'react'
import { apiRequest } from './api'

function ApiStatus() {
  const [status, setStatus] = useState('Checking...')

  useEffect(() => {
    let active = true

    apiRequest('/health')
      .then((data) => {
        if (active) {
          setStatus(data.status)
        }
      })
      .catch(() => {
        if (active) {
          setStatus('Disconnected')
        }
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <div style={{ padding: '12px', textAlign: 'center' }}>
      Backend status: {status}
    </div>
  )
}

export default ApiStatus