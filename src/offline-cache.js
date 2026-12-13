const PREFIX = 'our-trip:offline:v1:'

function getStorage(customStorage) {
  if (customStorage !== undefined) return customStorage
  try { return globalThis.localStorage ?? null } catch { return null }
}

function readRaw(userId, storage) {
  if (!userId || !storage) return null
  try {
    const raw = storage.getItem(`${PREFIX}${userId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch { return null }
}

function writeRaw(userId, value, storage) {
  if (!userId || !storage) return
  try {
    storage.setItem(`${PREFIX}${userId}`, JSON.stringify(value))
  } catch { /* Ignore quota or private mode storage restrictions. */ }
}

export function saveTripsSnapshot(userId, trips, customStorage) {
  const storage = getStorage(customStorage)
  if (!userId || !storage || !Array.isArray(trips)) return
  const current = readRaw(userId, storage) || {}
  writeRaw(userId, { ...current, trips, tripsCachedAt: new Date().toISOString() }, storage)
}

export function saveTripSnapshot(userId, tripId, data, customStorage) {
  const storage = getStorage(customStorage)
  if (!userId || !tripId || !storage || !data?.trip) return
  const current = readRaw(userId, storage) || {}
  const cachedAt = new Date().toISOString()
  writeRaw(userId, { ...current, lastTrip: { tripId, cachedAt, data } }, storage)
}

export function readTripsSnapshot(userId, customStorage) {
  const storage = getStorage(customStorage)
  const raw = readRaw(userId, storage)
  if (!raw || !Array.isArray(raw.trips)) return null
  return { trips: raw.trips, cachedAt: raw.tripsCachedAt || raw.lastTrip?.cachedAt || null }
}

export function readTripSnapshot(userId, tripId, customStorage) {
  const storage = getStorage(customStorage)
  const raw = readRaw(userId, storage)
  if (!raw?.lastTrip || raw.lastTrip.tripId !== tripId || !raw.lastTrip.data?.trip) return null
  return { data: raw.lastTrip.data, cachedAt: raw.lastTrip.cachedAt || null }
}

export function clearOfflineCache(userId = null, customStorage) {
  const storage = getStorage(customStorage)
  if (!storage) return
  try {
    if (userId) {
      storage.removeItem(`${PREFIX}${userId}`)
      return
    }
    const keys = []
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (key?.startsWith(PREFIX)) keys.push(key)
    }
    for (const key of keys) storage.removeItem(key)
  } catch { /* Ignore storage cleanup failure. */ }
}

export function isNetworkError(error) {
  if (error?.code) return false
  if (globalThis.navigator && globalThis.navigator.onLine === false) return true
  const msg = String(error?.message || error || '')
  return /failed to fetch|networkerror|network request failed|load failed|err_internet_disconnected|offline/i.test(msg)
}
