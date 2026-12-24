export default function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh justify-center sm:items-center sm:py-8">
      <main className="phone-width relative flex min-h-dvh flex-col overflow-clip bg-cream sm:min-h-[844px] sm:rounded-[36px] sm:shadow-[0_10px_40px_rgba(43,30,22,0.18)]">
        {children}
      </main>
    </div>
  )
}
