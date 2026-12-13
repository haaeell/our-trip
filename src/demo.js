const trip = { id: 'jogja', name: 'Jogja Trip 2026', destination: 'Yogyakarta', start_date: '2026-12-25', end_date: '2026-12-27', timezone: 'Asia/Jakarta', budget_total: 3000000 }
const categories = ['Transportasi', 'Makanan & Minuman', 'Penginapan', 'Wisata & Tiket', 'Oleh-oleh & Lainnya']
const activities = [
  ['02:00', '03:00', 'Tiba di Jogja', 0, 0], ['03:00', '07:00', 'Istirahat', 2, 0],
  ['07:00', '08:30', 'Sarapan Kopi Klotok', 1, 100000], ['08:30', '09:30', 'Perjalanan ke Palagan', 0, 0],
  ['09:30', '10:30', 'Palagan Milk and Matcha', 1, 80000], ['10:30', '11:00', 'Perjalanan ke Ayam Artomoro', 0, 0],
  ['11:00', '12:00', 'Makan Ayam Artomoro', 1, 120000], ['13:00', '15:00', 'Ibarbo Park', 3, 200000]
].map(([start_time, end_time, title, category, estimated_cost], index) => ({
  id: `activity-${index}`, trip_id: trip.id, activity_date: trip.start_date, start_time, end_time, title,
  category, estimated_cost, status: 'planned', location_name: '', maps_url: '', notes: ''
}))
const checklist = ['Pakaian', 'Charger & powerbank', 'Peralatan mandi', 'Obat-obatan', 'Booking penginapan', 'Cek kendaraan', 'Siapkan uang tunai', 'Simpan tiket/reservasi']
  .map((title, index) => ({ id: `check-${index}`, trip_id: trip.id, title, group_name: index < 4 ? 'Barang bawaan' : 'Persiapan', is_checked: index < 2 }))

// ponytail: Data demo hidup di memori; reload mengembalikan fixture. Ganti repository saat integrasi Supabase.
let state = { trips: [trip], categories: { jogja: categories }, itineraries: activities, expenses: [], checklists: checklist }
const clone = value => structuredClone(value)
const uid = () => crypto.randomUUID()
const pause = () => new Promise(resolve => setTimeout(resolve, 120))

export const demoRepository = {
  async listTrips() { await pause(); return clone(state.trips) },
  async getTrip(id) {
    await pause()
    const found = state.trips.find(item => item.id === id)
    if (!found) throw new Error('Perjalanan tidak ditemukan.')
    return clone({ trip: found, categories: state.categories[id] || [], itineraries: state.itineraries.filter(item => item.trip_id === id), expenses: state.expenses.filter(item => item.trip_id === id), checklists: state.checklists.filter(item => item.trip_id === id) })
  },
  async saveTrip(payload) {
    await pause()
    const item = { ...payload, id: uid(), timezone: 'Asia/Jakarta' }
    state.trips.push(item)
    state.categories[item.id] = [...categories]
    return clone(item)
  },
  async save(kind, payload) {
    await pause()
    const key = { itinerary: 'itineraries', expense: 'expenses', checklist: 'checklists' }[kind]
    if (!key || !state.trips.some(item => item.id === payload.trip_id)) throw new Error('Perjalanan tidak ditemukan.')
    const index = state[key].findIndex(item => item.id === payload.id && item.trip_id === payload.trip_id)
    const item = { ...payload, id: payload.id || uid() }
    if (index === -1) state[key].push(item)
    else state[key][index] = item
    return clone(item)
  },
  async remove(kind, tripId, id) {
    await pause()
    const key = { itinerary: 'itineraries', expense: 'expenses', checklist: 'checklists' }[kind]
    if (!key) throw new Error('Data tidak dikenal.')
    if (kind === 'itinerary' && state.expenses.some(item => item.trip_id === tripId && item.itinerary_id === id)) throw new Error('Lepaskan atau pindahkan pengeluaran terkait dahulu.')
    state[key] = state[key].filter(item => !(item.trip_id === tripId && item.id === id))
  },
  async deleteTrip(id, confirmationName) {
    await pause()
    const found = state.trips.find(item => item.id === id)
    if (!found) throw new Error('Perjalanan tidak ditemukan.')
    if (found.name !== confirmationName) throw new Error('Nama konfirmasi tidak cocok.')
    state.trips = state.trips.filter(item => item.id !== id)
    delete state.categories[id]
    state.itineraries = state.itineraries.filter(item => item.trip_id !== id)
    state.expenses = state.expenses.filter(item => item.trip_id !== id)
    state.checklists = state.checklists.filter(item => item.trip_id !== id)
  }
}
