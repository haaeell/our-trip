import Alpine from 'alpinejs'
import { createIcons, Archive, ArchiveRestore, ArrowRight, ArrowUpRight, ArrowLeft, BarChart3, Bell, Clock, Copy, Download, Calendar, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleHelp, Compass, EllipsisVertical, ExternalLink, Eye, EyeOff, FileText, House, KeyRound, Link2, ListChecks, ListPlus, LockKeyhole, LogIn, LogOut, Mail, MailCheck, Map, MapPin, Navigation, Pencil, Plus, Receipt, RefreshCw, RotateCcw, Save, Settings, Share2, ShieldCheck, SkipForward, Tag, Trash2, UserPlus, Users, Wallet, X } from 'lucide'
import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import './styles.css'
import { demoRepository } from './demo.js'
import { supabase, tripRepository, subscribeTrip } from './supabase.js'
import { activitiesOutsideTripDates, amount, budgetSummary, COMMON_TIMEZONES, dateLabel, formatRecapText, isValidInviteToken, localDate, money, overlaps, safeMaps, travelOverviewAgenda, tripRecap, tripStatus } from './domain.js'
import { displayCurrencyInput, formatCurrencyEvent } from './currency-input.js'
import { pushSupported, currentPushState, enablePush, disablePush, clearLocalPush } from './push.js'
import { clearOfflineCache, isNetworkError, readTripSnapshot, readTripsSnapshot, saveTripSnapshot, saveTripsSnapshot } from './offline-cache.js'

// ponytail: Demo tetap eksplisit dan in-memory. Produksi memakai repository Supabase tanpa fallback palsu.
const demo = import.meta.env.VITE_DEMO_MODE === 'true'
const configured = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
const repository = demo ? demoRepository : tripRepository

const icons = { Archive, ArchiveRestore, ArrowRight, ArrowUpRight, ArrowLeft, BarChart3, Bell, Clock, Copy, Download, Calendar, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleHelp, Compass, EllipsisVertical, ExternalLink, Eye, EyeOff, FileText, House, KeyRound, Link2, ListChecks, ListPlus, LockKeyhole, LogIn, LogOut, Mail, MailCheck, Map, MapPin, Navigation, Pencil, Plus, Receipt, RefreshCw, RotateCcw, Save, Settings, Share2, ShieldCheck, SkipForward, Tag, Trash2, UserPlus, Users, Wallet, X }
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
  page: 'auth', trip: null, trips: [], itineraries: [], expenses: [], checklists: [], categories: [], members: [], selectedDay: '',
  tripFilter: 'all',
  expenseDay: '', expenseCategory: '', loading: true, error: '', toast: '', sheet: '', form: {}, formError: '', saving: false, removing: false, deletingId: '', deletingEntryId: '', exporting: false, pushBusy: false, pushEnabled: false, pushMessage: '', online: navigator.onLine, requestId: 0, syncRequestId: 0, lastNavigationHash: '', trigger: null, initialForm: '',
  confirmState: { open: false, title: '', message: '', confirmLabel: 'Lanjutkan', cancelLabel: 'Batal', tone: 'primary' }, confirmTrigger: null, confirmResolver: null,
  user: null, authMode: 'login', authEmail: '', authPassword: '', authConfirm: '', authDisplayName: '', authError: '', authNotice: '', authBusy: false, authShowPassword: false, categoryRows: [],
  pendingInviteToken: '', inviteToken: '', inviteDisplayName: '', inviteBusy: false, inviteError: '',
  settingsForm: { name: '', destination: '', start_date: '', end_date: '', timezone: 'Asia/Jakarta', budget_total: '0' },
  settingsInitial: '', settingsSaving: false, settingsError: '', archiveBusy: false,
  newCategoryName: '', categoryBusy: false, categoryError: '',
  invites: [], invitesLoading: false, invitesError: '', latestInvite: null, inviteCreating: false, revokingInviteId: '', memberBusyId: '', leavingBusy: false,
  realtimeCleanup: null, realtimeTripId: '', realtimeStatus: 'idle', syncing: false, refreshTimer: null,
  usingOfflineCache: false, offlineCachedAt: '', offlineAuthFallback: false,
  money, dateLabel, safeMaps, tripStatus, displayCurrencyInput,
  updateCurrency(event, field) { this.form[field] = formatCurrencyEvent(event) },
  updateSettingsCurrency(event) { this.settingsForm.budget_total = formatCurrencyEvent(event) },
  get filteredTrips() {
    if (this.tripFilter === 'active') return this.trips.filter(item => !item.archived_at)
    if (this.tripFilter === 'archived') return this.trips.filter(item => !!item.archived_at)
    return this.trips
  },
  get activeTripCount() { return this.trips.filter(item => !item.archived_at).length },
  get archivedTripCount() { return this.trips.filter(item => !!item.archived_at).length },
  get isOwner() { return demo || (!!this.trip?.owner_id && this.trip.owner_id === this.user?.id) },
  get canEdit() { return !!this.trip && !this.trip.archived_at && this.online && !this.usingOfflineCache && !this.offlineAuthFallback },
  get offlineCachedLabel() {
    if (!this.offlineCachedAt) return ''
    try { return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(this.offlineCachedAt)) }
    catch { return '' }
  },
  expenseActivityTitle(itineraryId) {
    if (!itineraryId) return ''
    return this.itineraries.find(item => item.id === itineraryId)?.title || ''
  },
  get settingsDirty() { return JSON.stringify(this.settingsForm) !== this.settingsInitial },
  get timezoneOptions() {
    const current = this.settingsForm.timezone || this.trip?.timezone || 'Asia/Jakarta'
    if (COMMON_TIMEZONES.some(item => item.value === current)) return COMMON_TIMEZONES
    return [{ value: current, label: current }, ...COMMON_TIMEZONES]
  },
  get realtimeLabel() {
    if (demo) return 'Demo lokal'
    if (!this.online) return 'Offline'
    if (this.syncing) return 'Menyinkronkan…'
    if (this.realtimeStatus === 'live') return 'Sinkron langsung'
    if (this.realtimeStatus === 'connecting') return 'Menghubungkan…'
    if (this.realtimeStatus === 'error') return 'Sinkron tertunda'
    return 'Siap'
  },
  categoryUsageCount(index) {
    return this.itineraries.filter(item => item.category === index).length + this.expenses.filter(item => item.category === index).length
  },
  syncSettingsForm(force = false) {
    if (!this.trip) return
    if (!force && this.page === 'settings' && this.settingsDirty) return
    this.settingsForm = {
      name: this.trip.name || '',
      destination: this.trip.destination || '',
      start_date: this.trip.start_date || '',
      end_date: this.trip.end_date || '',
      timezone: this.trip.timezone || 'Asia/Jakarta',
      budget_total: String(this.trip.budget_total ?? 0)
    }
    this.settingsInitial = JSON.stringify(this.settingsForm)
  },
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
  get travelAgenda() { return travelOverviewAgenda(this.trip, this.itineraries) },
  get ongoingActivity() { return this.travelAgenda.ongoing },
  get nextActivity() { return this.travelAgenda.next },
  get elapsedActivities() { return this.travelAgenda.elapsed },
  get sheetTitle() { return ({ trip: 'Buat perjalanan', itinerary: this.form.id ? 'Edit kegiatan' : 'Tambah kegiatan', expense: this.form.id ? 'Edit pengeluaran' : 'Catat pengeluaran', checklist: this.form.id ? 'Edit item' : 'Tambah item', category: 'Edit kategori', about: 'Tentang demo' })[this.sheet] || '' },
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
  clearTripState() {
    this.stopRealtime()
    this.trip = null; this.trips = []; this.itineraries = []; this.expenses = []; this.checklists = []
    this.categories = []; this.categoryRows = []; this.members = []; this.invites = []; this.latestInvite = null
    this.settingsForm = { name: '', destination: '', start_date: '', end_date: '', timezone: 'Asia/Jakarta', budget_total: '0' }
    this.settingsInitial = ''; this.settingsError = ''; this.categoryError = ''; this.invitesError = ''
  },
  stopRealtime() {
    clearTimeout(this.refreshTimer)
    this.refreshTimer = null
    if (this.realtimeCleanup) { this.realtimeCleanup(); this.realtimeCleanup = null }
    this.realtimeTripId = ''
    this.realtimeStatus = 'idle'
  },
  syncRealtime() {
    if (demo || !supabase || !this.user || !this.trip?.id || ['trips', 'auth', 'invite'].includes(this.page)) {
      this.stopRealtime()
      return
    }
    if (this.realtimeTripId === this.trip.id && this.realtimeCleanup) return
    this.stopRealtime()
    const tripId = this.trip.id
    this.realtimeTripId = tripId
    this.realtimeStatus = 'connecting'
    this.realtimeCleanup = subscribeTrip(tripId, {
      onChange: () => this.scheduleRefresh(250),
      onStatus: status => {
        if (this.realtimeTripId !== tripId) return
        if (status === 'SUBSCRIBED') {
          this.realtimeStatus = 'live'
          this.scheduleRefresh(60)
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.realtimeStatus = 'error'
        } else if (status === 'CLOSED') {
          this.realtimeStatus = 'idle'
        }
      }
    })
  },
  scheduleRefresh(delay = 250) {
    if (!this.trip?.id || ['trips', 'auth', 'invite'].includes(this.page)) return
    clearTimeout(this.refreshTimer)
    this.refreshTimer = setTimeout(() => this.refreshCurrentTrip(), delay)
  },
  async refreshCurrentTrip({ manual = false } = {}) {
    if (!repository || !this.trip?.id || ['trips', 'auth', 'invite'].includes(this.page)) return
    if (!this.online) {
      if (manual) this.notify('Anda sedang offline. Menampilkan data tersimpan.')
      return
    }
    const tripId = this.trip.id
    const reqId = ++this.syncRequestId
    this.syncing = true
    try {
      const [trips, data] = await Promise.all([
        supabase && !this.user ? [] : repository.listTrips(),
        repository.getTrip(tripId)
      ])
      if (reqId !== this.syncRequestId || this.trip?.id !== tripId || ['trips', 'auth', 'invite'].includes(this.page)) return
      this.trips = trips
      Object.assign(this, data)
      this.usingOfflineCache = false
      this.offlineCachedAt = ''
      if (!demo && this.user?.id) {
        saveTripsSnapshot(this.user.id, trips)
        saveTripSnapshot(this.user.id, tripId, data)
      }
      if (!this.days.includes(this.selectedDay)) {
        const today = localDate(data.trip.timezone)
        this.selectedDay = this.days.includes(today) ? today : today < data.trip.start_date ? data.trip.start_date : data.trip.end_date
      }
      this.syncSettingsForm(false)
      if (this.page === 'settings' && this.isOwner && !demo && !this.inviteCreating) {
        this.loadInvites({ silent: true })
      }
      if (manual) this.notify('Data diperbarui.')
    } catch (error) {
      if (reqId !== this.syncRequestId || this.trip?.id !== tripId) return
      if (supabase && ['PGRST116', '42501'].includes(error.code)) {
        if (this.user?.id) clearOfflineCache(this.user.id)
        this.clearTripState()
        this.sheet = ''
        this.go('#/trips')
        this.notify('Perjalanan tidak tersedia atau akses telah dicabut.')
        return
      }
      if (manual) this.notify(error.message)
    } finally {
      if (reqId === this.syncRequestId) { this.syncing = false; this.$nextTick(refreshIcons) }
    }
  },
  async init() {
    window.addEventListener('focus', () => this.scheduleRefresh(150))
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.scheduleRefresh(150) })
    window.addEventListener('online', async () => {
      this.online = true
      if (supabase && this.offlineAuthFallback) {
        try {
          const { data, error } = await supabase.auth.getUser()
          if (error || !data.user) {
            clearOfflineCache()
            this.offlineAuthFallback = false; this.usingOfflineCache = false; this.offlineCachedAt = ''
            this.user = null; this.clearTripState(); this.go('#/auth')
            return
          }
          this.user = data.user
          this.offlineAuthFallback = false
        } catch { /* Retry on next focus/refresh if still unreachable. */ }
      }
      if (this.trip?.id) this.scheduleRefresh(150)
      else if (this.usingOfflineCache) this.navigate()
    })
    if (!demo && !supabase) {
      this.loading = false
      this.error = configured ? 'Konfigurasi Supabase tidak valid. Periksa .env.local.' : 'Konfigurasi belum tersedia. Isi .env.local atau aktifkan VITE_DEMO_MODE=true.'
      refreshIcons()
      return
    }
    if (supabase) {
      try {
        if (navigator.onLine) {
          const { data, error } = await supabase.auth.getUser()
          if (error && !/session missing/i.test(error.message)) throw error
          this.user = data.user
          this.offlineAuthFallback = false
        } else {
          const { data } = await supabase.auth.getSession()
          this.user = data.session?.user || null
          this.offlineAuthFallback = !!this.user
        }
      } catch (error) {
        if (isNetworkError(error)) {
          const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }))
          this.user = data.session?.user || null
          this.offlineAuthFallback = !!this.user
        } else { this.error = error.message; this.loading = false; return }
      }
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          clearLocalPush().catch(() => {})
          clearOfflineCache()
          this.pushEnabled = false; this.pushMessage = ''; this.requestId++
          this.offlineAuthFallback = false; this.usingOfflineCache = false; this.offlineCachedAt = ''
          this.user = null; this.clearTripState(); this.sheet = ''
          this.go('#/auth')
        } else if (event === 'PASSWORD_RECOVERY') {
          this.user = session?.user; this.setAuthMode('new-password'); this.go('#/auth')
        } else if (session?.user && this.user?.id !== session.user.id) {
          clearLocalPush().catch(() => {}).then(() => this.refreshPushState())
          clearOfflineCache()
          this.pushEnabled = false; this.pushMessage = ''; this.requestId++
          this.offlineAuthFallback = false; this.usingOfflineCache = false; this.offlineCachedAt = ''
          this.clearTripState(); this.sheet = ''; this.user = session.user
          this.go(this.pendingInviteToken ? `#/invite/${this.pendingInviteToken}` : '#/trips')
        }
      })
      const initialInvite = location.hash.match(/^#\/invite\/([^/?#]+)$/)
      if (initialInvite) this.pendingInviteToken = initialInvite[1]
      if (!this.user && !initialInvite) history.replaceState(null, '', '#/auth')
      if (this.user && (!location.hash || location.hash === '#/auth')) history.replaceState(null, '', '#/trips')
    }
    if (!location.hash || location.hash === '#/') history.replaceState(null, '', '#/trips')
    await this.navigate()
    if (this.user && navigator.onLine) this.refreshPushState()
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
    const route = location.hash.match(/^#\/trips\/([^/]+)\/(overview|itinerary|budget|checklist|recap|settings)$/)
    const inviteRoute = location.hash.match(/^#\/invite\/([^/?#]+)$/)
    if (inviteRoute) this.pendingInviteToken = inviteRoute[1]
    if (supabase && !this.user && location.hash !== '#/auth') {
      history.replaceState(null, '', '#/auth')
      return this.navigate()
    }
    if (!route && !inviteRoute && !['#/trips', '#/auth'].includes(location.hash)) {
      history.replaceState(null, '', '#/trips')
      return this.navigate()
    }
    const switching = !route || this.trip?.id !== route[1]
    if (!route) this.stopRealtime()
    this.page = inviteRoute ? 'invite' : route ? route[2] : location.hash === '#/auth' ? 'auth' : 'trips'
    if (inviteRoute) {
      this.trip = null
      this.usingOfflineCache = false; this.offlineCachedAt = ''
      this.inviteToken = inviteRoute[1]
      this.inviteError = ''
      if (!this.inviteDisplayName) this.inviteDisplayName = this.authDisplayName.trim() || this.user?.email?.split('@')[0] || ''
      this.loading = false; this.error = ''
      this.$nextTick(refreshIcons)
      return
    }
    this.loading = true; this.error = ''
    if (switching) { this.trip = null; this.latestInvite = null; this.invites = [] }
    window.scrollTo({ top: 0, behavior: 'instant' })
    try {
      const trips = supabase && !this.user ? [] : await repository.listTrips()
      if (id !== this.requestId) return
      this.trips = trips
      this.usingOfflineCache = false; this.offlineCachedAt = ''
      if (!demo && this.user?.id) saveTripsSnapshot(this.user.id, trips)
      if (route) {
        const data = await repository.getTrip(route[1])
        if (id !== this.requestId) return
        Object.assign(this, data)
        if (!demo && this.user?.id) saveTripSnapshot(this.user.id, route[1], data)
        const today = localDate(data.trip.timezone)
        if (switching || !this.days.includes(this.selectedDay)) this.selectedDay = this.days.includes(today) ? today : today < data.trip.start_date ? data.trip.start_date : data.trip.end_date
        this.syncSettingsForm(switching)
        this.syncRealtime()
        if (route[2] === 'settings' && this.isOwner && !demo) this.loadInvites()
      }
    } catch (error) {
      if (id === this.requestId) {
        if (route && supabase && ['PGRST116', '42501'].includes(error.code)) {
          if (this.user?.id) clearOfflineCache(this.user.id)
          this.clearTripState(); this.go('#/trips'); this.notify('Perjalanan tidak tersedia atau akses telah dicabut.'); return
        }
        if (!demo && this.user?.id && isNetworkError(error)) {
          const cachedTrips = readTripsSnapshot(this.user.id)
          if (cachedTrips) this.trips = cachedTrips.trips
          if (route) {
            const cachedTrip = readTripSnapshot(this.user.id, route[1])
            if (cachedTrip) {
              Object.assign(this, cachedTrip.data)
              this.usingOfflineCache = true
              this.offlineCachedAt = cachedTrip.cachedAt || ''
              const today = localDate(cachedTrip.data.trip.timezone)
              if (switching || !this.days.includes(this.selectedDay)) this.selectedDay = this.days.includes(today) ? today : today < cachedTrip.data.trip.start_date ? cachedTrip.data.trip.start_date : cachedTrip.data.trip.end_date
              this.syncSettingsForm(switching)
              this.stopRealtime()
              return
            }
            this.trip = null
            this.error = 'Perjalanan ini belum tersimpan untuk dibaca offline. Sambungkan internet lalu buka lagi.'
            return
          }
          if (cachedTrips) {
            this.usingOfflineCache = true
            this.offlineCachedAt = cachedTrips.cachedAt || ''
            return
          }
        }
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
      const data = this.usingOfflineCache || !this.online
        ? { trip: this.trip, categories: this.categories, categoryRows: this.categoryRows, members: this.members, itineraries: this.itineraries, expenses: this.expenses, checklists: this.checklists }
        : await repository.getTrip(tripId)
      if (this.trip?.id !== tripId) return
      const { downloadRecapPdf } = await import('./report-pdf.js')
      downloadRecapPdf(data)
      this.notify('PDF rekap berhasil diunduh.')
    } catch (error) { this.notify(`Gagal membuat PDF: ${error.message}`) }
    finally { this.exporting = false; this.$nextTick(refreshIcons) }
  },
  async copyRecapText() {
    if (!this.trip) return
    try {
      const text = formatRecapText(this.trip, this.itineraries, this.expenses, this.categories, this.checklists)
      await navigator.clipboard.writeText(text)
      this.notify('Ringkasan disalin untuk dibagikan.')
    } catch {
      this.notify('Gagal menyalin ringkasan ke clipboard.')
    }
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
        this.go(this.pendingInviteToken ? `#/invite/${this.pendingInviteToken}` : '#/trips')
      } else if (this.authMode === 'reset') {
        this.authPassword = ''
        this.authNotice = `Tautan reset dikirim ke ${email}. Periksa kotak masuk dan folder spam.`
      } else if (this.authMode === 'register' && !response.data.session) {
        this.authPassword = ''; this.authConfirm = ''
        this.authNotice = `Pendaftaran berhasil. Periksa ${email} untuk verifikasi akun.`
      } else {
        this.user = response.data.user
        this.go(this.pendingInviteToken ? `#/invite/${this.pendingInviteToken}` : '#/trips')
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
    if (kind !== 'about' && (!this.online || this.usingOfflineCache || this.offlineAuthFallback)) {
      this.notify('Anda sedang offline. Mode hanya-baca aktif.')
      return
    }
    if (!['about', 'trip'].includes(kind) && this.trip?.archived_at) {
      this.notify('Perjalanan diarsipkan (hanya baca).')
      return
    }
    this.trigger = document.activeElement
    this.sheet = kind; this.formError = ''
    const defaults = {
      trip: { name: '', destination: '', start_date: '', end_date: '', budget_total: '0' },
      itinerary: { title: '', activity_date: this.selectedDay, start_time: '09:00', end_time: '10:00', category: 0, estimated_cost: '0', status: 'planned', location_name: '', maps_url: '', notes: '' },
      expense: { title: '', expense_date: localDate(this.trip?.timezone), category: 0, amount: '', itinerary_id: linkedId, notes: '' },
      checklist: { title: '', group_name: 'Barang bawaan', is_checked: false },
      category: { name: '' }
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
    if (this.saving || !this.online || this.usingOfflineCache || this.offlineAuthFallback || (this.sheet !== 'trip' && this.trip?.archived_at)) return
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
      } else if (kind === 'category') {
        if (!this.isOwner) throw new Error('Hanya owner yang dapat mengubah kategori.')
        f.name = (f.name || '').trim()
        if (!f.name || f.name.length > 80) throw new Error('Nama kategori harus 1–80 karakter.')
        await repository.saveCategory(this.trip.id, f)
        this.closeSheet(true); await this.refreshCurrentTrip(); this.notify('Kategori diperbarui.')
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
        this.closeSheet(true)
        if (this.trip?.id) await this.refreshCurrentTrip()
        else await this.navigate()
        this.notify(demo ? 'Perubahan tersimpan di demo.' : 'Perubahan tersimpan.')
      }
    } catch (error) {
      if (error.code === 'STALE_DATA') await this.refreshCurrentTrip()
      this.formError = error.message
    }
    finally { this.saving = false }
  },
  async removeEntry() {
    if (this.saving || !this.form.id || !this.online || this.trip?.archived_at) return
    if (this.sheet === 'category') {
      const ok = await this.deleteCategory(this.form, this.form.index)
      if (ok) this.closeSheet(true)
      return
    }
    const linked = this.sheet === 'itinerary' ? this.linkedExpenses(this.form.id) : []
    const linkedTotal = linked.reduce((n, item) => n + item.amount, 0)
    const title = { itinerary: 'Hapus kegiatan?', expense: 'Hapus pengeluaran?', checklist: 'Hapus item?' }[this.sheet] || 'Hapus item?'
    const message = this.sheet === 'itinerary'
      ? linked.length ? `“${this.form.title}” dan ${linked.length} pengeluaran terkait (${money(linkedTotal)}) akan dihapus permanen.` : `“${this.form.title}” akan dihapus permanen.`
      : this.sheet === 'expense' ? `“${this.form.title}” senilai ${money(Number(this.form.amount))} akan dihapus permanen.` : `“${this.form.title}” akan dihapus dari checklist.`
    if (!(await this.ask({ title, message, confirmLabel: this.sheet === 'itinerary' ? 'Hapus kegiatan' : 'Hapus', tone: 'danger' }))) return
    this.saving = true; this.removing = true; this.formError = ''
    try {
      await repository.remove(this.sheet, this.trip.id, this.form.id)
      this.closeSheet(true)
      await this.refreshCurrentTrip()
      this.notify(demo ? 'Item dihapus dari demo.' : 'Item dihapus.')
    }
    catch (error) { this.formError = error.message }
    finally { this.saving = false; this.removing = false }
  },
  async saveTripSettings() {
    if (this.settingsSaving || !this.trip || !this.isOwner || this.trip.archived_at) return
    if (!this.online) { this.settingsError = 'Tidak dapat menyimpan saat offline.'; return }
    this.settingsError = ''; this.settingsSaving = true
    try {
      const f = { ...this.settingsForm }
      f.name = f.name.trim(); f.destination = f.destination.trim()
      if (!f.name || !f.destination || !f.start_date || !f.end_date || f.start_date > f.end_date || (Date.parse(`${f.end_date}T00:00:00Z`) - Date.parse(`${f.start_date}T00:00:00Z`)) / 86400000 >= 366) {
        throw new Error('Isi nama, destinasi, dan rentang tanggal yang valid (maksimal 366 hari).')
      }
      const outside = activitiesOutsideTripDates(this.itineraries, f.start_date, f.end_date)
      if (outside.length) {
        throw new Error(`Ada ${outside.length} kegiatan di luar rentang tanggal baru. Pindahkan atau hapus kegiatan tersebut terlebih dahulu.`)
      }
      f.budget_total = amount(f.budget_total)
      await repository.updateTrip(this.trip.id, f)
      await this.refreshCurrentTrip()
      this.syncSettingsForm(true)
      this.notify('Pengaturan perjalanan disimpan.')
    } catch (error) { this.settingsError = error.message }
    finally { this.settingsSaving = false; this.$nextTick(refreshIcons) }
  },
  async addCategory() {
    if (this.categoryBusy || !this.trip || !this.isOwner || this.trip.archived_at) return
    if (!this.online) { this.categoryError = 'Tidak dapat menambah kategori saat offline.'; return }
    this.categoryError = ''; this.categoryBusy = true
    try {
      const name = this.newCategoryName.trim()
      if (!name || name.length > 80) throw new Error('Nama kategori harus 1–80 karakter.')
      await repository.saveCategory(this.trip.id, { name, sort_order: this.categoryRows.length })
      this.newCategoryName = ''
      await this.refreshCurrentTrip()
      this.notify('Kategori ditambahkan.')
    } catch (error) { this.categoryError = error.message }
    finally { this.categoryBusy = false; this.$nextTick(refreshIcons) }
  },
  async deleteCategory(row, index) {
    if (this.categoryBusy || !this.trip || !this.isOwner || this.trip.archived_at || !this.online) return false
    this.categoryError = ''
    if (this.categoryRows.length <= 1) {
      const msg = 'Sisakan minimal satu kategori untuk mencatat pengeluaran.'
      this.categoryError = msg; this.formError = msg
      return false
    }
    const used = this.categoryUsageCount(index)
    if (used > 0) {
      const msg = `Kategori “${row.name}” masih dipakai oleh ${used} kegiatan/pengeluaran. Pindahkan dulu sebelum menghapus.`
      this.categoryError = msg; this.formError = msg
      return false
    }
    const confirmed = await this.ask({ title: 'Hapus kategori?', message: `Kategori “${row.name}” akan dihapus dari perjalanan ini.`, confirmLabel: 'Hapus kategori', tone: 'danger' })
    if (!confirmed) return false
    this.categoryBusy = true
    try {
      await repository.removeCategory(this.trip.id, row.id)
      await this.refreshCurrentTrip()
      this.notify('Kategori dihapus.')
      return true
    } catch (error) {
      this.categoryError = error.message
      this.formError = error.message
      return false
    } finally { this.categoryBusy = false; this.$nextTick(refreshIcons) }
  },
  async loadInvites({ silent = false } = {}) {
    if (demo || !this.trip || !this.isOwner) return
    if (!silent) this.invitesLoading = true
    this.invitesError = ''
    try { this.invites = await repository.listInvites(this.trip.id) }
    catch (error) { if (!silent) this.invitesError = error.message }
    finally { if (!silent) this.invitesLoading = false; this.$nextTick(refreshIcons) }
  },
  async createInvite() {
    if (this.inviteCreating || !this.trip || !this.isOwner || this.trip.archived_at || !this.online) return
    this.invitesError = ''; this.inviteCreating = true
    try {
      const created = await repository.createInvite(this.trip.id)
      const url = `${location.origin}${location.pathname}#/invite/${created.token}`
      this.latestInvite = { url, expires_at: created.expires_at }
      await this.loadInvites({ silent: true })
      this.notify('Link undangan dibuat (berlaku 48 jam, sekali pakai).')
    } catch (error) { this.invitesError = error.message }
    finally { this.inviteCreating = false; this.$nextTick(refreshIcons) }
  },
  async copyInviteLink() {
    if (!this.latestInvite?.url) return
    try {
      await navigator.clipboard.writeText(this.latestInvite.url)
      this.notify('Link undangan disalin.')
    } catch {
      this.notify('Salin manual dari kotak tautan di atas.')
    }
  },
  async shareInviteLink() {
    if (!this.latestInvite?.url || !navigator.share) return
    try {
      await navigator.share({ title: `Gabung ke ${this.trip?.name || 'Our Trip'}`, text: `Yuk gabung ke rencana perjalanan ${this.trip?.name || 'Our Trip'}:`, url: this.latestInvite.url })
    } catch (error) {
      if (error?.name !== 'AbortError') this.notify('Gagal membuka dialog bagikan.')
    }
  },
  inviteStatus(invite) {
    if (invite.used_at) return 'Sudah dipakai'
    if (invite.revoked_at) return 'Dibatalkan'
    if (Date.parse(invite.expires_at) <= Date.now()) return 'Kedaluwarsa'
    return 'Aktif'
  },
  async revokeInvite(invite) {
    if (this.revokingInviteId || !this.isOwner || !this.online) return
    const confirmed = await this.ask({ title: 'Batalkan undangan?', message: 'Link undangan ini tidak akan bisa digunakan lagi.', confirmLabel: 'Batalkan undangan', tone: 'danger' })
    if (!confirmed) return
    this.revokingInviteId = invite.id
    try {
      await repository.revokeInvite(invite.id)
      this.latestInvite = null
      await this.loadInvites({ silent: true })
      this.notify('Undangan dibatalkan.')
    } catch (error) { this.invitesError = error.message }
    finally { this.revokingInviteId = ''; this.$nextTick(refreshIcons) }
  },
  async acceptInvite() {
    if (this.inviteBusy || !this.online) return
    this.inviteError = ''
    if (demo) { this.inviteError = 'Undangan perjalanan hanya tersedia pada mode Supabase online.'; return }
    if (!isValidInviteToken(this.inviteToken)) { this.inviteError = 'Format tautan undangan tidak valid.'; return }
    const displayName = this.inviteDisplayName.trim()
    if (!displayName || displayName.length > 80) { this.inviteError = 'Isi nama tampilan Anda (1–80 karakter).'; return }
    this.inviteBusy = true
    try {
      const tripId = await repository.joinTrip(this.inviteToken, displayName)
      this.pendingInviteToken = ''
      this.inviteToken = ''
      history.replaceState(null, '', `#/trips/${tripId}/overview`)
      await this.navigate()
      this.notify('Berhasil bergabung ke perjalanan.')
    } catch (error) { this.inviteError = error.message }
    finally { this.inviteBusy = false; this.$nextTick(refreshIcons) }
  },
  async removeMember(member) {
    if (this.memberBusyId || !this.trip || !this.isOwner || !this.online) return
    const confirmed = await this.ask({ title: 'Cabut akses anggota?', message: `“${member.display_name}” tidak lagi dapat melihat atau mengubah perjalanan ini.`, confirmLabel: 'Cabut akses', tone: 'danger' })
    if (!confirmed) return
    this.memberBusyId = member.user_id
    try {
      await repository.removeMember(this.trip.id, member.user_id)
      await this.refreshCurrentTrip()
      this.notify('Akses anggota dicabut.')
    } catch (error) { this.notify(error.message) }
    finally { this.memberBusyId = ''; this.$nextTick(refreshIcons) }
  },
  async leaveTrip() {
    if (this.leavingBusy || !this.trip || this.isOwner || !this.online) return
    const confirmed = await this.ask({ title: 'Keluar dari perjalanan?', message: `Anda akan keluar dari “${this.trip.name}” dan tidak dapat membukanya lagi tanpa undangan baru.`, confirmLabel: 'Keluar', tone: 'danger' })
    if (!confirmed) return
    this.leavingBusy = true
    try {
      await repository.leaveTrip(this.trip.id)
      this.clearTripState()
      history.replaceState(null, '', '#/trips')
      await this.navigate()
      this.notify('Anda telah keluar dari perjalanan.')
    } catch (error) { this.notify(error.message) }
    finally { this.leavingBusy = false; this.$nextTick(refreshIcons) }
  },
  async toggleArchive() {
    if (this.archiveBusy || !this.trip || !this.isOwner || !this.online) return
    const archiving = !this.trip.archived_at
    const confirmed = await this.ask({
      title: archiving ? 'Arsipkan perjalanan?' : 'Pulihkan perjalanan?',
      message: archiving
        ? `“${this.trip.name}” akan menjadi hanya-baca untuk semua anggota hingga dipulihkan kembali.`
        : `“${this.trip.name}” dapat diubah kembali oleh semua anggota.`,
      confirmLabel: archiving ? 'Arsipkan' : 'Pulihkan',
      tone: 'primary'
    })
    if (!confirmed) return
    this.archiveBusy = true
    try {
      if (archiving) await repository.archiveTrip(this.trip.id)
      else await repository.restoreTrip(this.trip.id)
      await this.refreshCurrentTrip()
      this.syncSettingsForm(true)
      this.notify(archiving ? 'Perjalanan diarsipkan.' : 'Perjalanan dipulihkan.')
    } catch (error) { this.settingsError = error.message; this.notify(error.message) }
    finally { this.archiveBusy = false; this.$nextTick(refreshIcons) }
  },
  async deleteItinerary(item) {
    if (this.saving || this.removing || this.deletingEntryId || !this.online || this.usingOfflineCache || this.trip?.archived_at) {
      if (!this.online || this.usingOfflineCache) this.notify('Tidak dapat menghapus kegiatan saat offline.')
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
      await this.refreshCurrentTrip()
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
        this.clearTripState()
        this.sheet = ''
        history.replaceState(null, '', '#/trips')
      }
      await this.navigate()
      this.notify(demo ? 'Perjalanan demo dihapus.' : 'Perjalanan dihapus.')
    } catch (error) { this.notify(error.message) }
    finally { this.deletingId = ''; this.$nextTick(refreshIcons) }
  },
  async toggleCheck(item) {
    if (!this.online || this.usingOfflineCache || this.offlineAuthFallback || this.trip?.archived_at) { this.notify('Perjalanan tidak dapat diubah saat offline atau diarsipkan.'); return }
    try { await repository.save('checklist', { ...item, is_checked: !item.is_checked }, this.categoryRows); await this.refreshCurrentTrip() }
    catch (error) { if (error.code === 'STALE_DATA') await this.refreshCurrentTrip(); this.notify(error.message) }
  },
  async setStatus(item, status) {
    if (!this.online || this.usingOfflineCache || this.offlineAuthFallback || this.trip?.archived_at) { this.notify('Perjalanan tidak dapat diubah saat offline atau diarsipkan.'); return }
    try { await repository.save('itinerary', { ...item, status }, this.categoryRows); await this.refreshCurrentTrip(); this.notify('Status kegiatan diperbarui.') }
    catch (error) { if (error.code === 'STALE_DATA') await this.refreshCurrentTrip(); this.notify(error.message) }
  }
})

Alpine.start()

if ('serviceWorker' in navigator && window.isSecureContext) {
  const registerSW = () => navigator.serviceWorker.register('/sw.js').catch(error => console.warn('PWA tidak dapat diaktifkan:', error))
  if (document.readyState === 'complete') registerSW()
  else window.addEventListener('load', registerSW, { once: true })
}
