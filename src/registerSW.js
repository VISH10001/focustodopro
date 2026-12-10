if (import.meta.env.PROD && ['http:', 'https:'].includes(window.location.protocol) && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(() => console.log('Focus Pro Personal Edition offline support registered.'))
      .catch((error) => console.error('Service Worker registration failed:', error));
  });
}