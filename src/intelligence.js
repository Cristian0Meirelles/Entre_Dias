import ICAL from 'ical.js';
/* Local, deterministic extraction. No network requests or inferred missing dates. */

const norm = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const months =
  'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(
    ' '
  );
const englishMonths = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec'
];
const namedEnglishDate =
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,)?\s+(\d{4})\b/;
export function dateOf(s, now = new Date(), year = now.getFullYear()) {
  let n = norm(s),
    m,
    y,
    mo,
    d,
    warning = '';
  if ((m = n.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) {
    [, y, mo, d] = m.map(Number);
  } else if ((m = n.match(namedEnglishDate))) {
    mo = englishMonths.indexOf(m[1].slice(0, 3)) + 1;
    d = Number(m[2]);
    y = Number(m[3]);
  } else if (
    (m = n.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}|\d{2}))?(?!\d)/))
  ) {
    d = +m[1];
    mo = +m[2];
    y = m[3] ? +m[3] : year;
    if (y < 100) y += 2000;
    if (!m[3]) warning = 'Ano inferido; confira.';
  } else if (
    (m = n.match(
      new RegExp('\\b(\\d{1,2}) de (' + months.join('|') + ')(?: de (\\d{4}))?')
    ))
  ) {
    d = +m[1];
    mo = months.indexOf(m[2]) + 1;
    y = +(m[3] || year);
    if (!m[3]) warning = 'Ano inferido; confira.';
  } else if ((m = n.match(/\b(depois de amanha|amanha|hoje)\b/))) {
    let v = new Date(now);
    v.setDate(
      v.getDate() + { hoje: 0, amanha: 1, 'depois de amanha': 2 }[m[0]]
    );
    return { date: iso(v), token: m[0], warning: 'Data relativa; confira.' };
  } else if (
    (m = n.match(
      /\b(domingo|segunda(?:-feira)?|terca(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|sabado)\b/
    ))
  ) {
    let v = new Date(now),
      i = 'domingo segunda terca quarta quinta sexta sabado'
        .split(' ')
        .indexOf(m[0].split('-')[0]);
    v.setDate(v.getDate() + ((i - v.getDay() + 7) % 7 || 7));
    return {
      date: iso(v),
      token: m[0],
      warning: 'Próxima ocorrência; confira.'
    };
  } else if ((m = n.match(/\bdia\s+(\d{1,2})\b/))) {
    d = +m[1];
    mo = now.getMonth() + 1;
    y = year;
    warning = 'Mês e ano inferidos; confira.';
  } else return { date: '', token: '', warning: 'Data não informada.' };
  let v = new Date(y, mo - 1, d, 12);
  return {
    date:
      v.getFullYear() === y && v.getMonth() === mo - 1 && v.getDate() === d
        ? iso(v)
        : '',
    token: m[0],
    warning:
      v.getFullYear() === y && v.getMonth() === mo - 1 && v.getDate() === d
        ? warning
        : 'Data inválida; confira.'
  };
}
const nums = {
  uma: 1,
  um: 1,
  duas: 2,
  dois: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
  vinte: 20
};
export function times(s) {
  let n = norm(s)
    .replace(
      /\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?\s*m\.?\b/g,
      (_, hour, minute, period) =>
        pad((Number(hour) % 12) + (period === 'p' ? 12 : 0)) +
        ':' +
        (minute || '00')
    )
    .replace(/meia[- ]noite/g, '00:00')
    .replace(/meio[- ]dia/g, '12:00');
  n = n.replace(
    /\b(uma|um|duas|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte)(?: e (meia|quinze|trinta|quarenta e cinco))?\s*(?:horas?\s*)?(da manha|da tarde|da noite|h\b|horas\b)?/g,
    (all, a, b, c, offset) => {
      if (!c && !/\b(?:as|das|ate|de)\s*$/.test(n.slice(0, offset))) return all;
      let h = nums[a];
      if ((c === 'da tarde' || c === 'da noite') && h < 12) h += 12;
      return (
        pad(h) +
        ':' +
        ({ meia: '30', quinze: '15', trinta: '30', 'quarenta e cinco': '45' }[
          b
        ] || '00')
      );
    }
  );
  let found = [];
  let re = /\b([01]?\d|2[0-3])(?:\s*h(?:oras?)?\s*([0-5]\d)?|:([0-5]\d))\b/g,
    m;
  while ((m = re.exec(n)))
    found.push(pad(+m[1]) + ':' + (m[2] || m[3] || '00'));
  return [...new Set(found)];
}
function linkOf(s) {
  return (s.match(/https?:\/\/[^\s<>"']+/gi) || [])
    .map((x) => (/…|\.\.\./.test(x) ? '' : safeURL(x.replace(/[.,;)>]+$/, ''))))
    .filter(Boolean);
}
function googleMeetLink(text) {
  const match = text.match(
    /(?:https?:\/\/)?\bmeet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})(?![a-z0-9-]|\.{2}|…)/i
  );
  return match ? 'https://meet.google.com/' + match[1].toLowerCase() : '';
}

function calendarInviteFromImage(raw) {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const google = /google\s+(?:meet|calendar)|meet\.google\.com/i.test(raw);
  const teams =
    /microsoft\s+teams|teams\.(?:microsoft\.com|live\.com)|(?:reuniao|meeting)\s+(?:do\s+)?teams/i.test(
      norm(raw)
    );
  const visibleTeams = raw.match(
    /(?:https?:\/\/)?\bteams\.(?:microsoft\.com|live\.com)\/(?:l\/meetup-join|meet)\/[^\s<>"']+/i
  )?.[0];
  const link = google
    ? googleMeetLink(raw)
    : visibleTeams
      ? safeURL(
          (/^https?:\/\//i.test(visibleTeams)
            ? visibleTeams
            : 'https://' + visibleTeams
          ).replace(/[),;]+$/, '')
        )
      : '';
  const whenIndex = lines.findIndex((line) =>
    /^(?:when|quando|data(?: e hor[aá]rio)?|in[ií]cio)(?:\s*[:–-]|\s*$)/i.test(
      line
    )
  );
  if (!google && !teams) return null;
  if (
    google &&
    !link &&
    whenIndex < 0 &&
    !/invitation from google calendar|convite do google agenda/i.test(raw)
  )
    return null;
  const nearby = whenIndex < 0 ? [] : lines.slice(whenIndex, whenIndex + 3);
  const candidates = [...nearby, ...lines].filter(
    (line) => !/^(?:sent|enviado|date)\s*:/i.test(line)
  );
  const slot =
    candidates.find((line) => dateOf(line).date && times(line).length) ||
    nearby.find((line) => dateOf(line).date);
  if (teams && !google && !slot && whenIndex < 0) return null;
  const date = slot
    ? dateOf(slot)
    : {
        date: '',
        warning: 'Data da reunião não identificada; confira o texto.'
      };
  const slotIndex = slot ? lines.indexOf(slot) : -1;
  const nextLine = slotIndex >= 0 ? lines[slotIndex + 1] || '' : '';
  const clockStart =
    slot && date.token ? norm(slot).indexOf(date.token) + date.token.length : 0;
  const onDateLine = slot ? times(slot.slice(clockStart)) : [];
  const clock = onDateLine.length
    ? onDateLine
    : /^(?:\d|das?\s|as\s)/i.test(nextLine)
      ? times(nextLine)
      : [];
  const subject = lines
    .find((line) => /^(?:assunto|subject)\s*:/i.test(line))
    ?.replace(/^[^:]+:\s*/, '')
    .trim();
  const location = google ? 'Google Meet' : 'Microsoft Teams';
  return {
    ...base(subject || 'Reunião no ' + location, '', new Date()),
    date: date.date,
    time: clock[0] || '',
    endTime: clock[1] || '',
    location,
    link,
    links: link ? [link] : [],
    notes: imageNotes(lines),
    category: 'Trabalho',
    kind: 'Evento',
    source: 'imagem',
    warning: [
      date.warning,
      !clock[0] && 'Horário não identificado.',
      !link && 'Link completo não identificado.'
    ]
      .filter(Boolean)
      .join(' ')
  };
}

function imageNotes(lines) {
  return lines
    .filter((line) =>
      /^(?:obs(?:erva[cç][aã]o|erva[cç][oõ]es)?\.?\s*:|materiais?\s*:|levar\b|trazer\b|traje\s*:|dress code\s*:|instru[cç][oõ]es\s*:)/i.test(
        line
      )
    )
    .slice(0, 5)
    .join('\n')
    .slice(0, 650);
}

function birthdayReply(lines) {
  const confirm =
    /\b(?:confirm(?:e|ar|acao)|presenca\s+ate|r\s*\.?\s*s\s*\.?\s*v\s*\.?\s*p)\b/;
  const deadline =
    /\b(?:ate\s*(?:o\s*)?(?:dia\s*)?|(?:no\s+)?dia\s+|prazo\s*:?\s*|by\s+)(\d{1,2})(?:\s*(?:[/.-]|\b(?:do|de)\b)\s*(\d{1,2}|[a-z]+)(?:\s*(?:[/.-]|\bde\b)\s*(\d{4}|\d{2}))?)?\b/;
  let partial = null;
  for (const [index, line] of lines.entries()) {
    if (!confirm.test(norm(line)) && !/^presenca\s*[:–-]?$/i.test(norm(line)))
      continue;
    const block = [line];
    for (const continuation of lines.slice(index + 1, index + 4)) {
      if (
        /^(?:data da festa|data do evento|horario|local|endereco|obs|traje|materiais|https?):/i.test(
          norm(continuation)
        )
      )
        break;
      if (
        !/^(?:a\s+|sua\s+)?presen|^(?:ate|prazo|dia|do|de|by)\b|^\d/i.test(
          norm(continuation)
        )
      )
        break;
      block.push(continuation);
    }
    const phrase = block.join(' ').replace(/\s+/g, ' ');
    const match = norm(phrase).match(deadline);
    if (match) return { block, phrase, match };
    if (!partial && /presenca|rsvp|\bate\b/.test(norm(phrase)))
      partial = { block, phrase, match };
  }
  return partial;
}

function birthdayDeadline(reply, event, now) {
  if (!reply.match)
    return {
      date: '',
      warning: 'Confirmação identificada. Confira a data no convite.'
    };
  const [, day, month, year] = reply.match;
  const anchor = event.date ? new Date(event.date + 'T12:00:00') : now;
  const numericMonth = /^\d+$/.test(month || '');
  if (month) {
    const token = numericMonth
      ? day + '/' + month + (year ? '/' + year : '')
      : day + ' de ' + month + (year ? ' de ' + year : '');
    const result = dateOf(token, now, anchor.getFullYear());
    if (!year && result.date && event.date && result.date > event.date) {
      return dateOf(token, now, anchor.getFullYear() - 1);
    }
    return result;
  }
  if (!event.date)
    return {
      date: '',
      warning: 'Confira o mês e o ano do prazo de confirmação.'
    };
  const targetMonth = new Date(
    anchor.getFullYear(),
    anchor.getMonth() - (Number(day) > anchor.getDate() ? 1 : 0),
    1,
    12
  );
  return dateOf(
    day + '/' + (targetMonth.getMonth() + 1),
    now,
    targetMonth.getFullYear()
  );
}

function birthdayFromImage(raw, now) {
  if (!/\b(?:aniversario|birthday)\b/.test(norm(raw))) return null;
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const reply = birthdayReply(lines);
  const main = lines.filter((line) => !reply?.block.includes(line));
  const field = (expression) =>
    main
      .find((line) => expression.test(norm(line)))
      ?.replace(/^[^:]+:\s*/, '') || '';
  const dateLine =
    field(/^data\s*:/) ||
    main.find((line) =>
      /\b\d{1,2}[/.-]\d{1,2}|\b\d{1,2} de [a-z]+|\bdia\s+\d/i.test(norm(line))
    );
  const timeLine =
    field(/^(?:horario|hora)\s*:/) ||
    main.find((line) => /\b(?:as|das)\s+\d/.test(norm(line))) ||
    dateLine;
  const place = field(/^(?:local|endereco)\s*:/);
  const street = main.find((line) =>
    /^(?:[>•-]\s*)?(?:rua|avenida|cls|scls|cln|scln)\s+\d/.test(norm(line))
  );
  const venue = [
    place,
    street && !norm(place).includes(norm(street)) ? street : ''
  ]
    .filter(Boolean)
    .join(' — ');
  const subject = field(/^assunto\s*:/);
  const candidate = main.find(
    (line) => /^(?:anivers[aá]rio|birthday)\b/i.test(line) && line.length < 70
  );
  const title = subject || candidate || 'Aniversário';
  const formatted = [
    'Assunto: ' + title,
    'Convite de aniversário',
    dateLine && 'Data: ' + dateLine,
    timeLine && 'Horário: ' + timeLine,
    venue && 'Local: ' + venue,
    ...main
      .filter((line) =>
        /^(?:organizador(?:a)?|participantes|convidados|materiais)\s*:/i.test(
          norm(line)
        )
      )
      .slice(0, 4),
    ...linkOf(raw).slice(0, 1)
  ]
    .filter(Boolean)
    .join('\n');
  const [event] = extract(formatted, now);
  if (!event) return null;
  event.source = 'imagem';
  event.notes = [imageNotes(main), reply?.phrase].filter(Boolean).join('\n');
  if (!reply) return [event];
  const deadline = birthdayDeadline(reply, event, now);
  event.deadline = deadline.date;
  return [
    event,
    {
      ...event,
      name: 'Confirmar presença — ' + event.name,
      date: deadline.date,
      time: '',
      endTime: '',
      deadline: '',
      kind: 'Prazo',
      notes: reply.phrase,
      warning: deadline.warning
    }
  ];
}

export function mergeImageDeadline(text, suggestions, footer) {
  const party = suggestions.find(
    (item) =>
      item.kind === 'Evento' &&
      item.date &&
      /\b(?:aniversario|birthday)\b/.test(norm(item.name))
  );
  if (
    !party ||
    !footer.trim() ||
    suggestions.some((item) => item.kind === 'Prazo' && item.date)
  )
    return null;
  const transition = birthdayReply(
    footer
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
  );
  if (!transition?.match) return null;
  const parsed = birthdayDeadline(
    transition,
    party,
    new Date(party.date + 'T12:00:00')
  );
  if (!parsed.date) return null;
  const existing = suggestions.find((item) => item.kind === 'Prazo');
  const deadline = {
    ...party,
    ...existing,
    name: 'Confirmar presença — ' + party.name,
    date: parsed.date,
    time: '',
    endTime: '',
    deadline: '',
    kind: 'Prazo',
    notes: transition.phrase,
    warning: parsed.warning
  };
  const notes = [party.notes, transition.phrase].filter(Boolean);
  return {
    text: [text, transition.phrase].join('\n'),
    suggestions: [
      ...suggestions
        .filter((item) => item !== existing)
        .map((item) =>
          item === party
            ? {
                ...party,
                deadline: parsed.date,
                notes: [...new Set(notes)].join('\n')
              }
            : item
        ),
      deadline
    ]
  };
}

export function extractImage(raw, now = new Date()) {
  const blocks = raw
    .split(/(?=^(?:assunto|subject)\s*:)/im)
    .filter((block) => block.trim());
  if (
    blocks.filter((block) => /^(?:assunto|subject)\s*:/i.test(block)).length > 1
  ) {
    return blocks.flatMap((block) => extractImage(block, now));
  }
  const invitation = calendarInviteFromImage(raw);
  if (invitation) return [invitation];
  const birthday = birthdayFromImage(raw, now);
  if (birthday) return birthday;
  const emailInterface =
    /\b(?:gmail|google calendar|add to calendar|reply for|perguntar ao gmail|encaminhar)\b/i.test(
      raw
    );
  return extract(raw, now)
    .filter((item) => {
      const text = norm(item.name);
      const interfaceLine =
        /^(?:gmail|reply|responder|forward|encaminhar|mais opcoes|add to calendar|invitation from|join by|more phone)\b/.test(
          text
        );
      if (interfaceLine || text.length < 5) return false;
      if (item.kind === 'Evento' && item.date) return true;
      const meaningful =
        /\b(?:entregar|entrega|reuniao|revisar|consulta|confirmar|prazo|prova|aniversario|agendar|marcar|comprar|pagar|buscar|enviar|ligar|meeting|appointment|deadline)\b/.test(
          text
        );
      return emailInterface
        ? Boolean(item.date && meaningful)
        : Boolean(
            item.date ||
              /^\s*(?:entregar|revisar|agendar|marcar|comprar|pagar|buscar|enviar|ligar|confirmar)\b/.test(
                text
              )
          );
    })
    .slice(0, 12)
    .map((item) => ({
      ...item,
      notes: item.kind === 'Evento' ? imageNotes(raw.split(/\r?\n/)) : ''
    }));
}

function category(s) {
  let n = norm(s);
  return /\b(tcc|prova|faculdade|aula|seminario|academico)\b/.test(n)
    ? 'Faculdade'
    : /\b(reuniao|cliente|empresa|escritorio|teams|projeto executivo)\b/.test(n)
      ? 'Trabalho'
      : /\b(medico|consulta|remedio|dentista|exame|dermatologista)\b/.test(n)
        ? 'Saúde'
        : /\b(mercado|limpar|lavar)\b/.test(n)
          ? 'Casa'
          : 'Pessoal';
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function base(name, s, now, year) {
  let dt = dateOf(s, now, year),
    ts = times(s),
    links = linkOf(s);
  return {
    name: cap(name.trim()).slice(0, 200),
    date: dt.date,
    time: ts[0] || '',
    endTime: ts[1] || '',
    category: category(s),
    priority: /\burgente\b/i.test(s) ? 'Alta' : 'Normal',
    location: '',
    link: links[0] || '',
    links,
    notes: s,
    kind: /\b(prazo|entregar|entrega|vencimento)\b/i.test(s)
      ? 'Prazo'
      : 'Tarefa',
    warning: dt.warning,
    participants: '',
    organizer: '',
    materials: [],
    checklist: [],
    deadline: '',
    source: 'texto'
  };
}
function expandDateList(line, now) {
  const normalized = norm(line);
  const common = normalized.match(
    /\bdias\s+(\d{1,2}(?:\s*,\s*\d{1,2})*\s+e\s+\d{1,2})\s+de\s+([a-z]+)(?:\s+de\s+(\d{4}))?\b/
  );
  if (common && months.includes(common[2])) {
    const name = line
      .slice(0, common.index)
      .replace(/[,:;–-]\s*$/, '')
      .trim();
    if (!name) return [];
    return [...new Set(common[1].match(/\d+/g))].map((day) => {
      const date = dateOf(
        day + ' de ' + common[2] + (common[3] ? ' de ' + common[3] : ''),
        now
      );
      return {
        ...base(name, line, now),
        date: date.date,
        warning: date.warning
      };
    });
  }
  const fields = line.split(/\s+e\s+/i);
  if (
    fields.length !== 2 ||
    !/^\s*(?:dia\s+)?(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2})\b/.test(
      norm(fields[1])
    )
  )
    return [];
  const first = dateOf(fields[0], now);
  const second = dateOf(fields[1], now);
  if (!first.date || !second.date) return [];
  const name = fields[0]
    .slice(0, norm(fields[0]).indexOf(first.token))
    .replace(/\b(?:dia|em)\s*$/i, '')
    .trim();
  if (!name) return [];
  return fields.map((field) => base(name, field, now));
}

export function extract(raw, now = new Date()) {
  raw = String(raw || '').trim();
  if (!raw) return [];
  let lines = raw
    .split(/\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
  let n = norm(raw);
  const field = (labels) =>
    lines
      .find((x) => new RegExp('^(?:' + labels + ')\\s*:', 'i').test(norm(x)))
      ?.replace(/^[^:]+:\s*/, '') || '';
  let subject = field('assunto|subject|titulo|title'),
    organizer = field('organizador(?:a)?|remetente|de|from|organizer'),
    participants = field('participantes|convidados|attendees|required'),
    loc = field('local|endereco|location|onde'),
    when = field('quando|when|inicio|start') || field('data'),
    hours = field('horario|hora|time');
  let meeting =
    !!(subject || when || hours || organizer || participants || loc) &&
    (/reuniao|meeting|convite|evento|consulta|entrevista|teams|meet|zoom|aniversario/.test(
      n
    ) ||
      !!when ||
      !!hours);
  let deadlineLine = lines.find(
    (x) =>
      /\b(confirme|confirmar|confirmacao|rsvp)\b/.test(norm(x)) &&
      /\b(ate|dia|by)\b/.test(norm(x))
  );
  let materialLine = lines.find((x) =>
    /^(?:materiais|levar|trazer|por favor,? leve|favor trazer|prepare)\b/.test(
      norm(x)
    )
  );
  if (meeting) {
    let main = lines
      .filter(
        (x) =>
          x !== deadlineLine &&
          x !== materialLine &&
          !/^(?:de|from|enviado|sent|para|to|cc|participantes|convidados|organizador|assunto|subject)\s*:/.test(
            norm(x)
          )
      )
      .join('\n');
    let title =
      subject ||
      lines.find(
        (x) =>
          /^(?:reuni[aã]o|meeting|convite|evento|consulta|entrevista|anivers[aá]rio)\b/i.test(
            x
          ) && x.length < 130
      ) ||
      'Compromisso';
    let dateText = when || main;
    let event = base(title, dateText + '\n' + (hours || main), now);
    event.notes = raw;
    event.checklist = lines
      .filter((line) => /^[-*•]\s*\[[ xX]\]/.test(line))
      .map((line) => line.replace(/^[-*•]\s*/, ''));
    event.kind = 'Evento';
    event.organizer = organizer;
    event.participants = participants;
    event.location =
      loc ||
      main.match(
        /\b(?:na|no|em)\s+((?:sala|auditório|escritório|bloco)\s+[\wÀ-ÿ -]+?)(?=[.,;\n]|$)/i
      )?.[1] ||
      '';
    event.links = linkOf(raw);
    event.link =
      event.links.find((x) => /teams|meet\.google|zoom\.us/i.test(x)) ||
      event.links[0] ||
      '';
    event.source = 'documento';
    if (materialLine)
      event.materials = materialLine
        .replace(
          /^(?:materiais(?: necessários)?\s*:|por favor,? leve|favor trazer|levar|trazer|prepare)\s*/i,
          ''
        )
        .replace(/\.$/, '')
        .split(/\s*,\s*|\s+e\s+/)
        .filter(Boolean);
    let out = [event];
    if (deadlineLine) {
      let d = base(
        'Confirmar presença — ' + title,
        deadlineLine,
        now,
        event.date ? +event.date.slice(0, 4) : now.getFullYear()
      );
      d.kind = 'Prazo';
      d.category = event.category;
      if (
        /^(?:.*\b(?:ate|dia)\s+(?:dia\s+)?)\d{1,2}[.!]?$/i.test(
          norm(deadlineLine)
        ) &&
        event.date
      ) {
        const day = Number(deadlineLine.match(/(\d{1,2})[.!]?$/)?.[1]),
          anchor = new Date(event.date + 'T12:00:00');
        const month = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12);
        if (day > anchor.getDate()) month.setMonth(month.getMonth() - 1);
        const candidate = new Date(
          month.getFullYear(),
          month.getMonth(),
          day,
          12
        );
        d.date =
          candidate.getDate() === day &&
          candidate.getMonth() === month.getMonth()
            ? iso(candidate)
            : '';
        d.warning = d.date
          ? 'Mês e ano inferidos pelo convite; confira.'
          : 'Data inválida; confira.';
      }
      if (
        event.date &&
        d.date > event.date &&
        d.warning.startsWith('Ano inferido')
      ) {
        const previousYear = Number(event.date.slice(0, 4)) - 1;
        d.date = dateOf(deadlineLine, now, previousYear).date;
      }
      event.deadline = d.date;
      d.notes = raw;
      d.location = event.location;
      d.link = event.link;
      out.push(d);
    }
    return out;
  }
  let chunks = raw
    .split(
      /\n+|;\s*|\.(?=\s+[A-ZÁÉÍÓÚ])|\s+e\s+(?=(?:preciso|tenho que|devo|entregar|entrega|reuni[aã]o|consulta|prova|marcar|comprar|buscar|enviar|pagar|ligar)\b)/i
    )
    .map((x) => x.trim())
    .filter((x) => x && !/^https?:\/\//i.test(x));
  return chunks.flatMap((x) => {
    const list = expandDateList(x, now);
    if (list.length) return list;
    let dt = dateOf(x, now),
      title =
        x
          .replace(/^(?:preciso|tenho que|devo|tenho)\s+/i, '')
          .replace(
            /\s+(?:hoje|amanh[ãa]|depois de amanh[ãa]|(?:segunda|terça|quarta|quinta|sexta)(?:-feira)?|sábado|domingo|dia\s+\d|\d{1,2}\/\d{1,2}|às\s+|as\s+|das\s+|até\s+).*$/i,
            ''
          )
          .trim() || x;
    let d = base(title, x, now);
    d.location =
      x.match(
        /\b(?:na|no|em)\s+((?:sala|auditório|escritório|bloco)\b[^.,;]*)/i
      )?.[1] || '';
    return d;
  });
}
const saoPaulo = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});

function zonedInstant(value, zoneId) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: zoneId,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const wallTime = Date.UTC(
    value.year,
    value.month - 1,
    value.day,
    value.hour,
    value.minute,
    value.second
  );
  let instant = wallTime;
  for (let pass = 0; pass < 3; pass++) {
    const parts = Object.fromEntries(
      formatter
        .formatToParts(instant)
        .map((part) => [part.type, Number(part.value)])
    );
    const displayed = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );
    if (displayed === wallTime) return new Date(instant);
    instant += wallTime - displayed;
  }
  throw Error('Horário ambíguo no fuso do convite.');
}

function calendarDate(value, zoneId) {
  if (!value) return { date: '', time: '' };
  let stamp = value.toString(),
    unknownZone = false;
  if (!value.isDate) {
    let instant;
    if (value.zone !== ICAL.Timezone.localTimezone) instant = value.toJSDate();
    else if (zoneId && zoneId !== 'America/Sao_Paulo') {
      try {
        instant = zonedInstant(value, zoneId);
      } catch {
        unknownZone = true;
      }
    }
    if (instant) {
      const parts = Object.fromEntries(
        saoPaulo.formatToParts(instant).map((part) => [part.type, part.value])
      );
      stamp = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
    }
  }
  return {
    date: stamp.slice(0, 10),
    time: value.isDate ? '' : stamp.slice(11, 16),
    unknownZone
  };
}

export function safeURL(value) {
  if (typeof value !== 'string' || /[\s…]|\.\.\./u.test(value)) return '';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && url.hostname
      ? url.href
      : '';
  } catch {
    return '';
  }
}

export function ics(raw) {
  const calendar = new ICAL.Component(ICAL.parse(raw));
  if (calendar.name !== 'vcalendar') throw Error('Calendário ICS inválido.');
  for (const component of calendar.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(new ICAL.Timezone({ component }));
  }
  const unique = new Set();
  return calendar.getAllSubcomponents('vevent').flatMap((component) => {
    if (component.getFirstPropertyValue('status') === 'CANCELLED') return [];
    const event = new ICAL.Event(component);
    const start = calendarDate(
      event.startDate,
      component.getFirstProperty('dtstart')?.getParameter('tzid')
    );
    const finish = calendarDate(
      component.getFirstPropertyValue('dtend') ||
        (component.hasProperty('duration') && event.startDate
          ? event.endDate
          : null),
      component.getFirstProperty('dtend')?.getParameter('tzid')
    );
    const key = JSON.stringify([
      event.uid,
      event.summary,
      start.date,
      start.time
    ]);
    if (unique.has(key)) return [];
    unique.add(key);
    const notes = event.description || '';
    const person = (prop) =>
      prop?.getParameter('cn') ||
      String(prop?.getFirstValue() || '').replace(/^mailto:/i, '');
    return [
      {
        ...base(event.summary || 'Compromisso', notes, new Date()),
        date: start.date,
        time: start.time,
        endDate: finish.date,
        endTime: finish.time || '',
        allDay: event.startDate?.isDate === true,
        notes,
        location: event.location || '',
        link:
          safeURL(component.getFirstPropertyValue('url')) ||
          linkOf(notes)[0] ||
          '',
        organizer: person(component.getFirstProperty('organizer')),
        participants: component
          .getAllProperties('attendee')
          .map(person)
          .filter(Boolean)
          .join(', '),
        kind: 'Evento',
        source: 'ics',
        warning: [
          !start.date && 'Data não informada.',
          (start.unknownZone || finish.unknownZone) &&
            'Fuso sem definição no convite; confira o horário.',
          event.isRecurring() &&
            'Convite recorrente. Confira a primeira ocorrência.'
        ]
          .filter(Boolean)
          .join(' ')
      }
    ];
  });
}

globalThis.EntreIntelligence = {
  extract,
  extractImage,
  mergeImageDeadline,
  ics,
  dateOf,
  times,
  safeURL
};
