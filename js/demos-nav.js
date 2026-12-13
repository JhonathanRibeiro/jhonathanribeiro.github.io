/* Link "Demos" no menu do site — aponta para a página própria /demos/.
   Não injeta seção na home: as demos vivem fora da lista de projetos. */
(function () {
  'use strict';
  function depth(el) { var d = 0; while (el.parentElement) { d++; el = el.parentElement; } return d; }
  function insertNavLink() {
    if (document.getElementById('demos-nav-link')) return true;
    var els = document.querySelectorAll('a, button, li, span, div');
    var best = null, bestDepth = -1;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var t = el.textContent.trim().replace(/\s+/g, ' ');
      if (t.length > 30 || !/portf[óo]lio/i.test(t) || /demos/i.test(t)) continue;
      var d = depth(el);
      if (d > bestDepth) { best = el; bestDepth = d; }
    }
    if (!best) return false;
    var host = best.closest('a, button, li') || best;
    if (!host.parentNode || host === document.body) return false;
    var a = document.createElement('a');
    a.id = 'demos-nav-link';
    a.href = '/demos/';
    a.textContent = 'Demos';
    a.className = host.className;
    a.style.cssText = 'cursor:pointer';
    host.parentNode.insertBefore(a, host.nextSibling);
    return true;
  }
  function run() {
    insertNavLink();
    var obs = new MutationObserver(function () { insertNavLink(); });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { obs.disconnect(); }, 60000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else { run(); }
})();
