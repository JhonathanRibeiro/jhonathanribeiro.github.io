window.addEventListener('hashchange',show);
if(!location.hash)history.replaceState(null,'','#/inicio');
show();
