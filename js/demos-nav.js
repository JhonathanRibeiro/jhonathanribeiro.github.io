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
      if (!/^portf[óo]lio$/i.test(el.textContent.trim())) continue;
      var host = el.closest('a, button, li') || el;
      if (!host.parentNode) continue;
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
    if (insertNavLink()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (insertNavLink() || tries > 20) clearInterval(timer);
    }, 500);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else { run(); }
})();
