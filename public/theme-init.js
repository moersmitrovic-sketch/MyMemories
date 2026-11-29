// Applies the stored theme before React renders to avoid a flash of the wrong theme.
// Only the non-sensitive theme preference is read from localStorage.
(function () {
  try {
    var pref = localStorage.getItem('mm.theme') || 'system';
    var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {
    /* storage unavailable – fall back to light */
  }
})();
