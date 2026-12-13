/* Link "Demos" no menu do site — aponta para a página própria /demos/.
   Não injeta seção na home: as demos vivem fora da lista de projetos. */
(function () {
  'use strict';
  function insertNavLink() {
    if (document.getElementById('demos-nav-link')) return true;
    var els = document.querySelectorAll('a, button, li, span, div');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.children.length !== 0) continue;
      var t = el.textContent.trim();
      if (t.length > 30 || !/portf[óo]lio/i.test(t)) continue;
      if (/demos/i.test(t)) continue;
      var host = el.closest('a, button, li') || el;
      if (!host.parentNode || host === document.body) continue;
      var a = document.createElement('a');
      a.id = 'demos-nav-link';
      a.href = '/demos/';
      a.textContent = 'Demos';
      a.className = host.className;
      a.style.cssText = 'cursor:pointer';
      host.parentNode.insertBefore(a, host.nextSibling);
      return true;
    }
    return false;
  }
  function run() {
    insertNavLink();
    /* Menu pode ser montado depois ou remontado ao abrir a gaveta: observa e reinsere. */
    var obs = new MutationObserver(function () { insertNavLink(); });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { obs.disconnect(); }, 60000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else { run(); }
})();
