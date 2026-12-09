const $=id=>document.getElementById(id), key='entre-dias-v1';const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,parse=s=>new Date(s+'T12:00:00'),fmt=(d,o)=>d.toLocaleDateString('pt-BR',o);let data={tasks:[],notes:{}},selected=iso(new Date()),view=parse(selected),editing=null;try{const s=JSON.parse(localStorage.getItem(key));if(s&&Array.isArray(s.tasks)&&s.notes)data=s}catch{}function save(){
  try { localStorage.setItem(key,JSON.stringify(data)); $('saved').textContent='Salvo neste dispositivo.'; return true; }
  catch { $('saved').textContent='Não foi possível salvar. Exporte um backup.'; return false; }
}
function choose(date) {
  selected = date;
  if (date) view = parse(date);
  $('taskSearch').value = '';
  render();
}
function el(tag,txt,cls){let e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}function render(){let now=new Date();$('todaylabel').textContent=fmt(now,{weekday:'long',day:'numeric',month:'long'});$('greeting').textContent=(now.getHours()<12?'Bom dia':now.getHours()<18?'Boa tarde':'Boa noite')+', Débora ♡';renderCalendar(now);$('selectedLabel').textContent=selected?fmt(parse(selected),{weekday:'long',day:'numeric',month:'long'}):'Sem data';
$('undatedTasks').setAttribute('aria-pressed',String(!selected));
$('note').closest('.notes').hidden=!selected;
const query=norm($('taskSearch').value.trim());
let ts=data.tasks.filter(t=>query?norm([t.name,t.location,t.notes,t.participants,t.organizer].filter(Boolean).join(' ')).includes(query):(t.date||'')===selected).sort((a,b)=>Number(a.done)-Number(b.done)||(a.time||'99').localeCompare(b.time||'99'));let n=ts.filter(t=>t.done).length;$('bar').style.width=(ts.length?n/ts.length*100:0)+'%';$('progressText').textContent=`${n} de ${ts.length} tarefas concluídas`;let list=$('tasks');list.replaceChildren();if(!ts.length)list.append(el('div','Nenhuma tarefa por aqui. Que tal planejar seu dia?','empty'));for(let t of ts){let r=el('div',undefined,'task'+(t.done?' done':'')),cb=el('input');cb.type='checkbox';cb.checked=t.done;cb.setAttribute('aria-label','Concluir '+t.name);cb.onchange=()=>{t.done=cb.checked;save();render()};let body=el('div',undefined,'taskbody');body.append(el('div',t.name,'name'),el('span',[[t.time,t.endTime].filter(Boolean).join('–'),t.category,t.priority==='Alta'?'Prioridade alta':t.priority==='Baixa'?'Prioridade baixa':''].filter(Boolean).join(' · '),'tag'));if(t.location)body.append(el('div',t.location,'muted'));if(EntreIntelligence.safeURL(t.link)){let a=el('a','Abrir local');a.href=t.link;a.target='_blank';a.rel='noopener noreferrer';body.append(a)}if(t.location){let a=el('a','Pesquisar endereço no Maps');a.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(t.location);a.target='_blank';a.rel='noopener noreferrer';body.append(a)}const particulars=[t.notes,t.organizer&&'Organizador: '+t.organizer,t.participants&&'Participantes: '+t.participants,Array.isArray(t.materials)&&t.materials.length&&'Materiais: '+t.materials.join(', '),Array.isArray(t.checklist)&&t.checklist.length&&'Checklist: '+t.checklist.join(', '),t.deadline&&'Prazo: '+t.deadline].filter(Boolean);if(particulars.length){let details=el('details');details.append(el('summary','Detalhes'),el('p',particulars.join('\n\n'),'task-details-text'));body.append(details)}let edit=el('button','Editar'),del=el('button','×');del.setAttribute('aria-label','Excluir '+t.name);edit.onclick=()=>open(t);del.onclick=()=>{if(confirm('Excluir esta tarefa?')){data.tasks=data.tasks.filter(x=>x.id!==t.id);save();render()}};r.append(cb,body,edit,del);list.append(r)}$('note').value=data.notes[selected]||'';let u=$('upcoming');u.replaceChildren();let next=data.tasks.filter(t=>!t.done&&t.date>=iso(now)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,6);if(!next.length)u.append(el('div','Nada pendente nos próximos dias.','muted'));next.forEach(t=>{let b=el('button');b.append(el('div',t.name),el('div',fmt(parse(t.date),{day:'numeric',month:'short'})+' '+(t.time||''),'muted'));b.onclick=()=>choose(t.date);u.append(b)})}let modalExtraFields;
function open(t){editing=t?.id||null;$('modalTitle').textContent=t?'Editar tarefa':'Nova tarefa';$('name').value=t?.name||'';$('date').value=t?t.date||'':selected;$('time').value=t?.time||'';$('category').value=t?.category||'Pessoal';$('priority').value=t?.priority||'Normal';$('taskLocation').value=t?.location||'';$('taskLink').value=t?.link||'';$('taskNotes').value=t?.notes||'';modalExtraFields=taskDetailControls($('taskExtra'),t);$('taskExtra').open=false;$('modal').showModal();$('name').focus()}$('form').onsubmit=e=>{e.preventDefault();let name=$('name').value.trim();if(!name)return;let old=data.tasks.find(t=>t.id===editing),t={...old,...readTaskDetails(modalExtraFields),id:editing||String(Date.now())+Math.random(),name,date:$('date').value,time:$('time').value,allDay:old?.allDay&&!$('time').value,category:$('category').value,priority:$('priority').value,location:$('taskLocation').value,link:EntreIntelligence.safeURL($('taskLink').value.trim()),notes:$('taskNotes').value,kind:old?.kind||'Tarefa',done:old?.done||false};if($('taskLink').value.trim()&&!t.link){toast('Use um link HTTP ou HTTPS completo.');return}const previous=data.tasks;data.tasks=[...previous.filter(x=>x.id!==t.id),t];if(!save()){data.tasks=previous;toast('Não foi possível salvar neste aparelho.');return}$('modal').close();choose(t.date);showPage('agenda');refreshReminders()};$('taskSearch').oninput=render;$('undatedTasks').onclick=()=>choose(selected?'':iso(new Date()));$('add').onclick=()=>open();$('cancel').onclick=()=>$('modal').close();$('prev').onclick=()=>moveCalendar(-1);$('next').onclick=()=>moveCalendar(1);$('month').onclick=()=>{mode=mode==='days'?'months':mode==='months'?'years':'days';render()};$('today').onclick=()=>{mode='days';choose(iso(new Date()))};$('note').oninput=()=>{data.notes[selected]=$('note').value;save()};$('export').onclick=()=>{let a=el('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download='entre-dias-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};$('import').onclick=()=>$('file').click();$('file').onchange=async()=>{try{let f=$('file').files[0];if(!f)return;let d=JSON.parse(await f.text());if(!Array.isArray(d.tasks)||!d.notes||typeof d.notes!=='object'||!d.tasks.every(t=>typeof t.id==='string'&&typeof t.name==='string'&&(t.date===''||/^\d{4}-\d{2}-\d{2}$/.test(t.date))&&typeof t.time==='string'&&typeof t.category==='string'&&typeof t.priority==='string'&&typeof t.done==='boolean')||!Object.values(d.notes).every(x=>typeof x==='string'))throw Error();if(confirm('Substituir os dados atuais pelo backup?')){data=d;save();render()}}catch{alert('Backup inválido.')}finally{$('file').value=''}};
let mode='days';
function moveCalendar(n){let y=view.getFullYear(),m=view.getMonth();view=mode==='days'?new Date(y,m+n,1):new Date(y+n*(mode==='years'?10:1),m,1);render()}
function renderCalendar(now){const taskDates=new Set(data.tasks.map(t=>t.date));const c=$('calendar'),y=view.getFullYear(),m=view.getMonth(),dec=Math.floor(y/10)*10;c.replaceChildren();c.classList.toggle('zoom',mode!=='days');$('month').textContent=mode==='days'?fmt(view,{month:'long',year:'numeric'}):mode==='months'?String(y):`${dec} – ${dec+9}`;if(mode==='days'){['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(x=>c.append(el('div',x,'weekday')));let start=new Date(y,m,1).getDay();for(let i=0;i<42;i++){let d=new Date(y,m,i-start+1),s=iso(d),b=el('button',d.getDate(),'day'+(d.getMonth()!==m?' outside':'')+(s===iso(now)?' today':'')+(s===selected?' selected':''));b.setAttribute('aria-label',fmt(d,{dateStyle:'full'}));if(taskDates.has(s))b.append(el('span','','dot'));b.onclick=()=>choose(s);c.append(b)}}else{let vals=mode==='months'?Array.from({length:16},(_,i)=>i):Array.from({length:16},(_,i)=>dec-2+i);for(let v of vals){let months=mode==='months',d=months?new Date(y,v,1):new Date(v,m,1),active=months?y===view.getFullYear()&&v===view.getMonth():v===view.getFullYear(),b=el('button',months?fmt(d,{month:'short'}).replace('.',''):v,'day'+(active?' selected':'')+((months?v>11:v<dec||v>dec+9)?' outside':''));b.onclick=()=>{view=d;mode=months?'days':'months';render()};c.append(b)}}}
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function extract(line,now=new Date()){
 let text=line.trim().replace(/^[-•*]\s*/,''),n=norm(text),date='',time='',dateToken='',timeToken='',base=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12),warning='';
 const set=(y,m,d)=>{let v=new Date(y,m-1,d,12);if(v.getFullYear()===y&&v.getMonth()===m-1&&v.getDate()===d)date=iso(v);else warning='Data inválida; corrija.'};
 let x=n.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);if(x){set(+x[1],+x[2],+x[3]);dateToken=x[0]}else if(x=n.match(/\b(\d{1,2})[/.|](\d{1,2})(?:[/.|](\d{4}|\d{2}))?\b/)){let y=x[3]?+x[3]:base.getFullYear();if(y<100)y+=2000;if(!x[3]&&new Date(y,+x[2]-1,+x[1],23,59)<base)y++;set(y,+x[2],+x[1]);dateToken=x[0];if(!x[3]&&!warning)warning='Ano inferido; confira.'}else if(x=n.match(/\b(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(\d{4}))?/)){let m=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'].indexOf(x[2])+1,y=x[3]?+x[3]:base.getFullYear();if(!x[3]&&new Date(y,m-1,+x[1],23,59)<base)y++;set(y,m,+x[1]);dateToken=x[0];if(!x[3]&&!warning)warning='Ano inferido; confira.'}else if(x=n.match(/\b(depois de amanha|amanha|hoje)\b/)){base.setDate(base.getDate()+({'hoje':0,'amanha':1,'depois de amanha':2}[x[0]]));date=iso(base);dateToken=x[0]}else if(x=n.match(/\b(domingo|segunda(?:-feira)?|terca(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|sabado)\b/)){let idx=['domingo','segunda','terca','quarta','quinta','sexta','sabado'].indexOf(x[0].split('-')[0]);base.setDate(base.getDate()+((idx-base.getDay()+7)%7||7));date=iso(base);dateToken=x[0];warning='Próxima ocorrência; confira.'}else if(x=n.match(/\bdia\s+(\d{1,2})\b/)){let m=base.getMonth()+1,y=base.getFullYear();if(+x[1]<base.getDate()){m++;if(m>12){m=1;y++}}set(y,m,+x[1]);dateToken=x[0];if(!warning)warning='Mês e ano inferidos; confira.'}
 if(x=n.match(/\b([01]?\d|2[0-3])(?:\s*h(?:oras?|rs?)?\s*([0-5]\d)?|:([0-5]\d))\b/)){time=String(+x[1]).padStart(2,'0')+':'+(x[2]||x[3]||'00');timeToken=x[0]}
 for(let token of [dateToken,timeToken])if(token){let pos=norm(text).indexOf(token);text=text.slice(0,pos)+text.slice(pos+token.length)}
 text=text.replace(/\b(?:dia|às|as|até|para o dia)\s*$/i,'').replace(/\s+(?:dia|às|até)\s+(?=\s|$)/gi,' ').replace(/\s{2,}/g,' ').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g,'');text=text.replace(/\bvc\b/gi,'você').replace(/\bpra\b/gi,'para').replace(/\btbm\b/gi,'também');text=text.charAt(0).toUpperCase()+text.slice(1);
 let category=/\b(tcc|prova|faculdade|aula|trabalho academico|seminario)\b/.test(n)?'Faculdade':/\b(reuniao|cliente|empresa|escritorio)\b/.test(n)?'Trabalho':/\b(medico|consulta|remedio|dentista|exame)\b/.test(n)?'Saúde':/\b(mercado|limpar|lavar)\b/.test(n)?'Casa':'Pessoal';return {name:text,date,time,category,priority:/\b(urgente|prioridade alta)\b/.test(n)?'Alta':'Normal',warning:warning||(!date?'Sem data identificada; escolha uma.':'')};}
function interpretLegacy(raw,now=new Date()){
 const n=norm(raw), lines=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
 const link=raw.match(/https?:\/\/teams\.(?:microsoft\.com|live\.com)\/[^\s<>]+/i)?.[0] || extractLink(raw);
 const location=lines.find(x=>/^local\s*:/i.test(x))?.replace(/^local\s*:\s*/i,'')||'';
 const address=lines.find(x=>/\b(?:CLS|SCLS|CLN|SCLN|Rua|Avenida|Av\.|Quadra|Endereço)\s*[: ]?\s*\d/i.test(x))||'';
 const subject = lines.find(line => /^(?:assunto|subject)\s*:/i.test(line));
 const meetingDate = lines.find(line => /^(?:data|quando|when|in[ií]cio|start)\s*:/i.test(line)) ||
   lines.find(line => line !== subject && /\b(?:reuni[aã]o|meeting|teams)\b/i.test(line)) ||
   lines.find(line => line !== subject && /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}|\d{1,2} de \p{L}+)\b/u.test(line));
 if (subject && meetingDate && !/anivers[aá]rio|confirme|confirmar presen[cç]a/i.test(raw)) {
  const hours = lines.find(line => /^(?:hor[aá]rio|time)\s*:/i.test(line)) || '';
  const title = subject.replace(/^[^:]+:\s*/, '');
  const event = extract(meetingDate + ' ' + hours, now);
  if (title) return [{...event, name:title, notes:raw, location, link, kind:'Evento'}];
 }
 if(/anivers[aá]rio|birthday|convite|convido/i.test(raw)&& /\d{1,2}[\/.|]\d{1,2}|\bdia\s+\d/i.test(raw)){
  const inviteLines = lines.filter(line => !/\b(?:confirme|confirmar|confirma[cç][aã]o)\b/i.test(line));
  const dateLine=inviteLines.find(x=>/^data\s*:/i.test(x))||inviteLines.find(x=>/\d{1,2}[\/.|]\d{1,2}|\bdia\s+\d/i.test(x))||raw;
  const timeLine=lines.find(x=>/^hor[aá]rio\s*:/i.test(x))||lines.find(x=>/^\s*\d{1,2}(?::\d{2}|\s*h(?:oras?|rs?)?)\s*$/.test(x))||'';
  const d=extract(dateLine+' '+timeLine,now); const age=raw.match(/(?:birthday\s*|anivers[aá]rio\s*(?:de\s*)?)(\d{1,2})|\b(\d{1,2})\s*(?:years|anos)\b/i);
  d.name=/anivers[aá]rio|birthday/i.test(raw)?'Aniversário'+(age?' de '+(age[1]||age[2])+' anos':''):'Evento / convite';d.category='Pessoal';d.location=[location,address].filter(Boolean).join(' — ');d.link=link;d.kind='Evento';if(link)d.warning=[d.warning,'Link extraído: confira os caracteres antes de usar.'].filter(Boolean).join(' ');d.notes=raw;const out=[d];
  const r=raw.match(/(?:confirme|confirmar|confirma[cç][aã]o)[\s\S]{0,100}?(?:at[eé]|dia)\s*(?:dia\s*)?(\d{1,2}[\/.]\d{1,2}(?:[\/.]\d{2,4})?|\d{1,2})/i);
  if (r) {
    const [day, month, year] = r[1].split(/[/.]/).map(Number);
    const eventDate = d.date ? parse(d.date) : null;
    let date = '';
    if (eventDate) {
      const candidate = new Date(year ? (year < 100 ? 2000 + year : year) : eventDate.getFullYear(),
        month ? month - 1 : eventDate.getMonth(), 1, 12);
      if (!year && new Date(candidate.getFullYear(), candidate.getMonth(), day, 12) > eventDate) {
        candidate.setMonth(candidate.getMonth() - (month ? 12 : 1));
      }
      const deadline = new Date(candidate.getFullYear(), candidate.getMonth(), day, 12);
      if (deadline.getMonth() === candidate.getMonth() && deadline.getDate() === day) date = iso(deadline);
    } else if (month) date = extract(r[1], now).date;
    out.push({
      ...d, date, time: '', kind: 'Prazo',
      name: 'Confirmar presença · ' + d.name,
      notes: 'Prazo de confirmação do convite.\n\n' + raw,
      warning: date ? '' : 'Confira a data de confirmação.'
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
 }
 return raw.split(/\n+|;+/).map(x=>x.trim()).filter(Boolean).filter(x=>!/^https?:\/\//i.test(x)).map(line=>{let d=extract(line,now);let m=line.match(/\btrabalho de (.+?)(?=\s+(?:entrega|at[eé]|dia|amanh[aã])\b|$)/i);if(m&&/\btcc\b/i.test(line))d.name='Trabalho de '+m[1].trim();d.name=d.name.replace(/\bTcc\b/g,'TCC').replace(/\bprof\b/gi,'professora').replace(/\s+entrega$/i,'').trim();d.kind=/entrega|prazo|at[eé] dia/i.test(line)?'Prazo':'Tarefa';d.notes=line;d.location='';d.link='';return d}).filter(d=>d.name);
}
function interpretText(raw, now = new Date()) {
  if (!raw.trim()) return [];
  const blocks = raw.split(/\n(?=(?:assunto|subject)\s*:)/i);
  return blocks.flatMap(block => {
    const suggestions = EntreIntelligence.extract(block, now);
    if (/anivers[aá]rio|birthday/i.test(block) || (!/^\s*(?:assunto|subject)\s*:/im.test(block) && /convite|convido/i.test(block))) {
      const legacy = interpretLegacy(block, now);
      if (legacy.some(item => item.kind === 'Evento')) {
        return legacy.map(item => {
          const match = suggestions.find(candidate => candidate.kind === item.kind);
          return { ...match, ...item, notes: block.trim() };
        });
      }
    }
    return suggestions;
  });
}

const extraTaskFields = [
  ['endTime', 'Horário de término', 'time'],
  ['endDate', 'Data de término', 'date'],
  ['organizer', 'Organizador', 'text'],
  ['participants', 'Participantes', 'text'],
  ['deadline', 'Prazo de confirmação', 'date'],
  ['materials', 'Materiais (um por linha)', 'textarea'],
  ['checklist', 'Checklist (um por linha)', 'textarea']
];

function taskDetailControls(container, task) {
  const fields = {};
  container.querySelector('.smart-task-fields')?.remove();
  const group = el('div', undefined, 'smart-task-fields');
  for (const [key, caption, type] of extraTaskFields) {
    const label = el('label', caption);
    const input = el(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') input.type = type;
    const value = task?.[key];
    input.value = Array.isArray(value) ? value.join('\n') : value || '';
    fields[key] = input;
    label.append(input);
    group.append(label);
  }
  container.append(group);
  return fields;
}

function readTaskDetails(fields) {
  return Object.fromEntries(Object.entries(fields).map(([key, input]) => [key,
    input.tagName === 'TEXTAREA' ? input.value.split(/\n+/).map(line => line.trim()).filter(Boolean) : input.value.trim()
  ]));
}

function sameTask(a, b) {
  return norm(a.name.trim()) === norm(b.name.trim()) && a.date === b.date && (a.time || '') === (b.time || '');
}

function hasTimeConflict(a, b) {
  if (!a.date || !a.time || !b.date || !b.time || b.done) return false;
  const startA = a.date + 'T' + a.time, startB = b.date + 'T' + b.time;
  const endA = (a.endDate || a.date) + 'T' + (a.endTime || a.time);
  const endB = (b.endDate || b.date) + 'T' + (b.endTime || b.time);
  return startA === startB || (startA < endB && startB < endA);
}

function taskWarnings(current, original, others) {
  const messages = [];
  if (original.warning) messages.push(original.warning);
  if (current.link && !EntreIntelligence.safeURL(current.link)) messages.push('Confira o link: use um endereço HTTP ou HTTPS completo.');
  if (others.some(task => sameTask(current, task))) messages.push('Já existe uma sugestão ou tarefa igual.');
  else if (others.some(task => hasTimeConflict(current, task))) messages.push('Possível conflito de horário.');
  return messages.join(' ');
}

function draftValue(row) {
  return {
    ...row.d, ...readTaskDetails(row.fields), name: row.title.value.trim(), date: row.date.value,
    time: row.time.value, category: row.cat.value, location: row.loc.value.trim(),
    link: row.link.value.trim(), notes: row.notes.value, priority: row.priority.value,
    allDay: row.d.allDay && !row.time.value
  };
}

let draftRows = [];
let importedReview;
let lastAnalyzedText = '';

function updateOrganizeButton() {
  const text = $('inbox').value.trim();
  $('interpret').disabled = ocrBusy || !text || text === lastAnalyzedText;
}
function refreshDraftWarnings() {
  const current = draftRows.map(draftValue);
  draftRows.forEach((row, index) => {
    row.warning.textContent = taskWarnings(current[index], row.d, [
      ...data.tasks, ...current.filter((_, other) => other !== index && draftRows[other].check.checked)
    ]);
  });
}

function reviewImageText(text) {
  if (!text.trim()) return [];
  const suggestions = EntreIntelligence.extractImage(text);
  return suggestions.length ? suggestions : [{
    name: 'Texto da imagem', date: '', time: '', category: 'Outros',
    kind: 'Tarefa', priority: 'Normal', notes: '', source: 'imagem',
    warning: 'Confira o texto e preencha os detalhes que a imagem não permitiu identificar.'
  }];
}

function buildDrafts() {
  const raw = $('inbox').value;
  lastAnalyzedText = raw.trim();
  updateOrganizeButton();
  const suggestions = importedReview?.text === raw ? importedReview.events
    : importedReview?.imageOnly ? reviewImageText(raw) : interpretText(raw);
  const source = $('ocrSource');
  source.classList.toggle('ocr-source-collapsed', Boolean(importedReview?.imageOnly));
  source.querySelector('summary').hidden = !importedReview?.imageOnly;
  if (!importedReview?.imageOnly) source.open = true;
  $('drafts').replaceChildren();
  draftRows = [];
  for (const d of suggestions.slice(0, 150)) {
    if (!d.name) continue;
    const card = el('div', undefined, 'draft intelligence-card');
    const check = el('input');
    check.type = 'checkbox';
    check.checked = true;
    check.setAttribute('aria-label', 'Salvar ' + d.name);
    const title = el('input');
    title.value = d.name;
    title.maxLength = 200;
    title.setAttribute('aria-label', 'Título da tarefa');
    const header = el('div', undefined, 'row');
    header.append(check, title);
    const dates = el('div', undefined, 'date-time-fields');
    const date = el('input'), time = el('input');
    date.type = 'date';
    time.type = 'time';
    date.value = d.date || '';
    time.value = d.time || '';
    const dateLabel = el('label', 'Data');
    const timeLabel = el('label', 'Horário (opcional)');
    dateLabel.append(date);
    timeLabel.append(time);
    dates.append(dateLabel, timeLabel);
    const cat = el('select'), priority = el('select');
    cat.setAttribute('aria-label', 'Categoria');
    priority.setAttribute('aria-label', 'Prioridade');
    for (const value of ['Faculdade','Trabalho','Pessoal','Saúde','Casa','Outros']) cat.add(new Option(value, value));
    for (const value of ['Normal','Alta','Baixa']) priority.add(new Option(value, value));
    cat.value = d.category || 'Outros';
    priority.value = d.priority || 'Normal';
    const loc = el('input'), link = el('input'), notes = el('textarea');
    for (const [input, label, value] of [[loc, 'Local / endereço', d.location],
      [link, 'Link do local', d.link], [notes, 'Observações', d.notes]]) {
      input.placeholder = label;
      input.setAttribute('aria-label', label);
      input.value = value || '';
    }
    const details = el('details', undefined, 'smart-task-details');
    details.append(el('summary', 'Detalhes do compromisso'));
    const fields = taskDetailControls(details, d);
    details.open = d.source !== 'imagem' && extraTaskFields.some(([key]) => Array.isArray(d[key]) ? d[key].length : d[key]);
    const warning = el('div', undefined, 'muted warn');
    card.append(el('div', '✧ ' + (d.kind || 'Tarefa'), 'intelligence-kind'), header, dates,
      cat, priority, loc, link, notes, details, warning);
    card.addEventListener('change', refreshDraftWarnings);
    $('drafts').append(card);
    draftRows.push({ check, title, date, time, cat, priority, loc, link, notes, fields, warning, d });
  }
  refreshDraftWarnings();
  $('saveDrafts').hidden = !draftRows.length;
  const count = draftRows.length;
  $('smartStatus').textContent = count === 1 ? '1 sugestão. Confira os detalhes.'
    : count ? count + ' sugestões. Confira os detalhes.' : raw.trim() ? 'Não encontrei um compromisso claro. Você pode editar o texto ou adicionar uma tarefa manualmente.' : 'Digite um texto ou escolha uma foto ou arquivo para começar.';
  if (suggestions.length > 150) $('smartStatus').textContent += ' Foram abertas as primeiras 150 sugestões.';
}

$('interpret').onclick = buildDrafts;
$('inbox').addEventListener('input', () => {
  updateOrganizeButton();
  if (!ocrBusy) $('smartStatus').textContent = $('interpret').disabled ? '' : 'Texto atualizado. Toque em Organizar com Intelligence.';
});
$('saveDrafts').onclick = () => {
  const rows = draftRows.filter(row => row.check.checked).map(draftValue);
  if (!rows.length) return;
  if (rows.some(row => !row.name || (row.link && !EntreIntelligence.safeURL(row.link)))) {
    $('smartStatus').textContent = 'Confira o título e o link das sugestões selecionadas.';
    refreshDraftWarnings();
    return;
  }
  const previous = data.tasks;
  const next = [...previous];
  for (const row of rows) {
    if (!next.some(task => sameTask(task, row))) {
      const { warning, ...task } = row;
      next.push({ ...task, link: EntreIntelligence.safeURL(task.link),
        id: crypto.randomUUID?.() || String(Date.now()) + Math.random(), done: false });
    }
  }
  const added = next.length - previous.length;
  if (!added) {
    $('smartStatus').textContent = 'As sugestões selecionadas já existem na agenda.';
    return;
  }
  data.tasks = next;
  if (!save()) {
    data.tasks = previous;
    $('smartStatus').textContent = 'Não foi possível salvar neste aparelho. O texto e as sugestões foram mantidos.';
    return;
  }
  mode = 'days';
  $('clearInbox').click();
  showPage('agenda');
  choose(rows[0].date);
  toast(added + (added === 1 ? ' tarefa adicionada.' : ' tarefas adicionadas.'));
  refreshReminders();
};
let photoUrl, ocrBusy = false, job = 0, activeWorker = null, lastPhoto = null, stopDocument, lastImageRead;
const timeout=(p,ms)=>new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('Tempo limite excedido')),ms);p.then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)})});
function busy(on) {
  ocrBusy = on;
  $('pick').disabled = on;
  updateOrganizeButton();
  $('ocrProgress').hidden = $('cancelOCR').hidden = !on;
  $('retryOCR').hidden = on || !lastPhoto;
}
function cancelScan() {
  job++;
  const worker = activeWorker;
  activeWorker = null;
  if (worker) Promise.resolve(worker.terminate()).catch(() => {});
  stopDocument?.();
  stopDocument = null;
  busy(false);
  $('smartStatus').textContent = 'Leitura cancelada.';
}
let loader;
function loadOCR() {
  if (window.Tesseract) return Promise.resolve();
  loader ??= timeout(new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = './vendor/tesseract.min.js';
    script.onload = resolve;
    script.onerror = () => reject(Error('Falha ao carregar o leitor de imagens'));
    document.head.append(script);
  }), 25000).catch(error => { loader = null; throw error; });
  return loader;
}
async function createOCR(id) {
  await loadOCR();
  if (id !== job) return null;
  const pendingWorker = Tesseract.createWorker('por+eng', 1, {
    langPath: new URL('./ocr/lang/', location.href).href.replace(/\/$/, ''),
    gzip: true, workerPath: './vendor/worker.min.js',
    corePath: new URL('./vendor/tesseract-core-lstm.wasm.js', location.href).href,
    logger: message => {
      if (id === job) $('ocrBar').value = message.progress || 0;
    }
  });
  pendingWorker.then(worker => { if (id !== job) worker.terminate().catch(() => {}); }, () => {});
  const worker = await timeout(pendingWorker, 90000);
  if (id !== job) return null;
  activeWorker = worker;
  return worker;
}
function contrastCopy(source) {
  const copy = document.createElement('canvas');
  const scale = Math.max(1, Math.min(1.6, 2200 / Math.max(source.width, source.height)));
  copy.width = Math.round(source.width * scale);
  copy.height = Math.round(source.height * scale);
  const context = copy.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, copy.width, copy.height);
  const image = context.getImageData(0, 0, copy.width, copy.height);
  const luminance = (pixels, i) => (pixels[i] * 54 + pixels[i + 1] * 183 + pixels[i + 2] * 19) >> 8;
  const histogram = new Uint32Array(256);
  let total = 0, dark = 0;
  for (let i = 0; i < image.data.length; i += 32) {
    const value = luminance(image.data, i);
    histogram[value]++;
    total++;
    if (value < 110) dark++;
  }
  const percentile = threshold => {
    let count = 0;
    return histogram.findIndex(amount => (count += amount) >= threshold * total);
  };
  const low = percentile(.03), high = percentile(.99);
  const invert = dark > total * .62;
  const range = Math.max(48, high - low);
  for (let i = 0; i < image.data.length; i += 4) {
    const gray = Math.min(255, Math.max(0, (luminance(image.data, i) - low) * 255 / range));
    const value = invert ? 255 - gray : gray;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
  }
  context.putImageData(image, 0, 0);
  return copy;
}

async function readBirthdayFooter(worker, image, id, original, suggestions) {
  if (!suggestions.some(item => item.kind === 'Evento' && item.date && /anivers[aá]rio|birthday/i.test(item.name)) ||
      suggestions.some(item => item.kind === 'Prazo' && item.date)) return null;
  $('smartStatus').textContent = 'Conferindo se há prazo de confirmação no rodapé…';
  const top = Math.floor(image.height * .51);
  const width = Math.ceil(image.width * .78);
  const height = image.height - top;
  const scale = Math.min(1.8, 2200 / Math.max(width, height));
  const footer = document.createElement('canvas');
  footer.width = Math.max(1, Math.round(width * scale));
  footer.height = Math.max(1, Math.round(height * scale));
  footer.getContext('2d').drawImage(image, 0, top, width, height, 0, 0, footer.width, footer.height);
  try {
    const { data } = await timeout(worker.recognize(footer, { tessedit_pageseg_mode: '11' }), 45000);
    if (id !== job) return null;
    const recovered = EntreIntelligence.mergeImageDeadline(original.text, suggestions, data.text);
    return recovered ? { ...original, ...recovered } : null;
  } catch {
    return null;
  } finally {
    footer.width = footer.height = 1;
  }
}

async function recognizeImage(worker, image, id) {
  const original = (await timeout(worker.recognize(image), 90000)).data;
  const score = result => {
    const candidates = EntreIntelligence.extractImage(result.text);
    const meeting = candidates.find(item => item.location === 'Google Meet');
    return (result.confidence || 0) + (meeting?.date ? 32 : 0) + (meeting?.time ? 16 : 0) +
      (meeting?.link ? 12 : 0) + (candidates.some(item => item.kind === 'Prazo' && item.date) ? 24 : 0);
  };
  const firstSuggestions = EntreIntelligence.extractImage(original.text);
  if (id !== job) return original;
  const recovered = await readBirthdayFooter(worker, image, id, original, firstSuggestions);
  if (recovered) return recovered;
  const complete = firstSuggestions.some(item => item.date && item.time);
  const incomplete = firstSuggestions.some(item =>
    (item.location === 'Google Meet' && (!item.date || !item.time)) ||
    (item.kind === 'Prazo' && !item.date));
  if (id !== job || (!incomplete && complete && original.confidence >= 60) ||
      (!incomplete && original.confidence >= 78 && original.text.trim().length >= 4)) return original;
  $('smartStatus').textContent = 'Refinando a leitura da imagem…';
  const alternative = contrastCopy(image);
  try {
    const revised = (await timeout(worker.recognize(alternative, { rotateAuto: true, tessedit_pageseg_mode: '3' }), 90000)).data;
    if (!revised.text.trim()) return original;
    return !original.text.trim() || score(revised) > score(original) ? revised : original;
  } catch (error) {
    if (!original.text.trim()) throw error;
    return original;
  } finally {
    alternative.width = alternative.height = 1;
  }
}

function appendImport(text, events = null, image = false) {
  const inbox = $('inbox');
  const before = inbox.value;
  if (events) {
    const prior = importedReview?.text === before ? importedReview.events : interpretText(before);
    importedReview = { text: [before, text].filter(Boolean).join('\n'), events: [...prior, ...events], imageOnly: image && (!before || Boolean(importedReview?.imageOnly)) };
    inbox.value = importedReview.text;
  } else {
    inbox.value = [before, text].filter(Boolean).join('\n');
    if (importedReview?.text === before) {
      importedReview = { text: inbox.value, events: [...importedReview.events, ...interpretText(text)] };
    }
  }
  buildDrafts();
}
function readWithDocumentWorker(file, kind) {
  const worker = new Worker('./vendor/document-worker.js', { type: 'module' });
  const reading = new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => data.error ? reject(Error(data.error)) : resolve(data);
    worker.onerror = () => reject(Error('Falha ao abrir o leitor de documentos.'));
    stopDocument = () => { worker.terminate(); reject(Error('Leitura cancelada.')); };
    worker.postMessage({ kind, file });
  });
  return timeout(reading, 45000).finally(() => worker.terminate());
}
async function readPDF(file, id) {
  const pdf = await import('./vendor/pdf.min.mjs');
  if (id !== job) return '';
  pdf.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', location.href).href;
  const loading = pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, useSystemFonts: true });
  if (id !== job) { await loading.destroy(); return ''; }
  stopDocument = () => { loading.destroy().catch(() => {}); };
  try {
    const documentPDF = await timeout(loading.promise, 45000);
    if (documentPDF.numPages > 30) throw Error('O PDF tem mais de 30 páginas. Envie apenas as páginas relevantes.');
    const parts = [];
    for (let number = 1; number <= documentPDF.numPages && id === job; number++) {
      $('smartStatus').textContent = 'Lendo página ' + number + ' de ' + documentPDF.numPages + '…';
      const page = await documentPDF.getPage(number);
      const layer = await page.getTextContent();
      let text = layer.items.map(item => (item.str || '') + (item.hasEOL ? '\n' : ' ')).join('').trim();
      if (!text) {
        const viewport = page.getViewport({ scale: Math.min(2, 1900 / Math.max(page.view[2] - page.view[0], page.view[3] - page.view[1])) });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        const worker = activeWorker || await createOCR(id);
        if (!worker || id !== job) return '';
        text = (await recognizeImage(worker, canvas, id)).text.trim();
        canvas.width = canvas.height = 1;
      }
      page.cleanup();
      if (text) parts.push(text);
    }
    return parts.join('\n\n');
  } finally {
    await loading.destroy().catch(() => {});
  }
}
async function scan(file) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    $('smartStatus').textContent = 'Escolha um arquivo com até 20 MB.';
    return;
  }
  if (ocrBusy) cancelScan();
  lastPhoto = file;
  const id = ++job;
  const kind = file.name.split('.').pop().toLowerCase();
  busy(true);
  $('ocrBar').removeAttribute('value');
  $('smartStatus').textContent = 'Preparando leitura…';
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = null;
  $('preview').hidden = true;
  $('preview').removeAttribute('src');
  try {
    let result;
    if (isImage(file)) {
      photoUrl = URL.createObjectURL(file);
      $('preview').src = photoUrl;
      $('preview').hidden = false;
      const image = await timeout(imageForOCR(file, photoUrl), 35000);
      if (id !== job) return;
      const worker = await createOCR(id);
      if (!worker || id !== job) return;
      $('smartStatus').textContent = 'Lendo texto da imagem…';
      const recognition = await recognizeImage(worker, image, id);
      result = { text: recognition.text.trim(), confidence: recognition.confidence, events: recognition.suggestions };
      image.width = image.height = 1;
    } else if (kind === 'pdf') {
      result = { text: await readPDF(file, id) };
    } else {
      result = await readWithDocumentWorker(file, kind);
    }
    if (id !== job) return;
    if (!result.text && !result.events?.length) throw Error('Nenhum texto ou compromisso encontrado.');
    if (result.text.length > 200000 || result.events?.length > 150) throw Error('O arquivo tem conteúdo demais. Envie em partes.');
    let events = result.events;
    if (!events?.length && !isImage(file)) {
      const suggestions = interpretText(result.text);
      const dated = suggestions.filter(item => item.date);
      events = dated.length ? dated : [{
        name: file.name.replace(/\.[^.]+$/, ''), date: '', time: '', category: 'Outros',
        kind: 'Tarefa', priority: 'Normal', notes: result.text,
        location: '', link: '', warning: 'Sem data identificada; escolha uma antes de salvar.'
      }];
    }
    const source = isImage(file) ? 'imagem' : kind;
    const suggestions = isImage(file) ? result.events || reviewImageText(result.text)
      : events?.length ? events : interpretText(result.text);
    const inbox = $('inbox');
    if (source === 'imagem' && file === lastImageRead?.file && inbox.value === lastImageRead.applied) {
      inbox.value = lastImageRead.previous;
      importedReview = lastImageRead.review;
    }
    const previous = inbox.value, review = importedReview;
    appendImport(result.text, suggestions.map(event => ({ ...event, source })), source === 'imagem');
    if (source === 'imagem') {
      lastImageRead = { file, previous, review, applied: inbox.value };
      if (importedReview?.imageOnly) $('ocrSource').open = false;
    }
    if (Number.isFinite(result.confidence)) {
      $('smartStatus').textContent += ' Confiança estimada da leitura: ' + Math.round(result.confidence) + '%.';
    }
  } catch (error) {
    if (id === job) $('smartStatus').textContent = 'Não foi possível ler o arquivo. ' + error.message;
  } finally {
    if (id === job) {
      // Invalidates any OCR worker that finishes starting after a timeout.
      job++;
      activeWorker?.terminate().catch(() => {});
      activeWorker = null;
      stopDocument = null;
      busy(false);
    }
  }
}
$('cancelOCR').onclick = cancelScan;
$('retryOCR').onclick = () => scan(lastPhoto);
$('pick').onclick=()=>$('photo').click();$('photo').onchange=()=>readFileInput('photo',scan);$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('active')};$('drop').ondragleave=()=>$('drop').classList.remove('active');$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('active');openAttachment(e.dataTransfer.files[0])};document.addEventListener('paste',e=>{let f=Array.from(e.clipboardData?.items||[]).find(x=>x.type.startsWith('image/'))?.getAsFile();if(f&&!$('launchPage').hidden){e.preventDefault();scan(f)}});$('clearInbox').onclick=()=>{cancelScan();lastPhoto=null;lastImageRead=null;importedReview=null;$('ocrSource').open=true;$('ocrSource').classList.remove('ocr-source-collapsed');$('ocrSource').querySelector('summary').hidden=true;busy(false);$('inbox').value='';lastAnalyzedText='';updateOrganizeButton();$('drafts').replaceChildren();draftRows=[];$('saveDrafts').hidden=true;$('preview').hidden=true;$('photo').value='';$('smartStatus').textContent='';if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;$('preview').removeAttribute('src')};

function extractLink(raw) {
  return (raw.match(/https?:\/\/[^\s<>"']+/gi) || [])
    .map(link => /…|\.\.\./.test(link) ? '' : EntreIntelligence.safeURL(link.replace(/[.,;)>]+$/, '')))
    .find(Boolean) || '';
}
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const motionEasing = 'cubic-bezier(.22, 1, .36, 1)';

function reveal(element, duration = 320) {
  if (motionPreference.matches || !element.animate) return;
  element.animate(
    [{ opacity: .45, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' }],
    { duration, easing: motionEasing }
  );
}

function showPage(page) {
  const changed = document.body.dataset.page !== page;
  for (const [name, id, nav] of [
    ['home', 'homePage', 'navHome'], ['agenda', 'agendaPage', 'navAgenda'],
    ['launch', 'launchPage', 'navLaunch'], ['settings', 'settingsPage', 'navSettings']
  ]) {
    const active = name === page;
    $(id).hidden = !active;
    if (active) {
      $(nav).setAttribute('aria-current', 'page');
      if (changed && $('splash').hidden) reveal($(id));
    } else $(nav).removeAttribute('aria-current');
  }
  document.body.dataset.page = page;
  window.scrollTo(0, 0);
}
$('navAgenda').onclick=()=>{showPage('agenda');refreshReminders()};$('navLaunch').onclick=()=>showPage('launch');$('navSettings').onclick=()=>showPage('settings');
let toastTimer;function toast(msg){document.querySelector('.toast')?.remove();let t=el('div',msg,'toast');t.setAttribute('role','status');document.body.append(t);clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.remove(),4000)}
let offsets=[7,5,3,1,0];function dayDiff(date,now=new Date()){let [y,m,d]=date.split('-').map(Number);return Math.round((Date.UTC(y,m-1,d)-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000)}
function refreshReminders(){let list=$('reminderList');list.replaceChildren();let due=data.tasks.filter(t=>!t.done&&offsets.includes(dayDiff(t.date))).sort((a,b)=>a.date.localeCompare(b.date));if(!due.length)list.append(el('p','Nenhum lembrete previsto para hoje.','muted'));for(let t of due){let n=dayDiff(t.date),r=el('div',undefined,'reminderItem');r.append(el('strong',t.name),el('div',(n===0?'Hoje':n===1?'Falta 1 dia':`Faltam ${n} dias`)+(t.time?' · '+t.time:''),'muted'));list.append(r);}}
function icsEscape(v){return String(v||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;')}
function fold(line){let out='',n=0;for(let c of line){let size=new TextEncoder().encode(c).length;if(n+size>75){out+='\r\n ';n=1}out+=c;n+=size}return out}
function makeICS(tasks){let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Entre Dias//Agenda//PT-BR','CALSCALE:GREGORIAN'];for(let t of tasks.filter(t=>!t.done&&t.date)){let date=t.date.replace(/-/g,''),time=t.time?.replace(':','');lines.push('BEGIN:VEVENT','UID:'+icsEscape(t.id)+'@entredias','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z'),time?'DTSTART:'+date+'T'+time+'00':'DTSTART;VALUE=DATE:'+date,'SUMMARY:'+icsEscape(t.name),'LOCATION:'+icsEscape(t.location),'DESCRIPTION:'+icsEscape([t.notes,t.organizer&&'Organizador: '+t.organizer,
 t.participants&&'Participantes: '+t.participants,Array.isArray(t.materials)&&t.materials.length&&'Materiais: '+t.materials.join(', '),
 Array.isArray(t.checklist)&&t.checklist.length&&'Checklist: '+t.checklist.join(', '),t.deadline&&'Prazo: '+t.deadline].filter(Boolean).join('\n\n')));
 const endDate=(t.endDate||t.date).replace(/-/g,'');
 const endTime=t.endTime?.replace(':','');
 if(time&&endTime&&endDate+'T'+endTime>date+'T'+time)lines.push('DTEND:'+endDate+'T'+endTime+'00');
 if(!time&&t.allDay&&t.endDate&&endDate>date)lines.push('DTEND;VALUE=DATE:'+endDate);for(let n of offsets)lines.push('BEGIN:VALARM','TRIGGER:'+(n?'-P'+n+'D':'PT0M'),'ACTION:DISPLAY','DESCRIPTION:'+icsEscape(t.name),'END:VALARM');lines.push('END:VEVENT')}lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n'}
$('ics').onclick=()=>{let a=el('a'),u=URL.createObjectURL(new Blob([makeICS(data.tasks)],{type:'text/calendar;charset=utf-8'}));a.href=u;a.download='entre-dias.ics';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);toast('Importe no calendário do celular e confira os alertas.')};
const standaloneMode = matchMedia('(display-mode: standalone)');
let installPrompt;
let installedInThisSession = false;

function updateInstallState() {
  const installed = standaloneMode.matches || navigator.standalone === true || installedInThisSession;
  $('installStatus').hidden = !installed;
  $('installHelp').hidden = installed || !!installPrompt;
  $('installApp').hidden = installed || !installPrompt;
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  updateInstallState();
});
window.addEventListener('appinstalled', () => {
  installedInThisSession = true;
  installPrompt = null;
  updateInstallState();
});
standaloneMode.addEventListener?.('change', updateInstallState);
window.addEventListener('pageshow', updateInstallState);
$('installApp').onclick = async () => {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = null;
  try {
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') installedInThisSession = true;
  } catch {
    toast('Use o menu do navegador para instalar o Entre Dias.');
  }
  updateInstallState();
};
updateInstallState();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(console.warn);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshReminders(); });
setInterval(refreshReminders, 60000);
render();refreshReminders();showPage('home');

// Entrada rápida e atalhos: nenhum áudio é enviado sem ação explícita.
let recognition=null, recording=null, stream=null, audioBlob=null, audioURL=null, voiceEpoch=0, recordTimer, recordClock;
function voiceMsg(msg){$('voiceStatus').textContent=msg}
function focusText(){if(document.body.dataset.page!=='launch')showPage('launch');if(!recording&&!$('transcribeAudio').disabled)$('voiceBox').hidden=true;$('ocrSource').open=true;$('inbox').focus()}
function voicePanel(){if(document.body.dataset.page!=='launch')showPage('launch');$('voiceBox').hidden=false;}
$('quickAdd').onclick=()=>showPage('launch');$('textBtn').onclick=focusText;$('voiceBtn').onclick=voicePanel;$('cameraBtn').onclick=()=> $('cameraFile').click();$('cameraFile').onchange=()=>readFileInput('cameraFile',scan);
function appendSpeech(text){if(text.trim())appendImport(text.trim(),interpretText(text).map(task=>({...task,source:'áudio'})))}
$('startVoice').onclick=()=>{if(recognition||recording||$('recordAudio').disabled)return;let SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){focusText();voiceMsg('Use o microfone do teclado do iPhone para ditar neste campo.');return}let r=new SR(), epoch=++voiceEpoch;recognition=r;r.lang='pt-BR';r.interimResults=true;r.continuous=false;let finalText='';r.onresult=e=>{if(epoch!==voiceEpoch)return;let interim='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)finalText+=e.results[i][0].transcript+' ';else interim+=e.results[i][0].transcript}voiceMsg('Ouvindo: '+finalText+interim)};r.onerror=e=>{if(epoch===voiceEpoch)voiceMsg('Ditado indisponível: '+e.error+'. Use o microfone do teclado.');};r.onend=()=>{if(epoch!==voiceEpoch)return;recognition=null;$('stopVoice').hidden=true;$('startVoice').hidden=false;if(finalText.trim()){appendSpeech(finalText);voiceMsg('Ditado concluído. Confira as sugestões.')}};try{r.start();$('stopVoice').hidden=false;$('startVoice').hidden=true;voiceMsg('Ouvindo…')}catch(e){recognition=null;voiceMsg('Não foi possível iniciar. Use o teclado.')}};
$('stopVoice').onclick=()=>{try{recognition?.stop()}catch{}};
for (const id of ['attachment', 'photo', 'cameraFile', 'audioFile']) {
  $(id).addEventListener('click', event => { event.currentTarget.value = ''; });
}

function readFileInput(id, open) {
  const file = $(id).files[0];
  if (file) open(file);
}

function isImage(file) {
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|heic|heif|avif|tiff?)$/i.test(file.name);
}

function decodeWithWorker(kind, blob) {
  const worker = new Worker('./vendor/codec-worker.js', { type: 'module' });
  const result = new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => data.error ? reject(Error(data.error)) : resolve(data);
    worker.onerror = () => reject(Error('Não foi possível carregar o leitor de arquivos.'));
    worker.postMessage({ kind, blob });
  });
  return timeout(result, 30000).finally(() => worker.terminate());
}

async function imageForOCR(file, url) {
  if (file.size > 20 * 1024 * 1024) throw Error('Escolha uma imagem com até 20 MB.');
  const image = new Image();
  image.src = url;
  try { await image.decode(); }
  catch {
    const signature = new TextDecoder().decode(await file.slice(4, 24).arrayBuffer());
    if (!/\.(heic|heif)$/i.test(file.name) && !/^ftyp.*(heic|heix|hevc|hevx|mif1)/.test(signature)) {
      throw Error('O navegador não abre esta imagem. Tente em JPEG ou PNG.');
    }
    const converted = await decodeWithWorker('heic', file);
    const temporary = URL.createObjectURL(converted.image);
    try {
      image.src = temporary;
      await image.decode();
    } finally {
      URL.revokeObjectURL(temporary);
    }
  }
  const scale = Math.min(1, 2200 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function openAttachment(file) {
  if (!file) return;
  if (isImage(file)) return scan(file);
  if (file.type.startsWith('audio/') || /\.(m4a|mp4|aac|mp3|wav|flac|ogg|opus|webm|aiff?)$/i.test(file.name)) {
    voicePanel();
    return setAudio(file);
  }
  if (/\.(pdf|docx|xlsx|xls|ods|csv|tsv|txt|eml|ics)$/i.test(file.name)) return scan(file);
  $('smartStatus').textContent = 'Formato indisponível. Use PDF, DOCX, Excel, CSV, EML, ICS, TXT, áudio ou imagem.';
}

function setAudio(blob) {
  if (!blob.size || blob.size > 20 * 1024 * 1024) {
    voiceMsg('Escolha um áudio com até 20 MB.');
    return;
  }
  if ($('transcribeAudio').disabled) cancelWhisper();
  if (audioURL) URL.revokeObjectURL(audioURL);
  audioBlob = blob;
  audioURL = URL.createObjectURL(blob);
  $('audioPreview').src = audioURL;
  $('audioPreview').hidden = false;
  $('transcribeAudio').hidden = false;
  $('removeAudio').hidden = false;
  $('transcribeAudio').click();
}

$('chooseAttachment').onclick = () => $('attachment').click();
$('attachment').onchange = () => readFileInput('attachment', openAttachment);
$('chooseAudio').onclick = () => $('audioFile').click();
$('audioFile').onchange = () => readFileInput('audioFile', setAudio);
function resetRecordingControls() {
  clearInterval(recordClock);
  $('recordElapsed').hidden = true;
  $('recordAudio').textContent = 'Gravar áudio';
  $('recordAudio').disabled = false;
  $('chooseAudio').disabled = false;
}

$('recordAudio').onclick = async () => {
  if (recording?.state === 'recording') {
    $('recordAudio').disabled = true;
    recording.stop();
    return;
  }
  if (recording || stream || recognition || $('transcribeAudio').disabled) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    voiceMsg('Gravação indisponível. Use o ditado ou importe um áudio.');
    return;
  }
  const epoch = ++voiceEpoch;
  $('recordAudio').disabled = $('chooseAudio').disabled = true;
  voiceMsg('Aguardando o microfone…');
  try {
    const input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: { ideal: true }, noiseSuppression: { ideal: true }, autoGainControl: { ideal: true } } });
    if (epoch !== voiceEpoch) {
      input.getTracks().forEach(track => track.stop());
      return;
    }
    stream = input;
    const formats = /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)/.test(navigator.userAgent)
      ? ['audio/mp4', 'audio/webm;codecs=opus']
      : ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const mimeType = formats.find(type => MediaRecorder.isTypeSupported?.(type));
    const recorder = new MediaRecorder(input, mimeType ? { mimeType } : {});
    const chunks = [];
    let failed = false;
    recording = recorder;
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => {
      failed = true;
      voiceMsg('A gravação foi interrompida. Tente novamente.');
      input.getTracks().forEach(track => track.stop());
    };
    recorder.onstop = () => {
      input.getTracks().forEach(track => track.stop());
      if (recording !== recorder) return;
      clearTimeout(recordTimer);
      stream = recording = null;
      resetRecordingControls();
      if (epoch !== voiceEpoch || failed) return;
      if (chunks.length) setAudio(new Blob(chunks, { type: recorder.mimeType || chunks[0].type }));
      else voiceMsg('Nenhum áudio gravado. Confira o microfone.');
    };
    recorder.start();
    recordTimer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 179_000);
    $('recordAudio').disabled = false;
    $('recordAudio').textContent = 'Parar e transcrever';
    $('recordElapsed').hidden = false;
    const started = Date.now();
    const tick = () => {
      const seconds = Math.floor((Date.now() - started) / 1000);
      $('recordElapsed').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    };
    tick();
    recordClock = setInterval(tick, 250);
    voiceMsg('Gravando…');
  } catch {
    if (epoch !== voiceEpoch) return;
    stream?.getTracks().forEach(track => track.stop());
    stream = recording = null;
    resetRecordingControls();
    voiceMsg('Não foi possível gravar. Confira a permissão do microfone.');
  }
};

function clearVoice() {
  cancelWhisper();
  clearTimeout(recordTimer);
  voiceEpoch++;
  try { recognition?.abort(); } catch {}
  recognition = null;
  if (recording?.state === 'recording') recording.stop();
  stream?.getTracks().forEach(track => track.stop());
  stream = recording = null;
  const preview = $('audioPreview');
  preview.pause();
  preview.removeAttribute('src');
  preview.load();
  if (audioURL) URL.revokeObjectURL(audioURL);
  audioURL = audioBlob = null;
  preview.hidden = $('transcribeAudio').hidden = $('removeAudio').hidden = true;
  resetRecordingControls();
  $('startVoice').hidden = false;
  $('stopVoice').hidden = true;
  voiceMsg('Grave ou importe um áudio, ou use o ditado.');
}
$('removeAudio').onclick=clearVoice;let previousClear=$('clearInbox').onclick;$('clearInbox').onclick=()=>{clearVoice();previousClear()};
let whisperWorker=null, whisperTimer=null, whisperJob=0;
function cancelWhisper(){whisperJob++;clearTimeout(whisperTimer);whisperWorker?.terminate();whisperWorker=null;$('transcribeAudio').disabled=false;if(!recording)$('recordAudio').disabled=false;$('cancelWhisper').hidden=true;$('whisperProgress').hidden=true;}
$('cancelWhisper').onclick=()=>{cancelWhisper();voiceMsg('Transcrição cancelada. Áudio preservado.');};
async function decodeAudio(blob) {
  const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineContext) throw Error('Decodificação indisponível neste navegador.');
  let decoded;
  try {
    const decoder = new OfflineContext(1, 1, 16000);
    decoded = await decoder.decodeAudioData(await blob.arrayBuffer());
  } catch {
    const header = new TextDecoder().decode(await blob.slice(0, 4).arrayBuffer());
    if (header !== 'OggS') throw Error('Este navegador não conseguiu abrir o áudio. Tente M4A, MP3 ou WAV.');
    const { mono, sampleRate } = await decodeWithWorker('ogg', blob);
    decoded = new AudioBuffer({ length: mono.length, sampleRate });
    decoded.copyToChannel(mono, 0);
  }
  if (!decoded.length || decoded.duration > 180) throw Error('Use um áudio de até 3 minutos.');
  const mix = new OfflineContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const source = mix.createBufferSource();
  source.buffer = decoded;
  const filter = mix.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 65;
  source.connect(filter);
  filter.connect(mix.destination);
  source.start();
  const samples = (await mix.startRendering()).getChannelData(0);
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  if (peak < .0005) throw Error('Gravação sem sinal de áudio.');
  if (peak < .15) {
    const gain = Math.min(3, .25 / peak);
    for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  }
  return samples;
}

$('transcribeAudio').onclick = async () => {
  if (!audioBlob || $('transcribeAudio').disabled) return;
  const id = ++whisperJob;
  $('transcribeAudio').disabled = $('recordAudio').disabled = true;
  $('cancelWhisper').hidden = $('whisperProgress').hidden = false;
  $('whisperProgress').removeAttribute('value');
  voiceMsg('Preparando áudio…');
  const fail = message => {
    if (id !== whisperJob) return;
    cancelWhisper();
    voiceMsg(message + ' Áudio preservado. Você pode tentar novamente.');
  };
  whisperTimer = setTimeout(() => fail('Tempo limite de processamento.'), 600_000);
  try {
    const samples = await decodeAudio(audioBlob);
    if (id !== whisperJob) return;
    whisperWorker = new Worker('./whisper-worker.js?v=31', { type: 'module' });
    whisperWorker.onerror = () => fail('Não foi possível carregar o modelo. Confira a preparação em Opções.');
    whisperWorker.onmessage = ({ data: message }) => {
      if (id !== whisperJob) return;
      if (message.type === 'loading') voiceMsg('Iniciando o modelo de voz…');
      if (message.type === 'running') voiceMsg('Transcrevendo no aparelho… mantenha a tela aberta.');
      if (message.type === 'error') fail('Falha durante a transcrição. Confira a preparação em Opções.');
      if (message.type === 'done') {
        cancelWhisper();
        const text = message.text?.replace(/\[(?:m[uú]sica|music|sil[eê]ncio|ru[ií]do|noise|aplausos)\]/gi, '').trim();
        if (text) {
          appendSpeech(text);
          $('transcribeAudio').hidden = true;
          voiceMsg('Transcrição concluída. Confira datas e horários.');
        } else voiceMsg('Nenhuma fala reconhecida. Grave novamente mais perto do microfone.');
      }
    };
    whisperWorker.postMessage(samples, [samples.buffer]);
  } catch (error) {
    fail(error.message);
  }
};
let welcomeExit;

function resetSplashMotion() {
  welcomeExit?.cancel();
  welcomeExit = null;
  $('splash').inert = false;
}

function setPasswordVisible(visible) {
  $('privatePassword').type = visible ? 'text' : 'password';
  $('togglePassword').textContent = visible ? 'Ocultar' : 'Mostrar';
  $('togglePassword').setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
}

$('togglePassword').onclick = () => setPasswordVisible($('privatePassword').type === 'password');
$('privateLogin').addEventListener('submit', () => setPasswordVisible(false));

function welcomeStep(step, animate = false) {
  const gate = $('splash');
  const login = step === 1 && document.body.classList.contains('auth-pending');
  gate.dataset.step = login ? 1 : 0;
  $('privateLogin').hidden = !login;
  if (!login) setPasswordVisible(false);
  $('enterApp').hidden = login;
  $('dedication').hidden = login;
  gate.querySelectorAll('[data-welcome]').forEach(button => {
    button.setAttribute('aria-current', String(Number(button.dataset.welcome) === Number(login)));
  });
  if (animate) reveal(login ? $('privateLogin') : $('dedication'), 460);
}

function showSplash() {
  resetSplashMotion();
  $('splash').hidden = false;
  welcomeStep(0);
}

function closeSplash() {
  const gate = $('splash');
  if (document.body.classList.contains('auth-pending') || gate.hidden || welcomeExit) return;
  try { sessionStorage.setItem('entre-dias-welcome', '1'); } catch {}
  if (motionPreference.matches || !gate.animate) {
    gate.hidden = true;
    return;
  }
  gate.inert = true;
  const animation = gate.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 520, easing: motionEasing, fill: 'forwards'
  });
  welcomeExit = animation;
  animation.finished.then(() => {
    if (welcomeExit !== animation) return;
    gate.hidden = true;
    resetSplashMotion();
    document.querySelector('.bottomnav [aria-current="page"]')?.focus({ preventScroll: true });
  }, () => {});
}

$('enterApp').onclick = () => {
  if (document.body.classList.contains('auth-pending')) {
    welcomeStep(1, true);
    $('privateUser').focus({ preventScroll: true });
  } else closeSplash();
};
document.querySelectorAll('[data-welcome]').forEach(button => {
  button.onclick = () => welcomeStep(Number(button.dataset.welcome), true);
});
welcomeStep(0);
$('replaySplash').onclick = showSplash;
function shortcutURL(action){let u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('abrir',action);return u.href}for(let [id,action] of [['copyVoice','voz'],['copyPhoto','foto'],['copyText','texto'],['copyAgenda','agenda']])$(id).onclick=async()=>{let u=shortcutURL(action);try{await navigator.clipboard.writeText(u);toast('Link copiado para o Atalhos.')}catch{prompt('Copie este link',u)}};
let params=new URLSearchParams(location.search), action=params.get('abrir');if(action){closeSplash();if(action==='agenda')showPage('agenda');else{showPage('launch');if(action==='voz')voicePanel();if(action==='foto'){$('voiceBox').hidden=false;voiceMsg('Toque em Fotografar ou Escolher imagem.');}if(params.get('texto'))appendSpeech(params.get('texto'))}history.replaceState(null,'',location.pathname)}else{try{if(!sessionStorage.getItem('entre-dias-welcome'))showSplash()}catch{showSplash()}}


const paths={home:'M3 10 12 3l9 7v10h-6v-7H9v7H3z',calendar:'M4 6h16v15H4z M4 10h16 M8 3v6 M16 3v6',plus:'M12 4v16 M4 12h16',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3 M8 22h8',camera:'M3 7h5l2-3h4l2 3h5v13H3z M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8',pen:'M4 16 16 4l4 4L8 20H4z M14 6l4 4',upload:'M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6'};
function glyph(key){return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`}
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=glyph(x.dataset.icon));for(const [id,key] of [['homeVoice','mic'],['homePhoto','camera'],['quickAdd','pen'],['homeFile','upload'],['voiceBtn','mic'],['cameraBtn','camera'],['textBtn','pen']])$(id).querySelector('span').innerHTML=glyph(key);
function renderHome(){const taskDates=new Set(data.tasks.map(t=>t.date));const today=iso(new Date());const hc=$('homeCalendar'), now=new Date(), y=now.getFullYear(), m=now.getMonth();$('homeMonth').textContent=fmt(now,{month:'long',year:'numeric'});hc.replaceChildren();['D','S','T','Q','Q','S','S'].forEach(x=>hc.append(el('div',x,'weekday')));for(let i=0;i<42;i++){let d=new Date(y,m,i-new Date(y,m,1).getDay()+1),k=iso(d),b=el('button',d.getDate(),'day'+(d.getMonth()!==m?' outside':'')+(k===today?' selected':''));if(taskDates.has(k))b.append(el('span','','dot'));b.onclick=()=>{choose(k);showPage('agenda')};hc.append(b)}$('homeCalendarOpen').onclick=()=>{choose(today);showPage('agenda')};for(const [id,items] of [['homeTasks',data.tasks.filter(t=>t.date===today)],['homeUpcoming',data.tasks.filter(t=>!t.done&&t.date>today).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))).slice(0,6)]]){const root=$(id);root.replaceChildren();if(!items.length)root.append(el('p',id==='homeTasks'?'Seu dia está livre por enquanto.':'Nenhum compromisso futuro.','empty'));for(const t of items){const row=el('button',undefined,'homeitem');row.append(el('strong',t.name),el('span',[fmt(parse(t.date),{day:'numeric',month:'short'}),t.time,t.category,t.done?'Concluído':''].filter(Boolean).join(' · '),'muted'));row.onclick=()=>{choose(t.date);showPage('agenda');open(t)};root.append(row)}}}
const originalRender=render;render=function(){originalRender();renderHome()};renderHome();$('navHome').onclick=()=>{renderHome();showPage('home')};$('homeToday').onclick=()=>{choose(iso(new Date()));showPage('agenda')};$('homeVoice').onclick=voicePanel;$('homePhoto').onclick=()=>{showPage('launch');$('cameraFile').click()};$('homeFile').onclick=()=>{showPage('launch');$('attachment').click()};
if(!action)showPage('home');
