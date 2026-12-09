window.addEventListener('hashchange',show);
if(!location.hash)history.replaceState(null,'','#/inicio');
show();
refreshPublicContent().catch(async function(){try{var m=await getGitManifest();if(m.active){useGitPublicManifest(m);if(parse().view==="artigo")renderArticleRoute(parse().id);}}catch(e){console.warn("Catálogo indisponível");}});
