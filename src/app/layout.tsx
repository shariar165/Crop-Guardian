import type { Metadata, Viewport } from 'next'
import { Baloo_Da_2, Hind_Siliguri } from 'next/font/google'
import CaseSync from '@/components/CaseSync'
import PhoneFrame from '@/components/PhoneFrame'
import ServiceWorker from '@/components/ServiceWorker'
import { TEXT_SIZE_SCRIPT } from '@/lib/textSize'
import './globals.css'

const hind = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  // Not 500: each weight is about 45 KB on a slow connection, and nobody can tell it from 400.
  weight: ['400', '600', '700'],
  variable: '--font-hind',
})

const baloo = Baloo_Da_2({
  subsets: ['bengali', 'latin'],
  weight: ['700', '800'],
  variable: '--font-baloo',
})

export const metadata: Metadata = {
  title: 'সবুজবিধি — মাঠের সৎ ডাক্তার',
  description: 'আলুর ধসা আর ধানের ব্লাস্ট রোগের ঝুঁকি, ছবি দেখে রোগ চেনা আর মৌসুমের হিসাব।',
  // With translate="no" below: Chrome offers no translation, and translates nothing by itself.
  other: { google: 'notranslate' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FBF6EC',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // translate="no": Chrome on a phone set to English rewrites the page as it translates it. React then
    // can't find its own text, and a tap that changes a button («শুনুন») ends in «This page couldn't
    // load». A machine's wording of বিপদ or of a treatment isn't checked either.
    // The head script may set data-text before React hydrates, hence suppressHydrationWarning.
    <html lang="bn" translate="no" className={`${hind.variable} ${baloo.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <PhoneFrame>{children}</PhoneFrame>
        <ServiceWorker />
        <CaseSync />
      </body>
    </html>
  )
}
