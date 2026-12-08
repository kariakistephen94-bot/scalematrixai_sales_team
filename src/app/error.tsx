"use client"

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-xl p-6">
      <h2 className="font-semibold">Something went wrong</h2>
      <p className="mt-2 text-sm text-muted">{error.message}</p>
      <button className="btn mt-4" onClick={reset}>Try again</button>
    </div>
  )
}
