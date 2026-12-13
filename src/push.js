export function pushSupported(publicKey) {
  return Boolean(publicKey && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)
}

export function allowedPushEndpoint(value) {
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    return url.protocol === 'https:' && (!url.port || url.port === '443') && (
      ['fcm.googleapis.com', 'android.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(host)
      || host.endsWith('.push.apple.com') || host.endsWith('.notify.windows.com')
    )
  } catch { return false }
}

function applicationServerKey(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration('/')) || navigator.serviceWorker.register('/sw.js')
}

export async function currentPushState(db, userId, publicKey) {
  if (!pushSupported(publicKey) || !userId) return false
  const subscription = await (await registration()).pushManager.getSubscription()
  if (!subscription) return false
  const { data, error } = await db.from('push_subscriptions').select('id').eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function enablePush(db, userId, publicKey) {
  if (!pushSupported(publicKey) || !userId) throw new Error('Pengingat push belum tersedia di perangkat ini.')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Izin notifikasi belum diberikan. Aktifkan lewat pengaturan browser jika ingin mencoba lagi.')
  const worker = await registration()
  let subscription = await worker.pushManager.getSubscription()
  let created = false
  if (!subscription) {
    subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(publicKey) })
    created = true
  }
  if (!allowedPushEndpoint(subscription.endpoint)) {
    if (created) await subscription.unsubscribe()
    throw new Error('Layanan push browser ini belum didukung oleh Our Trip.')
  }
  const keys = subscription.toJSON().keys || {}
  try {
    if (!keys.p256dh || !keys.auth) throw new Error('Perangkat tidak memberikan kunci langganan push.')
    const { data: existing, error: readError } = await db.from('push_subscriptions').select('id').eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle()
    if (readError) throw readError
    const query = existing
      ? db.from('push_subscriptions').update({ p256dh: keys.p256dh, auth_key: keys.auth }).eq('id', existing.id)
      : db.from('push_subscriptions').insert({ user_id: userId, endpoint: subscription.endpoint, p256dh: keys.p256dh, auth_key: keys.auth })
    const { error } = await query
    if (error) throw error
  } catch (error) {
    if (created) await subscription.unsubscribe()
    throw error
  }
  return true
}

export async function disablePush(db, userId) {
  const worker = await registration()
  const subscription = await worker.pushManager.getSubscription()
  if (!subscription) return
  const { error } = await db.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', subscription.endpoint)
  await subscription.unsubscribe()
  if (error) throw error
}

export async function clearLocalPush() {
  if (!('serviceWorker' in navigator)) return
  const worker = await navigator.serviceWorker.getRegistration('/')
  const subscription = await worker?.pushManager.getSubscription()
  await subscription?.unsubscribe()
}
