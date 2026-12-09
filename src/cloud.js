import { DEFAULT_REMINDER_DAYS, REMINDER_METADATA_KEY, normalizeReminderDays } from './reminder-settings.js';
import { createClient } from '@supabase/supabase-js';
(async()=>{
const offlineKey = 'entre-dias-verified-user';
const cfg=window.ENTRE_DIAS_CONFIG||{},status=m=>$('cloudStatus').textContent=m;
const gate=$('splash'),f=$('privateLogin'),msg=$('privateLoginStatus'),enterButton=$('enterApp');
function lock(){document.body.classList.add('auth-pending');showSplash();}
function unlock(){document.body.classList.remove('auth-pending');f.hidden=true;enterButton.hidden=false;}
lock();
if(!cfg.url||!cfg.publishableKey){msg.textContent='Configure o arquivo config.js para conectar a agenda.';f.querySelector('button[type=submit]').disabled=true;return;}
let syncTimer;let client,user=null,busy=false,again=false,baseline={},pending={},storageKey='',sessionEpoch=0;const snapshot=()=>Object.fromEntries([...data.tasks.map(t=>['task:'+t.id,{kind:'task',value:t}]),...Object.entries(data.notes).map(([k,v])=>['note:'+k,{kind:'note',value:v}])].map(([k,v])=>[k,JSON.parse(JSON.stringify(v))]));const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function persist(){localStorage.setItem(storageKey,JSON.stringify({baseline,pending}));}
function apply(rows){const items=Object.entries(rows);data={tasks:items.filter(([k,v])=>k.startsWith('task:')&&v?.kind==='task'&&v.value?.id).map(([,v])=>v.value),notes:Object.fromEntries(items.filter(([k,v])=>k.startsWith('note:')&&v?.kind==='note').map(([k,v])=>[k.slice(5),v.value]))};render();refreshReminders();}
function capture(){let next=snapshot();for(let k of new Set([...Object.keys(baseline),...Object.keys(next)])){if(!eq(baseline[k],next[k]))pending[k]=next[k]??null;}baseline=next;persist();}
save=function(){if(!user)return false;const previousBaseline=baseline,previousPending={...pending};try{capture();status('Alterações guardadas neste aparelho; sincronizando…');$('saved').textContent='Salvo localmente; sincronização pendente.';clearTimeout(syncTimer);syncTimer=setTimeout(sync,400);return true;}catch(e){baseline=previousBaseline;pending=previousPending;status('Falha ao guardar alterações: '+e.message);return false;}};
async function sync(){if(!user)return;if(busy){again=true;return;}busy=true;let epoch=sessionEpoch,uid=user.id;try{for(const [k,v] of Object.entries(pending)){const q=v===null?client.from('agenda_items').delete().eq('user_id',uid).eq('item_key',k):client.from('agenda_items').upsert({user_id:uid,item_key:k,payload:v,updated_at:new Date().toISOString()});let {error}=await q;if(epoch!==sessionEpoch)return;if(error)throw error;if(eq(pending[k],v))delete pending[k];persist();}let remote={},from=0;while(true){let {data:rows,error}=await client.from('agenda_items').select('item_key,payload').eq('user_id',uid).order('item_key').range(from,from+499);if(epoch!==sessionEpoch)return;if(error)throw error;for(let r of rows)remote[r.item_key]=r.payload;if(rows.length<500)break;from+=500;}for(let [k,v] of Object.entries(pending)){if(v===null)delete remote[k];else remote[k]=v;}baseline=remote;persist();if(!eq(snapshot(),remote))apply(remote);status('Sincronizado · '+new Date().toLocaleTimeString('pt-BR'));$('saved').textContent='Sincronizado com a nuvem.';}catch(e){if(epoch===sessionEpoch)status('Sem sincronização: '+e.message+'. Alterações locais preservadas.');}finally{busy=false;if(again){again=false;sync();}}}
async function enter(u,offline=false,animateEntry=false){sessionEpoch++;user=u;loadReminderSettings(u,offline);if(!offline)localStorage.setItem(offlineKey,u.id);storageKey='entre-dias-cloud:'+u.id;let previous;try{previous=JSON.parse(localStorage.getItem(storageKey));}catch{}baseline=previous?.baseline||{};pending=previous?.pending||{};if(!previous){let old={tasks:[],notes:{}};try{old=JSON.parse(localStorage.getItem('entre-dias-v1')||'{"tasks":[],"notes":{}}')}catch{};if((old.tasks?.length||Object.keys(old.notes||{}).length)&&confirm('Importar dados locais anteriores para esta conta?')){data=old;capture();}}apply(baseline);restoreWidgetURL();unlock();if(animateEntry)closeSplash();else gate.hidden=true;setTimeout(()=>prepareMedia(),1200);refreshPushStatus();if(!offline)await sync();else status('Sem conexão. Alterações serão sincronizadas ao reconectar.');}
try{client=createClient(cfg.url,cfg.publishableKey);let {data:{session}}=await client.auth.getSession();if(!navigator.onLine&&localStorage.getItem(offlineKey)){await enter({id:localStorage.getItem(offlineKey)},true);}else if(session){const {data:verified,error}=await client.auth.getUser();if(!error&&verified.user?.app_metadata?.entre_dias_private===true){await enter(verified.user);if(!action&&!sessionStorage.getItem('entre-dias-welcome'))showSplash();}else {await client.auth.signOut({scope:'local'});localStorage.removeItem(offlineKey);msg.textContent='Entre novamente para acessar sua agenda.';}}}catch(e){msg.textContent='Não foi possível conectar: '+e.message;}
f.onsubmit=async e=>{e.preventDefault();if(!client){msg.textContent='Conexão indisponível; recarregue.';return;}let b=f.querySelector('button[type=submit]');b.disabled=true;msg.textContent='Abrindo sua agenda…';try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:f.elements.username.value,password:f.elements.password.value})});let j;try{j=await r.json();}catch{throw Error('O login precisa do Vercel ou do vercel dev.');}if(!r.ok)throw Error(j.error||'Não foi possível entrar.');const {data:session,error}=await client.auth.setSession({access_token:j.access_token,refresh_token:j.refresh_token});if(error)throw error;if(session.user?.app_metadata?.entre_dias_private!==true)throw Error('Conta não autorizada.');f.reset();msg.textContent='';await enter(session.user,false,true);}catch(e){msg.textContent=e.message;}finally{b.disabled=false;}};
$('cloudSync').onclick=sync;$('cloudLogout').onclick=async()=>{if(!user)return;if(Object.keys(pending).length){await sync();if(Object.keys(pending).length){alert('Ainda existem alterações pendentes. Exporte um backup antes de sair.');return;}}if(!confirm('Sair da conta? O cache privado será removido deste aparelho.'))return;sessionEpoch++;let k=storageKey;saveWidgetURL('');user=null;await clearPush();await client.auth.signOut({scope:'local'});localStorage.removeItem(k);localStorage.removeItem(offlineKey);$('clearInbox').click();setWidgetURL('');$('widgetStatus').textContent='';data={tasks:[],notes:{}};baseline={};pending={};render();lock();};
window.addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();refreshPushStatus();}});setInterval(()=>{if(!document.hidden)sync();},30000);
function renderReminderSettings(days) {
  offsets = normalizeReminderDays(days);
  for (const input of $('reminderSettings').querySelectorAll('[name=reminderDay]')) {
    input.checked = offsets.includes(Number(input.value));
  }
  const custom = offsets.find(day => !DEFAULT_REMINDER_DAYS.includes(day));
  $('customReminderToggle').checked = custom !== undefined;
  $('customReminderDay').value = custom ?? '';
  updateCustomReminderField();
  refreshReminders();
}

function loadReminderSettings(account, offline) {
  const key = 'entre-dias-reminder-days:' + account.id;
  let days = account.user_metadata?.[REMINDER_METADATA_KEY];
  try {
    if (offline) days = JSON.parse(localStorage.getItem(key));
    else localStorage.setItem(key, JSON.stringify(normalizeReminderDays(days)));
  } catch {}
  renderReminderSettings(days);
  $('reminderSettingsStatus').textContent = '';
}

function updateCustomReminderField() {
  const enabled = $('customReminderToggle').checked;
  $('customReminderField').hidden = !enabled;
  $('customReminderDay').disabled = !enabled;
  $('customReminderDay').required = enabled;
}

$('customReminderToggle').onchange = updateCustomReminderField;
$('reminderSettings').onsubmit = async event => {
  event.preventDefault();
  if (!user) return;
  const days = new FormData(event.currentTarget).getAll('reminderDay').map(Number);
  const status = $('reminderSettingsStatus');
  if ($('customReminderToggle').checked) {
    const day = $('customReminderDay').valueAsNumber;
    if (!Number.isSafeInteger(day) || day < 1) {
      status.textContent = 'Informe um número inteiro de dias maior que zero.';
      return;
    }
    days.push(day);
  }
  const button = $('saveReminderSettings');
  const epoch = sessionEpoch;
  button.disabled = true;
  status.textContent = 'Salvando…';
  try {
    const { data, error } = await client.auth.updateUser({
      data: { [REMINDER_METADATA_KEY]: normalizeReminderDays(days) }
    });
    if (epoch !== sessionEpoch) return;
    if (error || !data.user) throw error || Error();
    loadReminderSettings(data.user, false);
    status.textContent = offsets.length ? 'Dias dos lembretes salvos na sua conta.' : 'Dias salvos. Nenhum lembrete por antecedência está selecionado.';
  } catch {
    if (epoch === sessionEpoch) status.textContent = 'Não foi possível salvar. Confira a internet e tente novamente.';
  } finally {
    button.disabled = false;
  }
};
function pushStatus(message) { $('pushStatus').textContent = message; }
function supportsPush() {
  return 'PushManager' in window && 'Notification' in window && !!navigator.serviceWorker;
}
async function pushRegistration() {
  return navigator.serviceWorker.getRegistration();
}
async function refreshPushStatus() {
  if (!user) return;
  $('testPush').disabled = true;
  if (!supportsPush()) {
    pushStatus('No iPhone, instale pelo Safari e abra pelo ícone da Tela de Início.');
    return;
  }
  if (Notification.permission !== 'granted') {
    pushStatus(Notification.permission === 'denied'
      ? 'Permissão bloqueada. Verifique os ajustes de notificações.'
      : 'Ative os avisos para recebê-los com o app fechado.');
    return;
  }
  try {
    const registration = await pushRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription && navigator.onLine) {
      const { error } = await client.from('push_subscriptions').upsert({
        user_id: user.id, endpoint: subscription.endpoint, subscription: subscription.toJSON()
      });
      if (error) throw error;
      $('testPush').disabled = false;
      pushStatus('Notificações cadastradas neste aparelho.');
    } else pushStatus('Abra o app com internet e toque em Ativar notificações.');
  } catch {
    pushStatus('Não foi possível verificar o cadastro das notificações.');
  }
}
async function clearPush() {
  try {
    const registration = await pushRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    await subscription?.unsubscribe();
  } catch {}
}
$('cloudPush').onclick = async () => {
  const button = $('cloudPush');
  button.disabled = true;
  try {
    if (!user || !cfg.vapidPublicKey) throw Error('As notificações precisam de uma chave VAPID configurada.');
    if (!supportsPush()) throw Error('No iPhone, abra o Entre Dias pelo ícone da Tela de Início.');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw Error('Permita as notificações nos ajustes do aparelho.');
    const registration = await pushRegistration();
    if (!registration?.active) throw Error('A instalação ainda está em andamento. Tente novamente em instantes.');
    const base64 = cfg.vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/');
    const key = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), char => char.charCodeAt(0));
    let subscription = await registration.pushManager.getSubscription();
    const currentKey = subscription?.options?.applicationServerKey;
    if (currentKey && String(new Uint8Array(currentKey)) !== String(key)) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const { error } = await client.from('push_subscriptions').upsert({
      user_id: user.id, endpoint: subscription.endpoint, subscription: subscription.toJSON()
    });
    if (error) throw error;
    $('testPush').disabled = false;
    pushStatus('Notificações cadastradas. Use Enviar teste para conferir neste aparelho.');
  } catch (error) {
    pushStatus(error.message);
  } finally {
    button.disabled = false;
  }
};
$('testPush').onclick = async () => {
  $('testPush').disabled = true;
  try {
    const registration = await pushRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    const { data: { session } } = await client.auth.getSession();
    if (!subscription || !session) throw Error('Ative as notificações e entre na conta.');
    const response = await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
      body: JSON.stringify({ endpoint: subscription.endpoint })
    });
    if (!response.ok) {
      const message = await response.json().catch(() => ({}));
      throw Error(message.error || 'O teste falhou. Confira as notificações do aparelho.');
    }
    pushStatus('Teste aceito pelo serviço de push. Confira a notificação no aparelho.');
  } catch (error) {
    pushStatus(error.message);
  } finally {
    $('testPush').disabled = false;
  }
};

function saveWidgetURL(path) {
  try {
    const key = 'entre-dias-calendar:' + user.id;
    if (path) localStorage.setItem(key, path);
    else localStorage.removeItem(key);
  } catch {}
}

function setWidgetURL(path) {
  const valid = typeof path === 'string' && /^\/agenda\/[A-Za-z0-9_-]{43}\.ics$/.test(path);
  $('widgetURL').value = valid ? new URL(path, location.origin).href : '';
  const subscribe = $('subscribeFeed');
  if (valid) subscribe.href = $('widgetURL').value.replace(/^https?:/, 'webcal:');
  else subscribe.removeAttribute('href');
  $('widgetLink').hidden = !valid;
  $('widgetFeed').textContent = valid ? 'Gerar novo link' : 'Gerar link de assinatura';
  return valid;
}

function restoreWidgetURL() {
  let path;
  try { path = localStorage.getItem('entre-dias-calendar:' + user.id); } catch {}
  setWidgetURL(path);
}

async function manageWidget(method) {
  const state = $('widgetStatus');
  const creating = method === 'POST';
  const userId = user?.id;
  const epoch = sessionEpoch;
  $('widgetFeed').disabled = $('revokeFeed').disabled = $('copyWidgetURL').disabled = true;
  state.textContent = creating ? 'Gerando link…' : 'Revogando link…';
  try {
    const { data: { session } } = await client.auth.getSession();
    if (!session || session.user.id !== userId) throw Error('Entre na conta para configurar o widget.');
    const response = await fetch('/api/calendar', {
      method,
      headers: { Authorization: 'Bearer ' + session.access_token }
    });
    if (sessionEpoch !== epoch) return;
    if (response.status === 401) throw Error('Sessão expirada. Entre de novo para configurar o widget.');
    if (!response.ok) throw Error('O servidor não conseguiu ' + (creating ? 'gerar' : 'revogar') + ' o link de assinatura. Tente novamente.');
    if (!creating) {
      saveWidgetURL('');
      setWidgetURL('');
      state.textContent = 'Link revogado. Remova a assinatura antiga no Calendar do iPhone.';
      return;
    }
    const { path } = await response.json();
    if (sessionEpoch !== epoch) return;
    if (!setWidgetURL(path)) throw Error('O servidor retornou um link de assinatura inválido.');
    saveWidgetURL(path);
    state.textContent = 'Link pronto. Toque em Assinar no iPhone ou copie o endereço.';
  } catch (error) {
    if (sessionEpoch === epoch) state.textContent = error.message;
  } finally {
    $('widgetFeed').disabled = $('revokeFeed').disabled = $('copyWidgetURL').disabled = false;
  }
}
$('widgetFeed').onclick = () => {
  if (!$('widgetURL').value || confirm('Gerar outro link desativa o anterior. Continuar?')) manageWidget('POST');
};
$('revokeFeed').onclick = () => {
  if (confirm('Revogar o link do Calendário?')) manageWidget('DELETE');
};
$('copyWidgetURL').onclick = async () => {
  const input = $('widgetURL');
  if (!input.value) return;
  try {
    await navigator.clipboard.writeText(input.value);
    $('widgetStatus').textContent = 'Link copiado. Cole em Subscription URL no Calendar.';
  } catch {
    input.focus();
    input.select();
    $('widgetStatus').textContent = 'Link selecionado. Toque e segure para escolher Copy.';
  }
};
})();
