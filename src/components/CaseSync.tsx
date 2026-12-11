'use client'

import { useEffect } from 'react'
import { syncReports } from '@/lib/areaReport'
import { syncCases } from '@/lib/shareCase'

/**
 * Uploads cases that were sent offline or signed out, and area reports made offline, when the app
 * opens and whenever the phone comes back online.
 */
export default function CaseSync() {
  useEffect(() => {
    const sync = () => {
      if (!navigator.onLine) return
      syncCases().catch((err) => console.error('Case sync failed', err))
      syncReports().catch((err) => console.error('Report sync failed', err))
    }
    sync()
    window.addEventListener('online', sync)
    return () => window.removeEventListener('online', sync)
  }, [])
  return null
}
