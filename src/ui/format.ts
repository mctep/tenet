export const fmtDate = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00` : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** "3 days ago" relative to the demo's today. */
export function ago(iso: string, today = '2026-12-17') {
  const d = Math.round((Date.parse(today) - Date.parse(iso)) / 86_400_000)
  if (d <= 0) return 'today'
  if (d === 1) return 'yesterday'
  if (d < 31) return `${d} days ago`
  return fmtDate(iso)
}
