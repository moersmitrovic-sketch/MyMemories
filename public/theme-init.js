// Runs before the app. Two jobs, both without any personal data:
// 1. Refuse to run inside a frame of another site (clickjacking protection – GitHub Pages
//    cannot send an X-Frame-Options / frame-ancestors header, and <meta> CSP cannot set it).
// 2. Apply the stored theme (non-sensitive) before the first paint.
(function () {
  if (window.top !== window.self) {
    document.documentElement.style.display = 'none';
    try {
      window.top.location = window.self.location;
    } catch (e) {
      /* cross-origin parent: stay hidden */
    }
    throw new Error('MyMemories must not be embedded');
  }
  try {
    var pref = localStorage.getItem('mm.theme') || 'system';
    var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {
    /* storage unavailable – fall back to light */
  }
})();
