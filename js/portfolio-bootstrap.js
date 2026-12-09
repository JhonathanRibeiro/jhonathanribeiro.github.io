window.addEventListener('hashchange',show);
if(!location.hash)history.replaceState(null,'','#/inicio');
show();
refreshPublicContent().catch(function(){/* static fallback if backend is not configured */});
