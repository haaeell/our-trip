import { test } from 'node:test'
import assert from 'node:assert/strict'
import { amount, budgetSummary, tripRecap, localDate, overlaps, safeMaps, tripStatus, isValidInviteToken, activitiesOutsideTripDates, travelOverviewAgenda, formatRecapText } from '../src/domain.js'
import { demoRepository } from '../src/demo.js'
import { displayCurrencyInput, parseCurrencyInput } from '../src/currency-input.js'
import { allowedPushEndpoint } from '../src/push.js'
import { clearOfflineCache, isNetworkError, readTripSnapshot, readTripsSnapshot, saveTripSnapshot, saveTripsSnapshot } from '../src/offline-cache.js'

test('input rupiah memisahkan tampilan dan nominal integer tanpa menerima desimal', () => {
  assert.equal(parseCurrencyInput('Rp 1.250.000'), '1250000')
  assert.equal(parseCurrencyInput('1250000'), '1250000')
  assert.equal(parseCurrencyInput('Rp 12,50'), null)
  assert.equal(parseCurrencyInput('12.5'), null)
  assert.equal(parseCurrencyInput('9007199254740992'), null)
  assert.match(displayCurrencyInput('1250000'), /^Rp\s*1\.250\.000$/)
  assert.equal(displayCurrencyInput(''), '')
})

test('pengirim push hanya menerima endpoint layanan browser yang dikenal', () => {
  assert.equal(allowedPushEndpoint('https://web.push.apple.com/q/abc'), true)
  assert.equal(allowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc'), true)
  assert.equal(allowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc'), true)
  assert.equal(allowedPushEndpoint('https://127.0.0.1/internal'), false)
  assert.equal(allowedPushEndpoint('https://web.push.apple.com.evil.example/abc'), false)
  assert.equal(allowedPushEndpoint('http://fcm.googleapis.com/abc'), false)
})

test('rumus contoh, pembayaran di muka, status, transaksi tanpa kegiatan', () => {
  const trip = { budget_total: 3000000 }
  const items = [100000, 80000, 120000, 200000].map((estimated_cost, index) => ({ id: String(index), estimated_cost, status: index === 3 ? 'planned' : 'done' }))
  const expenses = [85000, 95000, 110000].map((value, index) => ({ amount: value, itinerary_id: String(index) }))
  expenses.push({ amount: 20000, itinerary_id: null })
  assert.deepEqual(Object.values(budgetSummary(trip, items, expenses)).slice(0, 7), [3000000, 500000, 310000, 200000, 510000, 2690000, 2490000])
  expenses.push({ amount: 50000, itinerary_id: '3' })
  assert.equal(budgetSummary(trip, items, expenses).projected, 510000)
  assert.equal(budgetSummary(trip, items, expenses).remainingEstimate, 150000)
  items[3].status = 'skipped'
  assert.equal(budgetSummary(trip, items, expenses).actual, 360000)
  assert.equal(budgetSummary(trip, items, expenses).remainingEstimate, 0)
  assert.equal(budgetSummary({ budget_total: 0 }, [], expenses).percent, null)
  assert.equal(budgetSummary({ budget_total: 0 }, [], expenses).actualRemaining, -360000)
})

test('batas input, total aman, tanggal timezone, overlap, tautan', () => {
  for (const value of ['-1', '1.2', 'abc', '9007199254740992', '']) assert.throws(() => amount(value))
  assert.throws(() => amount('0', { positive: true }))
  assert.throws(() => budgetSummary({ budget_total: 0 }, [], [{ amount: Number.MAX_SAFE_INTEGER }, { amount: 1 }]))
  assert.equal(localDate('Asia/Jakarta', new Date('2026-12-24T18:00:00Z')), '2026-12-25')
  assert.equal(tripStatus({ start_date: '2026-12-25', end_date: '2026-12-27', timezone: 'Asia/Jakarta' }, '2026-12-24'), '1 hari lagi')
  assert.equal(overlaps([{ id: '1', activity_date: '2026-12-25', start_time: '07:00', end_time: '08:30', status: 'planned' }], { activity_date: '2026-12-25', start_time: '08:00', end_time: '09:00' }), true)
  assert.match(safeMaps('javascript:alert(1)', 'Jogja'), /^https:\/\/www.google.com\/maps/)
})

test('rekap harian memisahkan tanggal transaksi dan tanggal agenda tanpa menghitung ganda uang muka', () => {
  const trip = { start_date: '2026-12-25', end_date: '2026-12-26', budget_total: 500000 }
  const itineraries = [
    { id: 'a', activity_date: '2026-12-25', estimated_cost: 100000, status: 'planned', category: 0 },
    { id: 'b', activity_date: '2026-12-26', estimated_cost: 80000, status: 'done', category: 1 }
  ]
  const expenses = [
    { itinerary_id: 'a', expense_date: '2026-12-24', amount: 30000, category: 0 },
    { itinerary_id: 'a', expense_date: '2026-12-25', amount: 20000, category: 0 },
    { itinerary_id: 'b', expense_date: '2026-12-26', amount: 70000, category: 1 },
    { itinerary_id: null, expense_date: '2026-12-27', amount: 10000, category: 1 }
  ]
  const recap = tripRecap(trip, itineraries, expenses, ['Transportasi', 'Makanan'])
  assert.deepEqual(recap.days.map(day => [day.estimate, day.actual, day.remainingEstimate, day.projected]), [[100000, 20000, 50000, 70000], [80000, 70000, 0, 70000]])
  assert.equal(recap.actual, 130000)
  assert.equal(recap.projected, 180000)
  assert.equal(recap.before, 30000)
  assert.equal(recap.after, 10000)
  assert.equal(recap.unlinked, 10000)
  assert.deepEqual(recap.categoryTotals.map(item => item.actual), [50000, 80000])
})

test('demo repository: simpan, baca, hapus kegiatan ikut menghapus biaya terkait', async () => {
  const item = await demoRepository.save('itinerary', { trip_id: 'jogja', activity_date: '2026-12-26', start_time: '10:00', end_time: '11:00', title: 'Kegiatan uji', category: 0, estimated_cost: 10000, status: 'planned' })
  const expense = await demoRepository.save('expense', { trip_id: 'jogja', title: 'Tiket uji', amount: 4000, expense_date: '2026-12-24', category: 0, itinerary_id: item.id })
  const unlinked = await demoRepository.save('expense', { trip_id: 'jogja', title: 'Parkir uji', amount: 2000, expense_date: '2026-12-24', category: 0, itinerary_id: null })
  const trip = await demoRepository.getTrip('jogja')
  assert.equal(budgetSummary(trip.trip, trip.itineraries, trip.expenses).remainingEstimate, 506000)
  await demoRepository.remove('itinerary', 'jogja', item.id)
  const after = await demoRepository.getTrip('jogja')
  assert.equal(after.itineraries.some(row => row.id === item.id), false)
  assert.equal(after.expenses.some(row => row.id === expense.id), false)
  assert.equal(after.expenses.some(row => row.id === unlinked.id), true)
  await demoRepository.remove('expense', 'jogja', unlinked.id)
})

test('validasi token undangan, rentang tanggal trip, kategori, dan arsip demo', async () => {
  assert.equal(isValidInviteToken('a'.repeat(64)), true)
  assert.equal(isValidInviteToken('A'.repeat(64)), false)
  assert.equal(isValidInviteToken('abc'), false)
  const outside = activitiesOutsideTripDates(
    [{ activity_date: '2026-12-25' }, { activity_date: '2026-12-27' }],
    '2026-12-26',
    '2026-12-27'
  )
  assert.equal(outside.length, 1)

  await demoRepository.saveCategory('jogja', { name: 'Kuliner Malam' })
  const beforeDelete = await demoRepository.getTrip('jogja')
  const added = beforeDelete.categoryRows.find(row => row.name === 'Kuliner Malam')
  assert.ok(added)
  await assert.rejects(() => demoRepository.removeCategory('jogja', beforeDelete.categoryRows[0].id), /masih dipakai/)
  await demoRepository.removeCategory('jogja', added.id)
  const afterDelete = await demoRepository.getTrip('jogja')
  assert.equal(afterDelete.categories.includes('Kuliner Malam'), false)

  await demoRepository.archiveTrip('jogja')
  await assert.rejects(() => demoRepository.save('checklist', { trip_id: 'jogja', title: 'Terkunci', group_name: 'Lainnya', is_checked: false }), /diarsipkan/)
  await demoRepository.restoreTrip('jogja')
})

test('travel mode overview memisahkan sedang berlangsung, berikutnya, dan lewat jam serta format teks rekap', () => {
  const trip = { name: 'Jogja Trip', destination: 'Yogyakarta', start_date: '2026-12-25', end_date: '2026-12-27', timezone: 'Asia/Jakarta', budget_total: 1000000 }
  const items = [
    { id: '1', activity_date: '2026-12-25', start_time: '07:00', end_time: '08:30', title: 'Sarapan', status: 'planned', estimated_cost: 50000, category: 0 },
    { id: '2', activity_date: '2026-12-25', start_time: '09:00', end_time: '11:00', title: 'Candi', status: 'planned', estimated_cost: 100000, category: 1 },
    { id: '3', activity_date: '2026-12-25', start_time: '12:00', end_time: '13:00', title: 'Makan Siang', status: 'planned', estimated_cost: 80000, category: 0 },
    { id: '4', activity_date: '2026-12-25', start_time: '06:00', end_time: '07:00', title: 'Check-in', status: 'done', estimated_cost: 0, category: 0 }
  ]
  // 2026-12-25T02:30:00Z = 09:30 WIB (Asia/Jakarta)
  const agenda = travelOverviewAgenda(trip, items, new Date('2026-12-25T02:30:00Z'))
  assert.equal(agenda.ongoing?.id, '2')
  assert.equal(agenda.next?.id, '3')
  assert.deepEqual(agenda.elapsed.map(item => item.id), ['1'])

  const text = formatRecapText(trip, items, [{ amount: 50000, itinerary_id: '4', category: 0 }], ['Makanan', 'Wisata'], [{ is_checked: true }, { is_checked: false }])
  assert.match(text, /\*Jogja Trip\* \(Yogyakarta\)/)
  assert.match(text, /Agenda: 1\/4 selesai/)
  assert.match(text, /Checklist: 1\/2 selesai/)
})

test('cache offline hanya-baca terisolasi per akun, dibersihkan saat logout, dan tidak menutupi error izin', () => {
  const store = new Map()
  const storage = {
    get length() { return store.size },
    key: index => [...store.keys()][index] ?? null,
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key)
  }
  saveTripsSnapshot('user-a', [{ id: 'trip-1', name: 'Trip A' }], storage)
  saveTripSnapshot('user-a', 'trip-1', { trip: { id: 'trip-1', name: 'Trip A' }, itineraries: [] }, storage)
  assert.equal(readTripsSnapshot('user-a', storage)?.trips.length, 1)
  assert.equal(readTripSnapshot('user-a', 'trip-1', storage)?.data.trip.name, 'Trip A')
  assert.equal(readTripSnapshot('user-b', 'trip-1', storage), null)

  clearOfflineCache(null, storage)
  assert.equal(readTripsSnapshot('user-a', storage), null)
  assert.equal(isNetworkError(new TypeError('Failed to fetch')), true)
  assert.equal(isNetworkError(Object.assign(new Error('permission denied'), { code: '42501' })), false)
})
