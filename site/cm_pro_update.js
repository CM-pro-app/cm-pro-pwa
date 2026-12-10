// Foreground PWA update checks. Never reload an editing session automatically.
(() => {
  if (!('serviceWorker' in navigator)) return;
  let registration = null;
  let registering = null;
  let controlled = Boolean(navigator.serviceWorker.controller);
  let ready = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled && navigator.serviceWorker.controller) ready = true;
    controlled = Boolean(navigator.serviceWorker.controller);
  });
  window.cmProApplyUpdate = () => {
    if (!ready) return false;
    window.location.reload();
    return true;
  };
  async function performCheck() {
    try {
      if (!registration) {
        registering ??= navigator.serviceWorker.register('cm_pro_sw.js', {scope:'./', updateViaCache:'none'});
        registration = await registering;
      }
      await registration.update();
      return true;
    } catch (_) {
      if (!registration) registering = null;
      return false;
    }
  }
  let inFlight = null;
  function check() {
    if (!navigator.onLine) return Promise.resolve(false);
    if (!inFlight) inFlight = performCheck().finally(() => { inFlight = null; });
    return inFlight;
  }

  window.cmProCheckUpdate = async () => {
    if (!navigator.onLine) return 'offline';
    if (ready) return 'ready';
    const ok = await check();
    if (ready) return 'ready';
    if (!ok) return 'unavailable';
    if (registration.installing || registration.waiting) return 'pending';
    return registration.active ? 'current' : 'pending';
  };
  if (document.readyState === 'complete') check();
  else window.addEventListener('load', check);
  window.addEventListener('pageshow', event => { if (event.persisted) check(); });
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
})();
