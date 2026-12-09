import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const hash = token => createHash('sha256').update(token).digest('hex');

function escapeText(value = '') {
  return String(value).replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function fold(line) {
  const encoder = new TextEncoder();
  let bytes = 0;
  let result = '';
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += character;
    bytes += size;
  }
  return result;
}

function eventURL(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value.trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function calendar(rows) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Entre Dias//Agenda//PT-BR',
    'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Entre Dias', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H'
  ];
  for (const { item_key, payload, updated_at } of rows) {
    const task = payload?.value;
    if (!task || !/^\d{4}-\d{2}-\d{2}$/.test(task.date)) continue;
    const date = task.date.replace(/-/g, '');
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(task.time) ? task.time.replace(':', '') : '';
    const updated = new Date(updated_at).toISOString().replace(/[-:]|\.\d{3}/g, '');
    lines.push(
      'BEGIN:VEVENT', 'UID:' + hash(item_key) + '@entredias',
      'DTSTAMP:' + updated, 'LAST-MODIFIED:' + updated,
      time ? 'DTSTART:' + date + 'T' + time + '00' : 'DTSTART;VALUE=DATE:' + date,
      'SUMMARY:' + escapeText(task.name)
    );
    const endDate = /^\d{4}-\d{2}-\d{2}$/.test(task.endDate) ? task.endDate.replace(/-/g, '') : date;
    const endTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(task.endTime) ? task.endTime.replace(':', '') : '';
    if (time && endTime && endDate + endTime > date + time) lines.push('DTEND:' + endDate + 'T' + endTime + '00');
    if (!time && task.allDay && endDate > date) lines.push('DTEND;VALUE=DATE:' + endDate);
    const description = [
      task.notes,
      task.organizer && 'Organizador: ' + task.organizer,
      task.participants && 'Participantes: ' + task.participants,
      Array.isArray(task.materials) && task.materials.length && 'Materiais: ' + task.materials.join(', '),
      Array.isArray(task.checklist) && task.checklist.length && 'Checklist: ' + task.checklist.join(', '),
      task.deadline && 'Prazo: ' + task.deadline,
      task.kind ? 'Tipo: ' + task.kind : '',
      task.category ? 'Categoria: ' + task.category : '',
      task.priority ? 'Prioridade: ' + task.priority : '',
      task.done ? 'Concluído no Entre Dias' : ''
    ].filter(Boolean).join('\n\n');
    if (description) lines.push('DESCRIPTION:' + escapeText(description));
    if (task.category) lines.push('CATEGORIES:' + escapeText(task.category));
    if (task.location) lines.push('LOCATION:' + escapeText(task.location));
    const link = eventURL(task.link);
    if (link) lines.push('URL:' + link);
    lines.push('END:VEVENT');
  }
  return lines.concat('END:VCALENDAR').map(fold).join('\r\n') + '\r\n';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) return res.status(503).end();
  const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  try {
    if (req.method === 'GET' || req.method === 'HEAD') {
      const token = req.query?.token;
      if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return res.status(404).end();
      const { data: feed, error } = await db.from('calendar_feeds').select('user_id')
        .eq('token_hash', hash(token)).maybeSingle();
      if (error) throw error;
      if (!feed) return res.status(404).end();
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      if (req.method === 'HEAD') return res.status(200).end();
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error: listError } = await db.from('agenda_items')
          .select('item_key,payload,updated_at').eq('user_id', feed.user_id)
          .like('item_key', 'task:%').order('item_key').range(offset, offset + 499);
        if (listError) throw listError;
        rows.push(...data);
        if (data.length < 500) break;
      }
      return res.status(200).send(calendar(rows));
    }
    if (!['POST', 'DELETE'].includes(req.method)) return res.status(405).end();
    const authorization = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!authorization) return res.status(401).end();
    const { data, error } = await db.auth.getUser(authorization);
    const user = data?.user;
    if (error || user?.app_metadata?.entre_dias_private !== true) return res.status(401).end();
    if (req.method === 'DELETE') {
      const { error: removeError } = await db.from('calendar_feeds').delete().eq('user_id', user.id);
      if (removeError) throw removeError;
      return res.status(204).end();
    }
    const token = randomBytes(32).toString('base64url');
    const { error: saveError } = await db.from('calendar_feeds').upsert({ user_id: user.id, token_hash: hash(token) });
    if (saveError) throw saveError;
    return res.status(201).json({ path: '/agenda/' + token + '.ics' });
  } catch {
    return res.status(503).json({ error: 'Calendário temporariamente indisponível.' });
  }
}
