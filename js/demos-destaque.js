/* Demonstrações interativas — seção de destaque do portfólio.
   Injeta a seção na home e um link no menu, sem alterar o restante do site. */
(function () {
  'use strict';
  var DEMOS = [
    {
      href: '/demos/dashboard-vendas.html',
      kicker: 'DADOS · BI',
      title: 'Dashboard de vendas a partir de planilha',
      desc: 'Envie um CSV e veja faturamento, lucro, margem e ranking de produtos calculados na hora, direto no navegador.',
      tags: 'JavaScript · CSV · Gráficos'
    },
    {
      href: '/demos/atendimento-whatsapp-ia.html',
      kicker: 'IA · WHATSAPP',
      title: 'Painel de atendimento no WhatsApp com IA',
      desc: 'A IA responde na hora, qualifica o contato, agenda e só chama um humano quando precisa. Simule uma conversa.',
      tags: 'WhatsApp · n8n · LLM'
    },
    {
      href: '/demos/gestao-assistencia.html',
      kicker: 'SISTEMA DE GESTÃO',
      title: 'Gestão para loja de usados e assistência técnica',
      desc: 'Estoque, oficina, custo e lucratividade automáticos, com divisão de lucros configurável.',
      tags: 'React · Node.js · MySQL'
    }
  ];

  function buildSection() {
    var sec = document.createElement('section');
    sec.id = 'demos-destaque';
    sec.setAttribute('aria-label', 'Demonstrações interativas');
    sec.style.cssText = 'max-width:1180px;margin:64px auto;padding:0 20px;font-family:inherit;';
    var cards = DEMOS.map(function (d) {
      return '<a href="' + d.href + '" style="display:block;text-decoration:none;color:inherit;' +
        'background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.14);border-radius:16px;' +
        'padding:22px;transition:border-color .2s,transform .2s" ' +
        'onmouseover="this.style.borderColor=\'#38bdf8\';this.style.transform=\'translateY(-3px)\'" ' +
        'onmouseout="this.style.borderColor=\'rgba(255,255,255,.14)\';this.style.transform=\'none\'">' +
        '<span style="font-size:11px;font-weight:700;letter-spacing:.08em;color:#38bdf8">' + d.kicker + '</span>' +
        '<span style="float:right;font-size:11px;font-weight:700;background:#0c3f2a;color:#34d399;' +
        'padding:2px 10px;border-radius:999px">▶ TESTE AGORA</span>' +
        '<h3 style="margin:12px 0 8px;font-size:19px;line-height:1.35">' + d.title + '</h3>' +
        '<p style="margin:0 0 14px;opacity:.75;font-size:14.5px;line-height:1.55">' + d.desc + '</p>' +
        '<span style="font-size:12.5px;opacity:.6">' + d.tags + '</span></a>';
    }).join('');
    sec.innerHTML =
      '<p style="font-size:12px;font-weight:700;letter-spacing:.1em;color:#38bdf8;margin:0 0 8px">' +
      'PORTFÓLIO VIVO · PROJETOS FUNCIONAIS</p>' +
      '<h2 style="font-size:clamp(26px,4vw,38px);margin:0 0 10px">Demonstrações interativas</h2>' +
      '<p style="opacity:.75;max-width:760px;margin:0 0 26px;line-height:1.6">' +
      'Além dos cases em produção, você pode testar agora três soluções construídas a partir de ' +
      'demandas reais de clientes — funcionando no seu navegador, sem cadastro.</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px">' +
      cards + '</div>';
    return sec;
  }

  function insertSection() {
    if (document.getElementById('demos-destaque')) return true;
    var sec = buildSection();
    /* Âncora preferida: logo após o bloco do catálogo/ecossistema de projetos. */
    var probes = [/Cat[áa]logo completo de projetos/i, /Ecossistema de Projetos/i, /Cases Reais/i];
    var all = document.querySelectorAll('h2,h3,h4,p,span,div');
    for (var p = 0; p < probes.length; p++) {
      for (var i = 0; i < all.length; i++) {
        if (all[i].children.length === 0 && probes[p].test(all[i].textContent)) {
          var host = all[i].closest('section') || all[i].parentElement;
          if (host && host.parentNode && host !== document.body) {
            host.parentNode.insertBefore(sec, host.nextSibling);
            return true;
          }
        }
      }
    }
    var footer = document.querySelector('footer');
    if (footer && footer.parentNode) { footer.parentNode.insertBefore(sec, footer); return true; }
    if (document.body) { document.body.appendChild(sec); return true; }
    return false;
  }

  function insertNavLink() {
    if (document.getElementById('demos-nav-link')) return;
    var links = document.querySelectorAll('a, button');
    for (var i = 0; i < links.length; i++) {
      var t = links[i].textContent.trim();
      if (/^portf[óo]lio$/i.test(t) && links[i].parentNode) {
        var a = document.createElement('a');
        a.id = 'demos-nav-link';
        a.href = '/demos/';
        a.textContent = 'Demos';
        a.className = links[i].className;
        links[i].parentNode.insertBefore(a, links[i].nextSibling);
        return;
      }
    }
  }

  function run() { insertSection(); insertNavLink(); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else { run(); }
  /* Se o site re-renderizar e remover a seção, reinsere (no máximo algumas vezes). */
  var tries = 0;
  var obs = new MutationObserver(function () {
    if (!document.getElementById('demos-destaque') && tries < 5) { tries++; run(); }
  });
  if (document.body) obs.observe(document.body, { childList: true });
  setTimeout(function () { obs.disconnect(); }, 15000);
})();
