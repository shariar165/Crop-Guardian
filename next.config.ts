import type { NextConfig } from 'next'

// The pages that act for a signed-in person can't be shown inside another site, which could trick them
// into a tap. The others may be: a school or a partner can embed the app.
const NO_FRAMES = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
]

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // A farmer's photo is a photo, whatever its bytes look like.
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Other sites learn which site a link came from, not which page.
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        // A recording's name is made from its words (src/lib/voice/clip.ts), so its file never changes.
        source: '/audio/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      ...['/account', '/officer', '/sign-in', '/planting'].map((source) => ({ source, headers: NO_FRAMES })),
      {
        // The service worker must never be cached, so updates reach phones.
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ]
  },
}

export default nextConfig
