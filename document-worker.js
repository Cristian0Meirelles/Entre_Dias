import mammoth from 'mammoth/mammoth.browser.js';
import * as XLSX from '@e965/xlsx';
import PostalMime from 'postal-mime';
import ICAL from 'ical.js';

function dateText(value) {
  if (value instanceof Date) {
    const stamp = value.toISOString();
    return value.getUTCFullYear() < 1901 ? stamp.slice(11, 16)
      : stamp.slice(11, 16) === '00:00' ? stamp.slice(0, 10) : stamp.slice(0, 16).replace('T', ' ');
  }
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function spreadsheetEvent(row, headers, sheet) {
  const find = expression => row[headers.findIndex(header => expression.test(header))];
  const name = dateText(find(/^(titulo|assunto|nome|atividade|tarefa|evento|compromisso|title|subject)$/));
  if (!name) return null;
  const originalDate = dateText(find(/^(data|prazo|dia|date|inicio|vencimento)(?: |$)/));
  const iso = originalDate.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const br = originalDate.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  const date = iso || (br ? [br[3], br[2].padStart(2, '0'), br[1].padStart(2, '0')].join('-') : '');
  const rawTime = find(/^(hora|horario|time)(?: |$)/);
  const raw = typeof rawTime === 'number' && rawTime >= 0 && rawTime < 1
    ? new Date(Math.floor(rawTime * 86400) * 1000).toISOString().slice(11, 16)
    : dateText(rawTime) || originalDate.slice(11);
  const clock = raw.match(/^([01]?\d|2[0-3])[:h]([0-5]\d)$/);
  return {
    name, date, time: clock ? clock[1].padStart(2, '0') + ':' + clock[2] : '',
    notes: 'Aba: ' + sheet + '\n' + row.map((cell, index) => cell === undefined || cell === '' ? ''
      : ((headers[index] ? headers[index] + ': ' : '') + dateText(cell))).filter(Boolean).join('\n'),
    location: dateText(find(/^(local|endereco|location)$/)),
    link: dateText(find(/^(link|url)$/)),
    category: 'Outros', kind: 'Tarefa', priority: 'Normal',
    warning: date ? '' : 'Confira a data na planilha.'
  };
}


function calendarEvents(text) {
  const calendar = new ICAL.Component(ICAL.parse(text));
  for (const zone of calendar.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(new ICAL.Timezone({ component: zone }));
  }
  return calendar.getAllSubcomponents('vevent').flatMap(component => {
    if (component.getFirstPropertyValue('status') === 'CANCELLED') return [];
    const event = new ICAL.Event(component);
    let start = event.startDate;
    if (!start) return [];
    if (!start.isDate && start.zone !== ICAL.Timezone.localTimezone) {
      start = ICAL.Time.fromJSDate(start.toJSDate(), false);
    }
    const stamp = start.toString();
    const notes = event.description || '';
    const url = component.getFirstPropertyValue('url') || notes.match(/https?:\/\/[^\s<>]+/i)?.[0] || '';
    return [{
      name: event.summary || 'Compromisso',
      date: stamp.slice(0, 10),
      time: start.isDate ? '' : stamp.slice(11, 16),
      notes, location: event.location || '', link: url,
      category: 'Outros', kind: 'Evento', priority: 'Normal',
      warning: event.isRecurring() ? 'Convite recorrente. Confira a primeira ocorrência.' : ''
    }];
  });
}

function meetingText(event) {
  return [
    'Assunto: ' + event.name, 'Data: ' + event.date,
    event.time && 'Horário: ' + event.time,
    event.location && 'Local: ' + event.location, event.link, event.notes
  ].filter(Boolean).join('\n');
}

async function readDocument(kind, file) {
  let text;
  let events = [];
  if (kind === 'docx') {
    ({ value: text } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() }));
  } else if (['xls', 'xlsx', 'ods', 'csv', 'tsv'].includes(kind)) {
    const delimited = ['csv', 'tsv'].includes(kind);
    const book = XLSX.read(delimited ? await file.text() : await file.arrayBuffer(), {
      cellDates: true, cellFormula: false, raw: delimited, type: delimited ? "string" : "array"
    });
    let count = 0;
    text = book.SheetNames.map(name => {
      const rows = XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, blankrows: false });
      count += rows.length;
      if (count > 1000) throw Error('A planilha tem mais de 1.000 linhas. Envie apenas as linhas relevantes.');
      const header = (rows[0] || []).map(value => dateText(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
      if (header.some(value => /^(titulo|assunto|nome|atividade|tarefa|evento|compromisso|title|subject)$/.test(value))) {
        events.push(...rows.slice(1).map(row => spreadsheetEvent(row, header, name)).filter(Boolean));
      }
      return rows.map(row => row.map(dateText).filter(Boolean).join(' · ')).filter(Boolean).join('\n');
    }).join('\n');
  } else if (kind === 'eml') {
    const email = await PostalMime.parse(await file.arrayBuffer());
    const body = email.text || (email.html || '').replace(/<(?:style|script)\b[^>]*>[\s\S]*?<\/(?:style|script)>/gi, '')
      .replace(/<\/(?:p|div|tr)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
    const teamsLink = email.html?.match(/href=["'](https?:\/\/teams\.(?:microsoft\.com|live\.com)\/[^"']+)["']/i)?.[1]
      ?.replace(/&amp;/g, '&');
    text = [email.subject && 'Assunto: ' + email.subject, body, teamsLink && !body.includes(teamsLink) && teamsLink]
      .filter(Boolean).join('\n');
    for (const attachment of email.attachments) {
      if (!/\.ics$/i.test(attachment.filename || '') && attachment.mimeType !== 'text/calendar') continue;
      const content = typeof attachment.content === 'string'
        ? attachment.content : new TextDecoder().decode(attachment.content);
      events.push(...calendarEvents(content));
    }
  } else if (kind === 'ics') {
    events = calendarEvents(await file.text());
    text = events.map(meetingText).join('\n\n');
  } else {
    text = await file.text();
  }
  return { text: text.trim(), events };
}

self.onmessage = async ({ data: { kind, file } }) => {
  try { self.postMessage(await readDocument(kind, file)); }
  catch (error) { self.postMessage({ error: error.message }); }
};
