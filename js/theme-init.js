/* Tema tercihini boyamadan önce uygular (yanıp sönmeyi önler). */
(function () {
  try {
    var t = localStorage.getItem('theme');
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  } catch (e) { /* depolama kapalı: sistem tercihine düş */ }
})();
