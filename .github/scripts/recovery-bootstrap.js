// Capture the Auth fragment before Flutter computes its initial route.
(() => {
  const url = new URL(location.href);
  if (!url.hash || url.pathname !== '/cm-pro-pwa/') return;
  const fragment = new URLSearchParams(url.hash.slice(1).replace(/^\/?\??/, ''));
  const one = (key) => fragment.getAll(key).length === 1 && !!fragment.get(key);
  const authType = fragment.get('type');
  const authenticatedCallback = ['recovery', 'invite'].includes(authType)
    && one('type') && one('access_token') && one('refresh_token');
  const authError = one('error') && one('error_code');
  if (!authenticatedCallback && !authError) return;
  let callback = url.href;
  try {
    history.replaceState(history.state, '', url.pathname + url.search);
  } catch {
    return;
  }
  window.cmProTakeStartupAuthUrl = () => {
    const value = callback;
    callback = null;
    delete window.cmProTakeStartupAuthUrl;
    return value;
  };
})();
