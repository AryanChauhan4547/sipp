if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sipp/sw.js', { scope: '/sipp/' })
    .catch(() => console.warn('Sipp offline installation unavailable'));
}
