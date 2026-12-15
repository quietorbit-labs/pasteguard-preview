(() => {
  if (location.origin !== 'https://pasteguard.pages.dev' ||
      !['/install-guide', '/install-guide.html'].includes(location.pathname)) return;
  document.documentElement.setAttribute('data-pasteguard-preview', chrome.runtime.getManifest().version);
})();
