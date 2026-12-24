'use client'

import ErrorScreen from '@/components/ErrorScreen'
import PhoneFrame from '@/components/PhoneFrame'
import './globals.css'

// When the root layout itself breaks, so it brings its own <html>. The app's fonts are loaded by that
// layout; the phone's own Bengali font does here.
export default function GlobalError({ error }: { error: unknown }) {
  return (
    <html lang="bn" translate="no">
      <body>
        <title>সবুজবিধি</title>
        <PhoneFrame>
          <ErrorScreen error={error} />
        </PhoneFrame>
      </body>
    </html>
  )
}
