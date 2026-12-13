import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const supabase = url && key && import.meta.env.VITE_DEMO_MODE !== 'true'
  ? createClient(url, key, { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } })
  : null

const result = async request => {
  const { data, error } = await request
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  return data
}

// ponytail: Adapter mengikuti bentuk data UI demo; ganti dengan ID kategori langsung ketika UI kategori diedit pada Milestone 3.
const categoryIndex = (categories, id) => categories.findIndex(item => item.id === id)
export const tripRepository = supabase && {
  async listTrips() { return result(supabase.from('trips').select('*').order('start_date', { ascending: false })) },
  async getTrip(id) {
    const trip = await result(supabase.from('trips').select('*').eq('id', id).single())
    const [categories, itineraries, expenses, checklists] = await Promise.all([
      result(supabase.from('expense_categories').select('*').eq('trip_id', id).order('sort_order')),
      result(supabase.from('itineraries').select('*').eq('trip_id', id).order('activity_date').order('start_time')),
      result(supabase.from('expenses').select('*').eq('trip_id', id).order('expense_date', { ascending: false })),
      result(supabase.from('checklists').select('*').eq('trip_id', id).order('sort_order'))
    ])
    return { trip, categories: categories.map(item => item.name), categoryRows: categories,
      itineraries: itineraries.map(item => ({ ...item, category: categoryIndex(categories, item.category_id) })),
      expenses: expenses.map(item => ({ ...item, category: categoryIndex(categories, item.category_id) })), checklists }
  },
  async saveTrip(payload, displayName) {
    const id = await result(supabase.rpc('create_trip', {
      p_name: payload.name, p_destination: payload.destination, p_start_date: payload.start_date,
      p_end_date: payload.end_date, p_timezone: 'Asia/Jakarta', p_budget_total: payload.budget_total,
      p_display_name: displayName
    }))
    return { ...payload, id }
  },
  async save(kind, payload, categories) {
    const table = { itinerary: 'itineraries', expense: 'expenses', checklist: 'checklists' }[kind]
    if (!table) throw new Error('Data tidak dikenal.')
    const fields = kind === 'itinerary'
      ? ['trip_id','category_id','activity_date','start_time','end_time','title','location_name','maps_url','notes','estimated_cost','status']
      : kind === 'expense' ? ['trip_id','itinerary_id','category_id','title','amount','expense_date','notes']
        : ['trip_id','title','group_name','is_checked','sort_order']
    const row = { ...payload }
    if (kind !== 'checklist') {
      row.category_id = categories[row.category]?.id ?? null
      if (kind === 'expense' && !row.category_id) throw new Error('Pilih kategori yang valid.')
      if (kind === 'itinerary') { row.maps_url ||= null; row.location_name ||= null; row.notes ||= null }
      if (kind === 'expense') row.notes ||= null
    }
    const data = Object.fromEntries(fields.filter(field => field in row).map(field => [field,row[field]]))
    const query = payload.id
      ? supabase.from(table).update(Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'trip_id'))).eq('id',payload.id).eq('trip_id',payload.trip_id).select('id').single()
      : supabase.from(table).insert(data).select('id').single()
    return result(query)
  },
  async remove(kind, tripId, id) {
    const table = { itinerary: 'itineraries', expense: 'expenses', checklist: 'checklists' }[kind]
    if (!table) throw new Error('Data tidak dikenal.')
    return result(supabase.from(table).delete().eq('trip_id',tripId).eq('id',id).select('id').single())
  },
  async deleteTrip(id, confirmationName) {
    return result(supabase.rpc('delete_trip', { p_id: id, p_confirmation_name: confirmationName }))
  }
}
