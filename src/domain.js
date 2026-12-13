export const money = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)

export function amount(value, { positive = false } = {}) {
  const raw = String(value).trim()
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || (positive && Number(raw) === 0)) {
    throw new Error(positive ? 'Nominal harus bilangan bulat positif yang aman.' : 'Nominal harus bilangan bulat tidak negatif yang aman.')
  }
  return Number(raw)
}

function sum(values) {
  return values.reduce((total, value) => {
    const next = total + value
    if (!Number.isSafeInteger(next)) throw new Error('Total melampaui batas angka yang aman.')
    return next
  }, 0)
}

export function budgetSummary(trip, itineraries, expenses) {
  const budget = amount(trip.budget_total)
  const estimated = sum(itineraries.map(item => amount(item.estimated_cost)))
  const actual = sum(expenses.map(item => amount(item.amount, { positive: true })))
  const remainingEstimate = sum(itineraries.filter(item => item.status === 'planned').map(item =>
    Math.max(0, item.estimated_cost - sum(expenses.filter(expense => expense.itinerary_id === item.id).map(expense => expense.amount)))))
  const projected = sum([actual, remainingEstimate])
  return { budget, estimated, actual, remainingEstimate, projected, actualRemaining: budget - actual, projectedRemaining: budget - projected, percent: budget ? actual / budget * 100 : null }
}

export function localDate(timezone = 'Asia/Jakarta', now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function dateLabel(date, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
}

export function tripStatus(trip, today = localDate(trip.timezone)) {
  if (today < trip.start_date) {
    const days = (Date.parse(`${trip.start_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000
    return `${days} hari lagi`
  }
  return today > trip.end_date ? 'Perjalanan selesai' : 'Sedang berlangsung'
}

export function overlaps(items, candidate) {
  return items.some(item => item.id !== candidate.id && item.activity_date === candidate.activity_date && item.status !== 'skipped' && candidate.start_time < item.end_time && candidate.end_time > item.start_time)
}

export function safeMaps(url, location) {
  if (url) {
    try {
      const parsed = new URL(url)
      if (parsed.protocol === 'https:') return parsed.href
    } catch { /* Fall back to a search link. */ }
  }
  return location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}` : null
}
