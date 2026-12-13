import Alpine from 'alpinejs'
import { createIcons, ArrowRight, ArrowUpRight, ArrowLeft, BarChart3, Bell, Download, Calendar, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleHelp, Compass, EllipsisVertical, ExternalLink, Eye, EyeOff, House, KeyRound, ListChecks, ListPlus, LockKeyhole, LogIn, LogOut, Mail, MailCheck, Map, MapPin, Navigation, Pencil, Plus, Receipt, RefreshCw, RotateCcw, Save, ShieldCheck, Trash2, UserPlus, Wallet, X } from 'lucide'
import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import './styles.css'
import { demoRepository } from './demo.js'
import { supabase, tripRepository } from './supabase.js'
import { amount, budgetSummary, tripRecap, dateLabel, localDate, money, overlaps, safeMaps, tripStatus } from './domain.js'
import { displayCurrencyInput, formatCurrencyEvent } from './currency-input.js'
import { pushSupported, currentPushState, enablePush, disablePush, clearLocalPush } from './push.js'

// ponytail: Demo tetap eksplisit dan in-memory. Produksi memakai repository Supabase tanpa fallback palsu.
const demo = import.meta.env.VITE_DEMO_MODE === 'true'
const configured = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
const repository = demo ? demoRepository : tripRepository

const icons = { ArrowRight, ArrowUpRight, ArrowLeft, BarChart3, Bell, Download, Calendar, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleHelp, Compass, EllipsisVertical, ExternalLink, Eye, EyeOff, House, KeyRound, ListChecks, ListPlus, LockKeyhole, LogIn, LogOut, Mail, MailCheck, Map, MapPin, Navigation, Pencil, Plus, Receipt, RefreshCw, RotateCcw, Save, ShieldCheck, Trash2, UserPlus, Wallet, X }
const refreshIcons = () => requestAnimationFrame(() => createIcons({ icons, attrs: { 'stroke-width': 1.8 } }))
const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || ''
const categoryPalette = ['#3f6fa3', '#b7791f', '#6b5b95', '#2f7d72', '#a85d6b']
const daysBetween = (start, end) => {
  const dates = []
  const date = new Date(`${start}T00:00:00Z`)
  const last = new Date(`${end}T00:00:00Z`)
  while (date <= last && dates.length < 366) {
    dates.push(date.toISOString().slice(0, 10))
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return dates
}

window.app = () => ({
  demoMode: demo,
  navEntries: [{ page: 'overview', label: 'Overview', icon: 'house' }, { page: 'itinerary', label: 'Itinerary', icon: 'map' }, { page: 'budget', label: 'Budget', icon: 'wallet' }, { page: 'checklist', label: 'Checklist', icon: 'list-checks' }, { page: 'recap', label: 'Rekap', icon: 'bar-chart-3' }],
  page: 'auth', trip: null, trips: [], itineraries: [], expenses: [], checklists: [], categories: [], selectedDay: '',
  expenseDay: '', expenseCategory: '', loading: true, error: '', toast: '', sheet: '', form: {}, formError: '', saving: false, removing: false, deletingId: '', deletingEntryId: '', exporting: false, pushBusy: false, pushEnabled: false, pushMessage: '', online: navigator.onLine, requestId: 0, lastNavigationHash: '', trigger: null, initialForm: '',
  confirmState: { open: false, title: '', message: '', confirmLabel: 'Lanjutkan', cancelLabel: 'Batal', tone: 'primary' }, confirmTrigger: null, confirmResolver: null,
  user: null, authMode: 'login', authEmail: '', authPassword: '', authConfirm: '', authDisplayName: '', authError: '', authNotice: '', authBusy: false, authShowPassword: false, categoryRows: [],
  money, dateLabel, safeMaps, tripStatus, displayCurrencyInput,
  updateCurrency(event, field) { this.form[field] = formatCurrencyEvent(event) },
  get pushAvailable() { return !demo && !!supabase && pushSupported(vapidPublicKey) },
  get pushHelp() {
    if (demo) return 'Mode demo tidak mengirim push. Aktifkan setelah data Supabase siap.'
    if (!vapidPublicKey) return 'Pengingat belum dikonfigurasi untuk project ini.'
    if (!this.pushAvailable) return 'Perangkat ini belum mendukung push. Di iPhone, buka aplikasi dari ikon Home Screen lalu coba lagi.'
    return this.pushEnabled ? 'Aktif di perangkat ini untuk agenda yang masih direncanakan.' : 'Aktifkan untuk menerima pengingat saat aplikasi ditutup.'
  },
  async refreshPushState() {
    if (!this.pushAvailable || !this.user) return
    const userId = this.user.id
    try { const enabled = await currentPushState(supabase, userId, vapidPublicKey); if (this.user?.id === userId) this.pushEnabled = enabled }
    catch (error) { this.pushMessage = error.code === 'PGRST205' ? 'Migration pengingat belum diterapkan.' : error.message }
  },
  async togglePush() {
    if (!this.pushAvailable || !this.user || this.pushBusy) return
    this.pushBusy = true; this.pushMessage = ''
    try {
      if (this.pushEnabled) { await disablePush(supabase, this.user.id); this.pushEnabled = false; this.notify('Pengingat di perangkat ini dimatikan.') }
      else { await enablePush(supabase, this.user.id, vapidPublicKey); this.pushEnabled = true; this.notify('Pengingat agenda aktif di perangkat ini.') }
    } catch (error) { this.pushMessage = error.code === 'PGRST205' ? 'Migration pengingat belum diterapkan.' : error.message }
    finally { this.pushBusy = false; this.$nextTick(refreshIcons) }
  },
  get authHeading() { return ({ login: 'Selamat datang kembali.', register: 'Buat akun Our Trip.', reset: 'Atur ulang sandi.', 'new-password': 'Buat kata sandi baru.' })[this.authMode] || '' },
  get authSubheading() { return ({ login: 'Masuk untuk melanjutkan rencana perjalananmu.', register: 'Satu akun untuk semua rencana bersama.', reset: 'Masukkan email akunmu, kami kirim tautan untuk membuat sandi baru.', 'new-password': 'Tentukan kata sandi baru untuk akunmu.' })[this.authMode] || '' },
  get authNote() { return this.authMode === 'reset' ? 'Kami hanya mengirim tautan aman ke email akunmu. Data perjalanan tetap privat.' : 'Kata sandi minimal 6 karakter. Data perjalanan hanya dapat diakses anggota trip.' },
  get summary() { return this.trip ? budgetSummary(this.trip, this.itineraries, this.expenses) : { actualRemaining: 0, projectedRemaining: 0, percent: null, budget: 0, actual: 0, estimated: 0 } },
  get recap() { return this.trip ? tripRecap(this.trip, this.itineraries, this.expenses, this.categories) : null },
  get days() { return this.trip ? daysBetween(this.trip.start_date, this.trip.end_date) : [] },
  get dayItems() { return this.itineraries.filter(item => item.activity_date === this.selectedDay).sort((a, b) => a.start_time.localeCompare(b.start_time) || a.id.localeCompare(b.id)) },
  dayCount(day) { return this.itineraries.filter(item => item.activity_date === day).length },
  dayDone(day) { return this.itineraries.filter(item => item.activity_date === day && item.status === 'done').length },
  dayEstimate(day) { return this.itineraries.filter(item => item.activity_date === day).reduce((n, item) => n + item.estimated_cost, 0) },
  dayActual(day) { return this.expenses.filter(item => item.expense_date === day).reduce((n, item) => n + item.amount, 0) },
  get checkedCount() { return this.checklists.filter(item => item.is_checked).length },
  get checklistGroups() { return ['Barang bawaan', 'Persiapan', 'Lainnya'].filter(group => this.checklists.some(item => item.group_name === group)) },
  get expenseDates() { return [...new Set(this.expenses.map(item => item.expense_date))].sort().reverse() },
  get filteredExpenses() { return this.expenses.filter(item => (!this.expenseDay || item.expense_date === this.expenseDay) && (this.expenseCategory === '' || item.category === Number(this.expenseCategory))).sort((a, b) => b.expense_date.localeCompare(a.expense_date)) },
  get nextActivity() {
    if (!this.trip) return null
    const now = new Date()
    const date = localDate(this.trip.timezone, now)
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: this.trip.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)
    const planned = this.itineraries.filter(item => item.status === 'planned').sort((a, b) => `${a.activity_date}${a.start_time}${a.id}`.localeCompare(`${b.activity_date}${b.start_time}${b.id}`))
    return planned.find(item => item.activity_date === date && item.start_time <= time && item.end_time > time) || planned.find(item => item.activity_date > date || item.activity_date === date && item.start_time >= time) || null
  },
  get sheetTitle() { return ({ trip: 'Buat perjalanan', itinerary: this.form.id ? 'Edit kegiatan' : 'Tambah kegiatan', expense: this.form.id ? 'Edit pengeluaran' : 'Catat pengeluaran', checklist: this.form.id ? 'Edit item' : 'Tambah item', about: 'Tentang demo' })[this.sheet] || '' },
  statusLabel(status) { return ({ planned: 'Direncanakan', done: 'Selesai', skipped: 'Dilewati' })[status] },
  activityActual(id) { return this.linkedExpenses(id).reduce((n, item) => n + item.amount, 0) },
  linkedExpenses(id) { return this.expenses.filter(item => item.itinerary_id === id) },
  categoryTotal(index) { return this.expenses.filter(item => item.category === index).reduce((n, item) => n + item.amount, 0) },
  categoryColor(index) { return categoryPalette[index % categoryPalette.length] },
  selectDay(day) {
    if (day === this.selectedDay) return
    this.selectedDay = day
    this.$nextTick(() => {
      refreshIcons()
      const overview = this.$refs.dayOverview
      const nav = this.$refs.dayNav
      if (overview && nav && overview.getBoundingClientRect().top < nav.getBoundingClientRect().bottom) {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: Math.max(0, overview.getBoundingClientRect().top + window.scrollY - nav.offsetHeight - 8), behavior: reduceMotion ? 'auto' : 'smooth' })
      }
    })
  },
  canDeleteTrip(item) { return demo || (!!item.owner_id && item.owner_id === this.user?.id) },
  async init() {
    if (!demo && !supabase) {
      this.loading = false
      this.error = configured ? 'Konfigurasi Supabase tidak valid. Periksa .env.local.' : 'Konfigurasi belum tersedia. Isi .env.local atau aktifkan VITE_DEMO_MODE=true.'
      refreshIcons()
      return
    }
    if (supabase) {
      try {
        const { data, error } = await supabase.auth.getUser()
        if (error && !/session missing/i.test(error.message)) throw error
        this.user = data.user
      } catch (error) { this.error = error.message; this.loading = false; return }
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') { clearLocalPush().catch(() => {}); this.pushEnabled = false; this.pushMessage = ''; this.requestId++; this.user = null; this.trip = null; this.trips = []; this.itineraries = []; this.expenses = []; this.checklists = []; this.categories = []; this.categoryRows = []; this.sheet = ''; this.go('#/auth') }
        else if (event === 'PASSWORD_RECOVERY') { this.user = session?.user; this.setAuthMode('new-password'); this.go('#/auth') }
        else if (session?.user && this.user?.id !== session.user.id) { clearLocalPush().catch(() => {}).then(() => this.refreshPushState()); this.pushEnabled = false; this.pushMessage = ''; this.requestId++; this.trip = null; this.trips = []; this.itineraries = []; this.expenses = []; this.checklists = []; this.categories = []; this.categoryRows = []; this.sheet = ''; this.user = session.user; this.go('#/trips') }
      })
      if (!this.user && !location.hash.startsWith('#/invite/')) history.replaceState(null, '', '#/auth')
      if (this.user && (!location.hash || location.hash === '#/auth')) history.replaceState(null, '', '#/trips')
    }
    if (!location.hash || location.hash === '#/') history.replaceState(null, '', '#/trips')
    await this.navigate()
    if (this.user) this.refreshPushState()
  },
  go(hash) { if (location.hash !== hash) location.hash = hash; this.navigate() },
  handleRouteClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const anchor = event.target.closest?.('a[href^="#/"]')
    if (!anchor || anchor.target && anchor.target !== '_self') return
    event.preventDefault()
    this.go(anchor.getAttribute('href'))
  },
  async navigate(fromHashChange = false) {
    if (!repository) return
    if (fromHashChange && this.lastNavigationHash === location.hash) return
    this.lastNavigationHash = location.hash
    const id = ++this.requestId
    const route = location.hash.match(/^#\/trips\/([^/]+)\/(overview|itinerary|budget|checklist|recap)$/)
    if (supabase && !this.user && location.hash !== '#/auth') { history.replaceState(null, '', '#/auth'); return this.navigate() }
    if (!route && !['#/trips', '#/auth'].includes(location.hash)) { history.replaceState(null, '', '#/trips'); return this.navigate() }
    const switching = !route || this.trip?.id !== route[1]
    this.page = route ? route[2] : location.hash === '#/auth' ? 'auth' : 'trips'
    this.loading = true; this.error = ''
    if (switching) this.trip = null
    window.scrollTo({ top: 0, behavior: 'instant' })
    try {
      const trips = supabase && !this.user ? [] : await repository.listTrips()
      if (id !== this.requestId) return
      this.trips = trips
      if (route) {
        const data = await repository.getTrip(route[1])
        if (id !== this.requestId) return
        Object.assign(this, data)
        const today = localDate(data.trip.timezone)
        if (switching || !this.days.includes(this.selectedDay)) this.selectedDay = this.days.includes(today) ? today : today < data.trip.start_date ? data.trip.start_date : data.trip.end_date
      }
    } catch (error) {
      if (id === this.requestId) {
        if (route && supabase && ['PGRST116', '42501'].includes(error.code)) { this.trip = null; this.go('#/trips'); this.notify('Perjalanan tidak tersedia atau akses telah dicabut.'); return }
        this.error = error.code === 'PGRST205' ? 'Database aplikasi belum disiapkan. Terapkan migration development yang sudah direview, lalu coba lagi.' : error.message
      }
    }
    finally { if (id === this.requestId) { this.loading = false; this.$nextTick(refreshIcons) } }
  },
  async exportRecap() {
    if (this.exporting || !this.trip) return
    this.exporting = true
    try {
      const tripId = this.trip.id
      const data = await repository.getTrip(tripId)
      if (this.trip?.id !== tripId) return
      const { downloadRecapPdf } = await import('./report-pdf.js')
      downloadRecapPdf(data)
      this.notify('PDF rekap berhasil diunduh.')
    } catch (error) { this.notify(`Gagal membuat PDF: ${error.message}`) }
    finally { this.exporting = false; this.$nextTick(refreshIcons) }
  },
  reload() { this.navigate() },
  setAuthMode(mode) {
    if (this.authBusy) return
    this.authMode = mode
    this.authError = ''; this.authNotice = ''
    this.authPassword = ''; this.authConfirm = ''; this.authShowPassword = false
  },
  async submitAuth() {
    if (this.authBusy || !supabase) return
    this.authError = ''; this.authNotice = ''
    if (['register', 'new-password'].includes(this.authMode) && this.authPassword !== this.authConfirm) {
      this.authError = 'Konfirmasi kata sandi belum cocok.'
      return
    }
    this.authBusy = true
    try {
      const email = this.authEmail.trim()
      let response
      if (this.authMode === 'new-password') response = await supabase.auth.updateUser({ password: this.authPassword })
      else if (this.authMode === 'reset') response = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/#/auth` })
      else if (this.authMode === 'register') response = await supabase.auth.signUp({ email, password: this.authPassword, options: { emailRedirectTo: `${location.origin}/#/trips` } })
      else response = await supabase.auth.signInWithPassword({ email, password: this.authPassword })
      if (response.error) throw response.error
      if (this.authMode === 'new-password') {
        this.user = response.data.user || this.user
        this.setAuthMode('login')
        this.notify('Kata sandi berhasil diperbarui.')
        this.go('#/trips')
      } else if (this.authMode === 'reset') {
        this.authPassword = ''
        this.authNotice = `Tautan reset dikirim ke ${email}. Periksa kotak masuk dan folder spam.`
      } else if (this.authMode === 'register' && !response.data.session) {
        this.authPassword = ''; this.authConfirm = ''
        this.authNotice = `Pendaftaran berhasil. Periksa ${email} untuk verifikasi akun.`
      } else {
        this.user = response.data.user
        this.go('#/trips')
        this.refreshPushState()
      }
      this.authPassword = ''
    } catch (error) { this.authError = error.message }
    finally { this.authBusy = false }
  },
  async logout() {
    if (!supabase) return
    if (this.pushEnabled && this.user) { try { await disablePush(supabase, this.user.id) } catch { await clearLocalPush().catch(() => {}) } }
    const { error } = await supabase.auth.signOut()
    if (error) this.notify(error.message)
  },
  notify(message) { this.toast = message; clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => this.toast = '', 3200) },
  openSheet(kind, item = null, linkedId = '') {
    this.trigger = document.activeElement
    this.sheet = kind; this.formError = ''
    const defaults = {
      trip: { name: '', destination: '', start_date: '', end_date: '', budget_total: '0' },
      itinerary: { title: '', activity_date: this.selectedDay, start_time: '09:00', end_time: '10:00', category: 0, estimated_cost: '0', status: 'planned', location_name: '', maps_url: '', notes: '' },
      expense: { title: '', expense_date: localDate(this.trip?.timezone), category: 0, amount: '', itinerary_id: linkedId, notes: '' },
      checklist: { title: '', group_name: 'Barang bawaan', is_checked: false }
    }
    this.form = { ...(defaults[kind] || {}), ...(item ? { ...item } : {}) }
    this.initialForm = JSON.stringify(this.form)
    this.$nextTick(() => { refreshIcons(); this.$refs.dialog.querySelector('input, button')?.focus() })
  },
  async closeSheet(force = false) {
    if (!this.sheet) return
    if (!force && this.sheet !== 'about' && JSON.stringify(this.form) !== this.initialForm) {
      const discard = await this.ask({ title: 'Buang perubahan?', message: 'Perubahan yang belum disimpan akan hilang.', confirmLabel: 'Buang perubahan', cancelLabel: 'Lanjut mengedit', tone: 'danger' })
      if (!discard) return
    }
    this.sheet = ''; this.formError = ''; this.$nextTick(() => this.trigger?.focus())
  },
  handleEscape() {
    if (this.confirmState.open) { this.resolveConfirm(false); return }
    this.closeSheet()
  },
  ask({ title = 'Konfirmasi', message = '', confirmLabel = 'Lanjutkan', cancelLabel = 'Batal', tone = 'primary' } = {}) {
    if (this.confirmResolver) this.resolveConfirm(false)
    this.confirmTrigger = document.activeElement
    this.confirmState = { open: true, title, message, confirmLabel, cancelLabel, tone }
    this.$nextTick(() => {
      refreshIcons()
      this.$refs.confirmDialog?.querySelector('[data-confirm-cancel]')?.focus()
    })
    return new Promise(resolve => { this.confirmResolver = resolve })
  },
  resolveConfirm(value) {
    if (!this.confirmState.open) return
    const resolve = this.confirmResolver
    const trigger = this.confirmTrigger
    this.confirmResolver = null
    this.confirmTrigger = null
    this.confirmState = { ...this.confirmState, open: false }
    this.$nextTick(() => { if (!this.confirmState.open) trigger?.focus() })
    resolve?.(value)
  },
  trapFocusWithin(event, root) {
    const elements = [...root.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(el => el.getClientRects().length)
    if (!elements.length) return
    if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements.at(-1).focus() }
    if (!event.shiftKey && document.activeElement === elements.at(-1)) { event.preventDefault(); elements[0].focus() }
  },
  trapFocus(event) { this.trapFocusWithin(event, this.$refs.dialog) },
  confirmTrapFocus(event) { this.trapFocusWithin(event, this.$refs.confirmDialog) },
  async submit() {
    if (this.saving || !this.online || this.trip?.archived_at) return
    this.formError = ''; this.saving = true
    try {
      const f = { ...this.form }
      let kind = this.sheet
      if (kind === 'trip') {
        f.name = f.name.trim(); f.destination = f.destination.trim()
        if (!demo && !this.authDisplayName.trim()) throw new Error('Isi nama tampilan Anda.')
        if (!f.name || !f.destination || !f.start_date || !f.end_date || f.start_date > f.end_date || (Date.parse(`${f.end_date}T00:00:00Z`) - Date.parse(`${f.start_date}T00:00:00Z`)) / 86400000 >= 366) throw new Error('Isi nama, destinasi, dan rentang tanggal yang valid (maksimal 366 hari).')
        f.budget_total = amount(f.budget_total)
        const saved = await repository.saveTrip(f, this.authDisplayName.trim() || this.user?.email?.split('@')[0] || 'Saya')
        this.closeSheet(true); this.go(`#/trips/${saved.id}/overview`)
      } else {
        f.trip_id = this.trip.id
        f.title = f.title.trim()
        if (!f.title) throw new Error('Judul tidak boleh kosong.')
        if (kind === 'itinerary') {
          if (f.activity_date < this.trip.start_date || f.activity_date > this.trip.end_date || !f.start_time || !f.end_time || f.start_time >= f.end_time) throw new Error('Tanggal atau rentang jam tidak valid.')
          f.estimated_cost = amount(f.estimated_cost)
          if (f.maps_url && !safeMaps(f.maps_url, '')) throw new Error('Gunakan tautan HTTPS yang valid.')
          if (overlaps(this.itineraries, f) && !(await this.ask({ title: 'Jadwal bertabrakan', message: 'Kegiatan ini beririsan dengan agenda lain di hari yang sama. Tetap simpan?', confirmLabel: 'Tetap simpan', cancelLabel: 'Periksa lagi', tone: 'primary' }))) return
        }
        if (kind === 'expense') {
          f.amount = amount(f.amount, { positive: true })
          if (!f.expense_date || !/^\d{4}-\d{2}-\d{2}$/.test(f.expense_date)) throw new Error('Pilih tanggal pengeluaran yang valid.')
          f.itinerary_id = f.itinerary_id || null
          if (f.itinerary_id && !this.itineraries.some(item => item.id === f.itinerary_id)) throw new Error('Kegiatan tidak ditemukan.')
        }
        if (kind === 'checklist' && !['Barang bawaan', 'Persiapan', 'Lainnya'].includes(f.group_name)) throw new Error('Kelompok tidak valid.')
        await repository.save(kind, f, this.categoryRows)
        this.closeSheet(true); await this.navigate(); this.notify(demo ? 'Perubahan tersimpan di demo.' : 'Perubahan tersimpan.')
      }
    } catch (error) { this.formError = error.message }
    finally { this.saving = false }
  },
  async removeEntry() {
    if (this.saving || !this.form.id || !this.online || this.trip?.archived_at) return
    const linked = this.sheet === 'itinerary' ? this.linkedExpenses(this.form.id) : []
    const linkedTotal = linked.reduce((n, item) => n + item.amount, 0)
    const title = { itinerary: 'Hapus kegiatan?', expense: 'Hapus pengeluaran?', checklist: 'Hapus item?' }[this.sheet] || 'Hapus item?'
    const message = this.sheet === 'itinerary'
      ? linked.length ? `“${this.form.title}” dan ${linked.length} pengeluaran terkait (${money(linkedTotal)}) akan dihapus permanen.` : `“${this.form.title}” akan dihapus permanen.`
      : this.sheet === 'expense' ? `“${this.form.title}” senilai ${money(Number(this.form.amount))} akan dihapus permanen.` : `“${this.form.title}” akan dihapus dari checklist.`
    if (!(await this.ask({ title, message, confirmLabel: this.sheet === 'itinerary' ? 'Hapus kegiatan' : 'Hapus', tone: 'danger' }))) return
    this.saving = true; this.removing = true; this.formError = ''
    try { await repository.remove(this.sheet, this.trip.id, this.form.id); this.closeSheet(true); await this.navigate(); this.notify(demo ? 'Item dihapus dari demo.' : 'Item dihapus.') }
    catch (error) { this.formError = error.message }
    finally { this.saving = false; this.removing = false }
  },
  async deleteItinerary(item) {
    if (this.saving || this.removing || this.deletingEntryId || !this.online || this.trip?.archived_at) {
      if (!this.online) this.notify('Tidak dapat menghapus kegiatan saat offline.')
      else if (this.trip?.archived_at) this.notify('Perjalanan yang diarsipkan tidak dapat diubah.')
      return
    }
    const linked = this.linkedExpenses(item.id)
    const linkedTotal = linked.reduce((n, expense) => n + expense.amount, 0)
    const hadLinked = linked.length > 0
    const message = hadLinked
      ? `“${item.title}” dan ${linked.length} pengeluaran terkait (${money(linkedTotal)}) akan dihapus permanen.`
      : `“${item.title}” akan dihapus permanen.`
    if (!(await this.ask({ title: 'Hapus kegiatan?', message, confirmLabel: 'Hapus kegiatan', tone: 'danger' }))) return
    this.deletingEntryId = item.id
    try {
      await repository.remove('itinerary', this.trip.id, item.id)
      await this.navigate()
      this.notify(demo ? (hadLinked ? 'Kegiatan dan biaya terkait dihapus dari demo.' : 'Kegiatan dihapus dari demo.') : (hadLinked ? 'Kegiatan dan biaya terkait dihapus.' : 'Kegiatan dihapus.'))
    } catch (error) { this.notify(error.message) }
    finally { this.deletingEntryId = ''; this.$nextTick(refreshIcons) }
  },
  async deleteTrip(item) {
    if (this.deletingId) return
    if (!this.online) return this.notify('Tidak dapat menghapus perjalanan saat offline.')
    if (!this.canDeleteTrip(item)) return this.notify('Hanya owner yang dapat menghapus perjalanan ini.')
    const confirmed = await this.ask({ title: 'Hapus perjalanan?', message: `“${item.name}” akan dihapus permanen.\n\nSeluruh itinerary, pengeluaran, checklist, dan anggota trip ikut terhapus. Tindakan ini tidak dapat dibatalkan.`, confirmLabel: 'Hapus perjalanan', tone: 'danger' })
    if (!confirmed) return
    this.deletingId = item.id
    try {
      await repository.deleteTrip(item.id, item.name)
      if (this.trip?.id === item.id) {
        this.trip = null; this.trips = []; this.itineraries = []; this.expenses = []; this.checklists = []
        this.categories = []; this.categoryRows = []; this.sheet = ''
        history.replaceState(null, '', '#/trips')
      }
      await this.navigate()
      this.notify(demo ? 'Perjalanan demo dihapus.' : 'Perjalanan dihapus.')
    } catch (error) { this.notify(error.message) }
    finally { this.deletingId = ''; this.$nextTick(refreshIcons) }
  },
  async toggleCheck(item) {
    if (!this.online || this.trip?.archived_at) { this.notify('Perjalanan tidak dapat diubah saat offline atau diarsipkan.'); return }
    try { await repository.save('checklist', { ...item, is_checked: !item.is_checked }, this.categoryRows); await this.navigate() }
    catch (error) { this.notify(error.message) }
  },
  async setStatus(item, status) {
    if (!this.online || this.trip?.archived_at) { this.notify('Perjalanan tidak dapat diubah saat offline atau diarsipkan.'); return }
    try { await repository.save('itinerary', { ...item, status }, this.categoryRows); await this.navigate(); this.notify('Status kegiatan diperbarui.') }
    catch (error) { this.notify(error.message) }
  }
})

Alpine.start()

if ('serviceWorker' in navigator && window.isSecureContext) {
  const registerSW = () => navigator.serviceWorker.register('/sw.js').catch(error => console.warn('PWA tidak dapat diaktifkan:', error))
  if (document.readyState === 'complete') registerSW()
  else window.addEventListener('load', registerSW, { once: true })
}
