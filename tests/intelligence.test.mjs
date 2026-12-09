import assert from 'node:assert/strict';
import '../src/intelligence.js';
const I = globalThis.EntreIntelligence;
const now = new Date(2026, 11, 8, 12);
let a = I.extract(
  'Assunto: Reunião de alinhamento — Projeto executivo\nDe: Mariana\nNossa reunião será no dia 15/12/2026, das 14h às 15h30, na sala 302.\nParticipantes: Mariana, Pedro e Débora.\nPor favor, leve a versão atualizada do projeto Civil 3D e o relatório de revisão.\nConfirme sua presença até 12/12.',
  now
);
assert.equal(a.length, 2);
assert.equal(a[0].date, '2026-12-15');
assert.equal(a[0].time, '14:00');
assert.equal(a[0].endTime, '15:30');
assert.equal(a[0].location, 'sala 302');
assert.equal(a[0].materials.length, 2);
assert.equal(a[1].date, '2026-12-12');
assert.equal(I.times('às duas da tarde')[0], '14:00');
assert.equal(I.times('às oito e meia da noite')[0], '20:30');
assert.equal(I.extract('marcar consulta', now)[0].date, '');
assert.equal(
  I.extract(
    'Tenho reunião amanhã às duas da tarde e preciso entregar TCC sexta-feira',
    now
  ).length,
  2
);
assert.equal(I.dateOf('31/02/2026', now).date, '');
let e = I.ics(
  'BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Reunião\nDTSTART:20261215T170000Z\nDTEND:20261215T183000Z\nLOCATION:Sala 302\nEND:VEVENT\nEND:VCALENDAR'
)[0];
assert.equal(e.time, '14:00');
assert.equal(e.endTime, '15:30');
console.log('12 verificações aprovadas');

const calendar = (body) =>
  'BEGIN:VCALENDAR\nVERSION:2.0\n' + body + '\nEND:VCALENDAR';
const event = (fields) =>
  'BEGIN:VEVENT\nUID:fixture\nSUMMARY:Equipe\n' + fields + '\nEND:VEVENT';
const zoned = I.ics(
  calendar(
    event(
      'DTSTART;TZID=America/New_York:20261215T120000\nDTEND;TZID=America/New_York:20261215T133000'
    )
  )
)[0];
assert.equal(zoned.date, '2026-12-15');
assert.equal(zoned.time, '14:00');
assert.equal(zoned.endTime, '15:30');
const allDay = event('DTSTART;VALUE=DATE:20261215\nDTEND;VALUE=DATE:20261217');
const days = I.ics(calendar(allDay + '\n' + allDay));
assert.equal(days.length, 1);
assert.equal(days[0].time, '');
assert.equal(days[0].allDay, true);
assert.equal(days[0].endDate, '2026-12-17');
assert.throws(() => I.ics('arquivo corrompido'));
assert.equal(I.safeURL('javascript:alert(1)'), '');
assert.equal(
  I.extract(
    'Assunto: Reunião\nEnviado: 10/12/2026\nQuando: 15/12/2026 14h\nhttps://teams.microsoft.com/l/…',
    now
  )[0].link,
  ''
);
assert.equal(
  I.extract(
    'Assunto: Reunião\nEnviado: 10/12/2026\nQuando: 15/12/2026 14h',
    now
  )[0].date,
  '2026-12-15'
);
assert.equal(
  I.extract(
    'Assunto: Festa\nData: 12/12/2026\nConvite\nConfirme sua presença até dia 7.',
    now
  )[1].date,
  '2026-12-07'
);
console.log(
  'Fusos, dia inteiro, duplicidade, links, arquivo malformado e confirmação aprovados.'
);
