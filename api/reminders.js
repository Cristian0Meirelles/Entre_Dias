import { REMINDER_METADATA_KEY, normalizeReminderDays } from '../src/reminder-settings.js';
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

const pushHosts = new Set([
  'web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com',
  'notify.windows.com', 'wns.windows.com'
]);

function usable({ endpoint, subscription }) {
  try {
    const url = new URL(endpoint);
    const allowed = pushHosts.has(url.hostname) ||
      url.hostname.endsWith('.web.push.apple.com') || url.hostname.endsWith('.notify.windows.com');
    return allowed && url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      endpoint === subscription?.endpoint && !!subscription.keys?.p256dh && !!subscription.keys?.auth;
  } catch { return false; }
}

async function send(db, subscription, body) {
  for (let attempt = 1; ; attempt++) {
    try {
      await webpush.sendNotification(subscription.subscription, JSON.stringify(body), {
        TTL: 8 * 3600, timeout: 8000
      });
      return;
    } catch (error) {
      if ([404, 410].includes(error.statusCode)) {
        await db.from('push_subscriptions').delete()
          .match({ user_id: subscription.user_id, endpoint: subscription.endpoint });
      }
      if (attempt >= 2 || (error.statusCode && error.statusCode < 500)) throw error;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
}

async function allRows(query) {
  const rows = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await query().range(start, start + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

async function testPush(req, res, db, token, day) {
  const { data, error } = await db.auth.getUser(token);
  const user = data?.user;
  if (error || user?.app_metadata?.entre_dias_private !== true) return res.status(401).end();
  const endpoint = req.body?.endpoint;
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return res.status(400).end();
  const { data: subscription, error: lookupError } = await db.from('push_subscriptions')
    .select('*').match({ user_id: user.id, endpoint }).maybeSingle();
  if (lookupError) return res.status(503).json({ error: 'Falha ao consultar a inscrição.' });
  if (!subscription || !usable(subscription)) return res.status(409).json({ error: 'Ative as notificações neste aparelho novamente.' });
  const claim = { user_id: user.id, endpoint: 'test:' + Math.floor(Date.now() / 60000), day };
  const { error: claimError } = await db.from('push_sent').insert(claim);
  if (claimError) return res.status(claimError.code === '23505' ? 429 : 503)
    .json({ error: 'Aguarde um minuto antes de enviar outro teste.' });
  try {
    await send(db, subscription, { test: true, body: 'O Entre Dias está enviando notificações para este aparelho.' });
    return res.status(200).json({ sent: true });
  } catch {
    return res.status(502).json({ error: 'O serviço de push recusou o teste. Reative as notificações e tente novamente.' });
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const { CRON_SECRET, SUPABASE_URL, SUPABASE_SECRET_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token || (req.method === 'GET' && (!CRON_SECRET || token !== CRON_SECRET))) return res.status(401).end();
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    return res.status(503).json({ error: 'Notificações ainda não configuradas no servidor.' });
  }
  try {
    const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const day = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date());
    if (req.method === 'POST') return await testPush(req, res, db, token, day);

    const subscriptions = await allRows(() => db.from('push_subscriptions').select('*').order('user_id').order('endpoint'));
    await db.from('push_sent').delete().lt('day', day);
    const counts = new Map();
    let sent = 0;
    let failed = 0;
    for (const subscription of subscriptions) {
      if (!usable(subscription)) { failed++; continue; }
      const { user_id, endpoint } = subscription;
      try {
        if (!counts.has(user_id)) {
          const { data: account, error: accountError } = await db.auth.admin.getUserById(user_id);
          if (accountError || !account?.user) throw accountError || Error('Conta não encontrada');
          const reminderDays = normalizeReminderDays(account.user.user_metadata?.[REMINDER_METADATA_KEY]);
          const tasks = await allRows(() => db.from('agenda_items').select('payload')
            .eq('user_id', user_id).like('item_key', 'task:%').order('item_key'));
          counts.set(user_id, tasks.filter(({ payload }) => {
            const task = payload?.value;
            return task && !task.done &&
              reminderDays.includes((Date.parse(task.date) - Date.parse(day)) / 86400000);
          }).length);
        }
        const count = counts.get(user_id);
        if (!count) continue;
        const claim = { user_id, endpoint, day };
        const { error } = await db.from('push_sent').insert(claim);
        if (error?.code === '23505') continue;
        if (error) throw error;
        try {
          await send(db, subscription, { body: `Você tem ${count} compromisso(s) para conferir na agenda.` });
          sent++;
        } catch (error) {
          await db.from('push_sent').delete().match(claim);
          throw error;
        }
      } catch { failed++; }
    }
    return res.status(failed ? 503 : 200).json({ sent, failed });
  } catch {
    return res.status(503).json({ error: 'Serviço de notificações temporariamente indisponível.' });
  }
}
