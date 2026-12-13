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

export function tripRecap(trip, itineraries, expenses, categories) {
  const total = budgetSummary(trip, itineraries, expenses)
  const days = []
  const date = new Date(`${trip.start_date}T00:00:00Z`)
  const end = new Date(`${trip.end_date}T00:00:00Z`)
  while (date <= end && days.length < 366) {
    const day = date.toISOString().slice(0, 10)
    const activities = itineraries.filter(item => item.activity_date === day)
    const transactions = expenses.filter(item => item.expense_date === day)
    const estimate = sum(activities.map(item => amount(item.estimated_cost)))
    const actual = sum(transactions.map(item => amount(item.amount, { positive: true })))
    const remainingEstimate = sum(activities.filter(item => item.status === 'planned').map(item =>
      Math.max(0, amount(item.estimated_cost) - sum(expenses.filter(expense => expense.itinerary_id === item.id).map(expense => amount(expense.amount, { positive: true }))))))
    days.push({ date: day, estimate, actual, difference: estimate - actual, remainingEstimate, projected: actual + remainingEstimate,
      activities: activities.length, done: activities.filter(item => item.status === 'done').length,
      skipped: activities.filter(item => item.status === 'skipped').length, transactions: transactions.length })
    date.setUTCDate(date.getUTCDate() + 1)
  }
  const before = sum(expenses.filter(item => item.expense_date < trip.start_date).map(item => amount(item.amount, { positive: true })))
  const after = sum(expenses.filter(item => item.expense_date > trip.end_date).map(item => amount(item.amount, { positive: true })))
  const categoryTotals = categories.map((name, index) => ({ name, estimate: sum(itineraries.filter(item => item.category === index).map(item => amount(item.estimated_cost))), actual: sum(expenses.filter(item => item.category === index).map(item => amount(item.amount, { positive: true }))) }))
  return { ...total, days, before, after, categoryTotals,
    unlinked: sum(expenses.filter(item => !item.itinerary_id).map(item => amount(item.amount, { positive: true }))),
    activityCount: itineraries.length, done: itineraries.filter(item => item.status === 'done').length,
    skipped: itineraries.filter(item => item.status === 'skipped').length,
    transactionCount: expenses.length }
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

export const COMMON_TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'Asia/Jakarta (WIB)' },
  { value: 'Asia/Makassar', label: 'Asia/Makassar (WITA)' },
  { value: 'Asia/Jayapura', label: 'Asia/Jayapura (WIT)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT)' },
  { value: 'Asia/Bangkok', label: 'Asia/Bangkok (ICT)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
  { value: 'UTC', label: 'UTC' }
]

export function isValidInviteToken(token) {
  return typeof token === 'string' && /^[0-9a-f]{64}$/.test(token)
}

export function activitiesOutsideTripDates(itineraries, startDate, endDate) {
  return itineraries.filter(item => item.activity_date < startDate || item.activity_date > endDate)
}

export function localTime(timezone = 'Asia/Jakarta', now = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)
}

export function travelOverviewAgenda(trip, itineraries, now = new Date()) {
  if (!trip) return { ongoing: null, next: null, elapsed: [] }
  const today = localDate(trip.timezone, now)
  const time = localTime(trip.timezone, now)
  const planned = itineraries
    .filter(item => item.status === 'planned')
    .sort((a, b) => `${a.activity_date}${a.start_time}${a.id}`.localeCompare(`${b.activity_date}${b.start_time}${b.id}`))
  const ongoing = planned.find(item => item.activity_date === today && item.start_time <= time && item.end_time > time) || null
  const next = planned.find(item =>
    item.id !== ongoing?.id &&
    (item.activity_date > today || (item.activity_date === today && (ongoing ? item.start_time > time : item.start_time >= time)))
  ) || null
  const elapsed = planned.filter(item =>
    item.id !== ongoing?.id &&
    (item.activity_date < today || (item.activity_date === today && item.end_time <= time))
  )
  return { ongoing, next, elapsed }
}

export function formatRecapText(trip, itineraries, expenses, categories, checklists = []) {
  const recap = tripRecap(trip, itineraries, expenses, categories)
  const checked = checklists.filter(item => item.is_checked).length
  const lines = [
    `*${trip.name}* (${trip.destination})`,
    `${dateLabel(trip.start_date)} – ${dateLabel(trip.end_date)} · ${tripStatus(trip)}`,
    '',
    `Budget: ${money(recap.budget)}`,
    `Realisasi: ${money(recap.actual)}`,
    `Sisa aktual: ${money(recap.actualRemaining)}`,
    `Proyeksi akhir: ${money(recap.projected)} (sisa ${money(recap.projectedRemaining)})`,
    `Agenda: ${recap.done}/${recap.activityCount} selesai${recap.skipped ? ` (${recap.skipped} dilewati)` : ''}`,
    `Checklist: ${checked}/${checklists.length} selesai`
  ]
  const usedCats = recap.categoryTotals.filter(item => item.actual > 0 || item.estimate > 0)
  if (usedCats.length) {
    lines.push('', '*Per kategori:*')
    for (const cat of usedCats) {
      lines.push(`• ${cat.name}: ${money(cat.actual)} (estimasi ${money(cat.estimate)})`)
    }
  }
  return lines.join('\n')
}
