import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const supabase = url && key && import.meta.env.VITE_DEMO_MODE !== 'true'
  ? createClient(url, key, { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } })
  : null

const result = async (request, { staleOnEmpty = false } = {}) => {
  const { data, error } = await request
  if (error) {
    if (staleOnEmpty && error.code === 'PGRST116') {
      throw Object.assign(new Error('Data ini baru saja diubah atau dihapus anggota lain. Memuat versi terbaru…'), { code: 'STALE_DATA' })
    }
    throw Object.assign(new Error(error.message), { code: error.code })
  }
  return data
}

const categoryIndex = (categories, id) => categories.findIndex(item => item.id === id)
export const tripRepository = supabase && {
  async listTrips() { return result(supabase.from('trips').select('*').order('start_date', { ascending: false })) },
  async getTrip(id) {
    const trip = await result(supabase.from('trips').select('*').eq('id', id).single())
    const [categories, members, itineraries, expenses, checklists] = await Promise.all([
      result(supabase.from('expense_categories').select('*').eq('trip_id', id).order('sort_order').order('created_at')),
      result(supabase.from('trip_members').select('trip_id,user_id,display_name,role,created_at').eq('trip_id', id).order('created_at')),
      result(supabase.from('itineraries').select('*').eq('trip_id', id).order('activity_date').order('start_time')),
      result(supabase.from('expenses').select('*').eq('trip_id', id).order('expense_date', { ascending: false })),
      result(supabase.from('checklists').select('*').eq('trip_id', id).order('sort_order'))
    ])
    const sortedMembers = [...members].sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.created_at.localeCompare(b.created_at)))
    return {
      trip,
      categories: categories.map(item => item.name),
      categoryRows: categories,
      members: sortedMembers,
      itineraries: itineraries.map(item => ({ ...item, category: categoryIndex(categories, item.category_id) })),
      expenses: expenses.map(item => ({ ...item, category: categoryIndex(categories, item.category_id) })),
      checklists
    }
  },
  async saveTrip(payload, displayName) {
    const id = await result(supabase.rpc('create_trip', {
      p_name: payload.name, p_destination: payload.destination, p_start_date: payload.start_date,
      p_end_date: payload.end_date, p_timezone: payload.timezone || 'Asia/Jakarta', p_budget_total: payload.budget_total,
      p_display_name: displayName
    }))
    return { ...payload, id }
  },
  async updateTrip(id, payload) {
    return result(supabase.rpc('update_trip', {
      p_id: id, p_name: payload.name, p_destination: payload.destination,
      p_start_date: payload.start_date, p_end_date: payload.end_date,
      p_timezone: payload.timezone || 'Asia/Jakarta', p_budget_total: payload.budget_total
    }))
  },
  async archiveTrip(id) { return result(supabase.rpc('archive_trip', { p_id: id })) },
  async restoreTrip(id) { return result(supabase.rpc('restore_trip', { p_id: id })) },
  async saveCategory(tripId, payload) {
    const clean = String(payload.name || '').trim()
    if (!clean || clean.length > 80) throw new Error('Nama kategori harus 1–80 karakter.')
    try {
      if (payload.id) {
        let query = supabase.from('expense_categories')
          .update({ name: clean })
          .eq('id', payload.id)
          .eq('trip_id', tripId)
        if (payload.updated_at) query = query.eq('updated_at', payload.updated_at)
        return await result(query.select('id').single(), { staleOnEmpty: !!payload.updated_at })
      }
      return await result(supabase.from('expense_categories')
        .insert({ trip_id: tripId, name: clean, sort_order: payload.sort_order ?? 0 })
        .select('id').single())
    } catch (error) {
      if (error.code === '23505') throw Object.assign(new Error('Nama kategori sudah digunakan.'), { code: error.code })
      throw error
    }
  },
  async removeCategory(tripId, categoryId) {
    try {
      return await result(supabase.from('expense_categories').delete().eq('trip_id', tripId).eq('id', categoryId).select('id').single())
    } catch (error) {
      if (error.code === '23503') throw Object.assign(new Error('Kategori masih dipakai oleh kegiatan atau pengeluaran. Pindahkan dulu sebelum menghapus.'), { code: error.code })
      throw error
    }
  },
  async listInvites(tripId) {
    const rows = await result(supabase.rpc('list_trip_invites', { p_trip_id: tripId }))
    return [...(rows || [])].sort((a, b) => b.created_at.localeCompare(a.created_at))
  },
  async createInvite(tripId) {
    const rows = await result(supabase.rpc('create_trip_invite', { p_trip_id: tripId }))
    if (!rows?.length) throw new Error('Gagal membuat tautan undangan.')
    return rows[0]
  },
  async revokeInvite(inviteId) {
    return result(supabase.rpc('revoke_trip_invite', { p_id: inviteId }))
  },
  async joinTrip(token, displayName) {
    return result(supabase.rpc('join_trip', { p_token: token, p_display_name: displayName }))
  },
  async removeMember(tripId, userId) {
    return result(supabase.rpc('remove_trip_member', { p_trip_id: tripId, p_user_id: userId }))
  },
  async leaveTrip(tripId) {
    return result(supabase.rpc('leave_trip', { p_trip_id: tripId }))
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
    if (payload.id) {
      let query = supabase.from(table)
        .update(Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'trip_id')))
        .eq('id', payload.id)
        .eq('trip_id', payload.trip_id)
      if (payload.updated_at) query = query.eq('updated_at', payload.updated_at)
      return result(query.select('id').single(), { staleOnEmpty: !!payload.updated_at })
    }
    return result(supabase.from(table).insert(data).select('id').single())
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

export function subscribeTrip(tripId, { onChange, onStatus } = {}) {
  if (!supabase || !tripId) return () => {}
  const notify = table => () => onChange?.(table)
  let channel = supabase.channel(`trip-sync:${tripId}:${Date.now()}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` }, notify('trips'))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'trips' }, notify('trips'))
  for (const table of ['trip_members', 'expense_categories', 'itineraries', 'expenses', 'checklists']) {
    channel = channel
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter: `trip_id=eq.${tripId}` }, notify(table))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `trip_id=eq.${tripId}` }, notify(table))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, notify(table))
  }
  channel.subscribe((status, err) => onStatus?.(status, err))
  return () => { supabase.removeChannel(channel) }
}
