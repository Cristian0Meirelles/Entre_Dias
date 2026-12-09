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

const googlePrint = [
  'Gmail 10 de 2.265',
  'Add to calendar',
  'Join with Google Meet',
  'Hello everyone,',
  'Welcome to our project work session!',
  'When',
  'Thursday Dec 3, 2026 · 5pm – 5:30pm (Brasilia Standard Time - São Paulo)',
  'Meeting link',
  'meet.google.com/abc-defg-hij',
  'Guests',
  '(Guest list is too large to display)',
  'Reply for test@example.com',
  'Invitation from Google Calendar',
  'Responder Encaminhar'
].join('\n');
const googleSuggestions = I.extractImage(googlePrint, now);
assert.equal(googleSuggestions.length, 1);
assert.equal(googleSuggestions[0].date, '2026-12-03');
assert.equal(googleSuggestions[0].time, '17:00');
assert.equal(googleSuggestions[0].endTime, '17:30');
assert.equal(googleSuggestions[0].link, 'https://meet.google.com/abc-defg-hij');
assert.equal(
  I.extractImage(googlePrint.replace('abc-defg-hij', 'abc-defg-hij…'), now)[0]
    .link,
  ''
);
assert.deepEqual(
  I.extractImage('Gmail\nResponder\nEncaminhar\nAA NN xQ\n+ 1', now),
  []
);
console.log(
  'OCR de convite em inglês: um evento, horários, link completo e supressão de ruído.'
);

const ordinaryPrint = I.extractImage(
  'Feira cultural — sábado, 12/12/2026 às 09h',
  now
);
assert.equal(ordinaryPrint[0].date, '2026-12-12');
assert.equal(ordinaryPrint[0].time, '09:00');
assert.deepEqual(
  I.extractImage(
    'Gmail\nConfirmar endereço\nEnviar resposta\nMais opções',
    now
  ),
  []
);

const birthdayPrint = [
  '00:05  WhatsApp  4G',
  'Te convido para o meu aniversário!',
  'Data: 12/12/2026',
  'Horário: 17:00',
  'Local: Boa Praça - Asa Sul',
  'CLS 201, Bloco C',
  'Confirme sua presença até dia 7',
  'Te amo amor',
  'Responder Encaminhar'
].join('\n');
const birthday = I.extractImage(birthdayPrint, now);
assert.equal(birthday.length, 2);
assert.equal(birthday[0].name, 'Aniversário');
assert.equal(birthday[0].date, '2026-12-12');
assert.equal(birthday[0].time, '17:00');
assert.match(birthday[0].location, /Boa Praça/);
assert.match(birthday[0].notes, /Confirme sua presença até dia 7/);
assert.equal(birthday[1].date, '2026-12-07');
assert.equal(googleSuggestions[0].notes, '');
assert.deepEqual(
  I.extractImage('WhatsApp\nTe amo\nEncaminhar\nResponder', now),
  []
);

const wrappedBirthday = birthdayPrint.replace(
  'Confirme sua presença até dia 7',
  'Confirmação de presença\nAté o dia\n7 do 12\nTraje: casual'
);
const wrapped = I.extractImage(wrappedBirthday, now);
assert.equal(wrapped.length, 2);
assert.equal(wrapped[0].date, '2026-12-12');
assert.equal(wrapped[0].time, '17:00');
assert.equal(wrapped[1].date, '2026-12-07');
assert.equal(wrapped[1].time, '');
assert.match(wrapped[0].notes, /Traje: casual/);
assert.match(wrapped[0].notes, /7 do 12/);
assert.match(wrapped[1].notes, /Confirmação de presença/);
assert.doesNotMatch(wrapped[0].notes, /Encaminhar|WhatsApp/);

const firstPass =
  'Aniversário\nData: 12/12/2026\nHorário: 17 horas\nLocal: Boa Praça';
const followUp =
  'Por favor, confirme sua\npresença até dia 07/12 para\nque eu possa atualizar a\nreserva!';
const rescued = I.mergeImageDeadline(
  firstPass,
  I.extractImage(firstPass, now),
  followUp
);
assert.deepEqual(
  rescued.suggestions.map((item) => [item.date, item.time]),
  [
    ['2026-12-12', '17:00'],
    ['2026-12-07', '']
  ]
);
assert.match(rescued.suggestions[1].notes, /presença até dia 07\/12/);
assert.equal(
  I.mergeImageDeadline(firstPass, I.extractImage(firstPass, now), '07/12'),
  null
);
const several = I.extract(
  'Reunião dia 12/12/2026 das 15h às 16h e entrega dia 7/12/2026 às 18h',
  now
);
assert.deepEqual(
  several.map((item) => [item.date, item.time, item.endTime]),
  [
    ['2026-12-12', '15:00', '16:00'],
    ['2026-12-07', '18:00', '']
  ]
);
assert.deepEqual(
  I.extract('Ensaios dias 7, 9 e 12 de dezembro de 2026 às 15h', now).map(
    (item) => item.date
  ),
  ['2026-12-07', '2026-12-09', '2026-12-12']
);
assert.deepEqual(
  I.extract('Plantão dia 7/12/2026 às 15h e 12/12/2026 às 17h', now).map(
    (item) => [item.date, item.time]
  ),
  [
    ['2026-12-07', '15:00'],
    ['2026-12-12', '17:00']
  ]
);

const teamsPrint = I.extractImage(
  [
    'Microsoft Teams',
    'Assunto: Revisão de projeto',
    'Quando: quinta-feira, 10 de dezembro de 2026 das 14:00 às 15:30',
    'teams.microsoft.com/l/meetup-join/demo',
    'Join the meeting'
  ].join('\n'),
  now
);
assert.equal(teamsPrint.length, 1);
assert.equal(teamsPrint[0].name, 'Revisão de projeto');
assert.equal(teamsPrint[0].date, '2026-12-10');
assert.equal(teamsPrint[0].time, '14:00');
assert.equal(teamsPrint[0].endTime, '15:30');
assert.equal(
  teamsPrint[0].link,
  'https://teams.microsoft.com/l/meetup-join/demo'
);
