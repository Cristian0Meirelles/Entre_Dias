const MEDIA_CACHE = 'entre-dias-media-v1';
let preparation;

async function prepareMedia(requestPersistence = false) {
  if (requestPersistence) navigator.storage?.persist?.().catch(() => {});
  if (preparation) return preparation;
  const status = $('mediaStatus');
  const button = $('prepareMedia');
  button.disabled = true;
  button.textContent = 'Verificando arquivos…';
  status.textContent = 'Verificando voz e imagens neste aparelho…';
  preparation = (async () => {
    try {
      const response = await fetch('./media-assets.json');
      if (!response.ok) throw Error('Lista de arquivos indisponível.');
      const assets = await response.json();
      const cache = await caches.open(MEDIA_CACHE);
      for (const [index, asset] of assets.entries()) {
        if (await cache.match(asset)) continue;
        status.textContent = `Preparando voz e leitor de imagens · ${index + 1}/${assets.length}`;
        await cache.add(asset);
      }
      status.textContent = 'Voz e leitor de imagens salvos neste aparelho.';
      button.textContent = 'Verificar arquivos salvos';
      return true;
    } catch {
      status.textContent = 'Preparação incompleta. Abra o app com internet e tente novamente.';
      button.textContent = 'Tentar preparar novamente';
      return false;
    } finally {
      preparation = null;
      button.disabled = false;
    }
  })();
  return preparation;
}

$('prepareMedia').onclick = async () => {
  if (await prepareMedia(true)) toast('Voz e imagens prontas para uso offline.');
};
window.addEventListener('online', () => {
  if (!document.body.classList.contains('auth-pending')) prepareMedia();
});
navigator.serviceWorker?.addEventListener('message', ({ data: message }) => {
  if (message?.type === 'show-agenda') {
    showPage('agenda');
    choose(iso(new Date()));
  }
});
