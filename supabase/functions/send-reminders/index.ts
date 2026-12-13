import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import webpush from 'npm:web-push@3.6.7'

const env = (name: string) => Deno.env.get(name) || ''
const allowedEndpoint = (value: string) => {
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    return url.protocol === 'https:' && (!url.port || url.port === '443') && (
      ['fcm.googleapis.com', 'android.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(host)
      || host.endsWith('.push.apple.com') || host.endsWith('.notify.windows.com')
    )
  } catch { return false }
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const cronSecret = env('REMINDER_CRON_SECRET')
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) return new Response('Unauthorized', { status: 401 })
  const url = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const publicKey = env('VAPID_PUBLIC_KEY')
  const privateKey = env('VAPID_PRIVATE_KEY')
  const subject = env('VAPID_SUBJECT')
  if (!url || !serviceKey || !publicKey || !privateKey || !subject) return new Response('Reminder configuration incomplete', { status: 503 })

  webpush.setVapidDetails(subject, publicKey, privateKey)
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: due, error } = await db.rpc('claim_due_reminders')
  if (error) return new Response(`Unable to claim reminders: ${error.code || 'database error'}`, { status: 500 })
  let sent = 0
  let failed = 0
  let expired = 0
  for (const item of due || []) {
    if (!allowedEndpoint(item.endpoint)) {
      await db.from('push_subscriptions').delete().eq('id', item.subscription_id)
      expired++
      continue
    }
    const subscription = { endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth_key } }
    const payload = JSON.stringify({
      title: 'Agenda dimulai 30 menit lagi',
      body: `${item.title} · ${String(item.start_time).slice(0, 5)}`,
      url: `/#/trips/${item.trip_id}/itinerary`,
      tag: `agenda-${item.itinerary_id}`
    })
    try {
      await webpush.sendNotification(subscription, payload, { TTL: 1800, urgency: 'high' })
      const { error: updateError } = await db.from('reminder_deliveries').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', item.delivery_id)
      if (updateError) throw updateError
      sent++
    } catch (sendError) {
      const statusCode = sendError instanceof Error && 'statusCode' in sendError ? Number(sendError.statusCode) : 0
      if ([404, 410].includes(statusCode)) {
        const { error: deleteError } = await db.from('push_subscriptions').delete().eq('id', item.subscription_id)
        if (deleteError) failed++
        else expired++
      } else {
        await db.from('reminder_deliveries').update({ status: 'failed', next_attempt_at: new Date(Date.now() + 60_000).toISOString() }).eq('id', item.delivery_id)
        failed++
      }
    }
  }
  return Response.json({ claimed: due?.length || 0, sent, failed, expired })
})
