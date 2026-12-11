(() => {
  const button=document.querySelector('#fa-install-button');
  const help=document.querySelector('#fa-install-help');
  if(!button||!help) return;
  const standalone=matchMedia('(display-mode: standalone)');
  const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let pending=null, installed=false;
  const refresh=()=>{
    button.hidden=installed||standalone.matches||navigator.standalone===true||(!pending&&!ios);
  };
  window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); pending=e; refresh(); });
  window.addEventListener('appinstalled', ()=>{ installed=true; pending=null; refresh(); });
  standalone.addEventListener?.('change',refresh);
  button.addEventListener('click', async()=>{
    if(pending) {
      const prompt=pending; pending=null; refresh();
      try { await prompt.prompt(); if((await prompt.userChoice).outcome==='accepted') installed=true; } catch (_) {}
      refresh();
    } else if(ios && !standalone.matches && navigator.standalone!==true) {
      if(typeof help.showModal==='function') help.showModal(); else help.setAttribute('open','');
    }
  });
  const offline=document.querySelector('#fa-connection-lost');
  function hideOfflineDashboard() {
    if(navigator.onLine!==false||!offline) return;
    if(help.open) help.close?.();
    if(typeof offline.showModal==='function'&&!offline.open) offline.showModal();
    // A previously open dashboard may contain figures. Do not leave it visible offline.
    for(const el of document.body.children) if(el!==offline&&el.tagName!=='SCRIPT') el.style.visibility='hidden';
    offline.style.visibility='visible';
  }
  offline?.addEventListener('cancel',e=>e.preventDefault());
  document.querySelector('#fa-connection-reload')?.addEventListener('click',()=>location.reload());
  window.addEventListener('offline',hideOfflineDashboard);
  window.addEventListener('pageshow',hideOfflineDashboard);
  hideOfflineDashboard();
  refresh();
})();
