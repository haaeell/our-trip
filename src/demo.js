const trip = { id: 'jogja', owner_id: 'demo-owner', name: 'Jogja Trip 2026', destination: 'Yogyakarta', start_date: '2026-12-25', end_date: '2026-12-27', timezone: 'Asia/Jakarta', budget_total: 3000000, archived_at: null }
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
let state = {
  trips: [trip],
  categories: { jogja: categories },
  members: { jogja: [{ trip_id: 'jogja', user_id: 'demo-owner', display_name: 'Saya (Demo)', role: 'owner' }] },
  itineraries: activities,
  expenses: [],
  checklists: checklist
}
const clone = value => structuredClone(value)
const uid = () => crypto.randomUUID()
const pause = () => new Promise(resolve => setTimeout(resolve, 120))
const categoryRowsFor = (tripId, names) => names.map((name, index) => ({ id: `demo-cat-${index}`, trip_id: tripId, name, sort_order: index }))

export const demoRepository = {
  async listTrips() { await pause(); return clone(state.trips) },
  async getTrip(id) {
    await pause()
    const found = state.trips.find(item => item.id === id)
    if (!found) throw new Error('Perjalanan tidak ditemukan.')
    const names = state.categories[id] || []
    return clone({
      trip: found,
      categories: names,
      categoryRows: categoryRowsFor(id, names),
      members: state.members[id] || [],
      itineraries: state.itineraries.filter(item => item.trip_id === id),
      expenses: state.expenses.filter(item => item.trip_id === id),
      checklists: state.checklists.filter(item => item.trip_id === id)
    })
  },
  async saveTrip(payload, displayName = 'Saya (Demo)') {
    await pause()
    const item = { ...payload, id: uid(), owner_id: 'demo-owner', timezone: payload.timezone || 'Asia/Jakarta', archived_at: null }
    state.trips.push(item)
    state.categories[item.id] = [...categories]
    state.members[item.id] = [{ trip_id: item.id, user_id: 'demo-owner', display_name: displayName, role: 'owner' }]
    return clone(item)
  },
  async updateTrip(id, payload) {
    await pause()
    const index = state.trips.findIndex(item => item.id === id)
    if (index === -1) throw new Error('Perjalanan tidak ditemukan.')
    const current = state.trips[index]
    if (current.archived_at) throw new Error('Trip arsip hanya bisa dipulihkan atau dihapus.')
    const outside = state.itineraries.some(item => item.trip_id === id && (item.activity_date < payload.start_date || item.activity_date > payload.end_date))
    if (outside) throw new Error('Tanggal baru mengeluarkan kegiatan yang sudah ada.')
    state.trips[index] = {
      ...current,
      name: payload.name.trim(),
      destination: payload.destination.trim(),
      start_date: payload.start_date,
      end_date: payload.end_date,
      timezone: payload.timezone || current.timezone || 'Asia/Jakarta',
      budget_total: payload.budget_total
    }
    return clone(state.trips[index])
  },
  async archiveTrip(id) {
    await pause()
    const found = state.trips.find(item => item.id === id)
    if (!found) throw new Error('Perjalanan tidak ditemukan.')
    found.archived_at = found.archived_at || new Date().toISOString()
  },
  async restoreTrip(id) {
    await pause()
    const found = state.trips.find(item => item.id === id)
    if (!found) throw new Error('Perjalanan tidak ditemukan.')
    found.archived_at = null
  },
  async saveCategory(tripId, payload) {
    await pause()
    const tripItem = state.trips.find(item => item.id === tripId)
    if (!tripItem || tripItem.archived_at) throw new Error('Trip tidak ditemukan atau diarsipkan.')
    const names = state.categories[tripId] || []
    const clean = String(payload.name || '').trim()
    if (!clean || clean.length > 80) throw new Error('Nama kategori harus 1–80 karakter.')
    const targetIndex = payload.index ?? -1
    if (names.some((name, idx) => idx !== targetIndex && name.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Nama kategori sudah digunakan.')
    }
    if (targetIndex >= 0 && targetIndex < names.length) names[targetIndex] = clean
    else names.push(clean)
    state.categories[tripId] = names
  },
  async removeCategory(tripId, categoryId) {
    await pause()
    const tripItem = state.trips.find(item => item.id === tripId)
    if (!tripItem || tripItem.archived_at) throw new Error('Trip tidak ditemukan atau diarsipkan.')
    const names = state.categories[tripId] || []
    const index = Number(String(categoryId).replace('demo-cat-', ''))
    if (!Number.isInteger(index) || index < 0 || index >= names.length) throw new Error('Kategori tidak ditemukan.')
    if (names.length <= 1) throw new Error('Sisakan minimal satu kategori.')
    const usedByItinerary = state.itineraries.some(item => item.trip_id === tripId && item.category === index)
    const usedByExpense = state.expenses.some(item => item.trip_id === tripId && item.category === index)
    if (usedByItinerary || usedByExpense) throw new Error('Kategori masih dipakai oleh kegiatan atau pengeluaran. Pindahkan dulu sebelum menghapus.')
    names.splice(index, 1)
    for (const row of state.itineraries) if (row.trip_id === tripId && row.category > index) row.category -= 1
    for (const row of state.expenses) if (row.trip_id === tripId && row.category > index) row.category -= 1
  },
  async listInvites() { await pause(); return [] },
  async createInvite() { throw new Error('Tautan undangan multi-akun hanya tersedia saat terhubung ke Supabase.') },
  async revokeInvite() { throw new Error('Tautan undangan multi-akun hanya tersedia saat terhubung ke Supabase.') },
  async joinTrip() { throw new Error('Gabung perjalanan membutuhkan akun Supabase aktif.') },
  async removeMember() { throw new Error('Pengelolaan anggota multi-akun membutuhkan Supabase aktif.') },
  async leaveTrip() { throw new Error('Keluar dari trip membutuhkan Supabase aktif.') },
  async save(kind, payload) {
    await pause()
    const key = { itinerary: 'itineraries', expense: 'expenses', checklist: 'checklists' }[kind]
    const tripItem = state.trips.find(item => item.id === payload.trip_id)
    if (!key || !tripItem) throw new Error('Perjalanan tidak ditemukan.')
    if (tripItem.archived_at) throw new Error('Perjalanan yang diarsipkan tidak dapat diubah.')
    const index = state[key].findIndex(item => item.id === payload.id && item.trip_id === payload.trip_id)
    const item = { ...payload, id: payload.id || uid() }
    if (index === -1) state[key].push(item)
    else state[key][index] = item
    return clone(item)
  },
  async remove(kind, tripId, id) {
    await pause()
    const key = { itinerary: 'itineraries', expense: 'expenses', checklist: 'checklists' }[kind]
    const tripItem = state.trips.find(item => item.id === tripId)
    if (!key || !tripItem) throw new Error('Data tidak dikenal.')
    if (tripItem.archived_at) throw new Error('Perjalanan yang diarsipkan tidak dapat diubah.')
    if (kind === 'itinerary') state.expenses = state.expenses.filter(item => !(item.trip_id === tripId && item.itinerary_id === id))
    state[key] = state[key].filter(item => !(item.trip_id === tripId && item.id === id))
  },
  async deleteTrip(id, confirmationName) {
    await pause()
    const found = state.trips.find(item => item.id === id)
    if (!found) throw new Error('Perjalanan tidak ditemukan.')
    if (found.name !== confirmationName) throw new Error('Nama konfirmasi tidak cocok.')
    state.trips = state.trips.filter(item => item.id !== id)
    delete state.categories[id]
    delete state.members[id]
    state.itineraries = state.itineraries.filter(item => item.trip_id !== id)
    state.expenses = state.expenses.filter(item => item.trip_id !== id)
    state.checklists = state.checklists.filter(item => item.trip_id !== id)
  }
}
