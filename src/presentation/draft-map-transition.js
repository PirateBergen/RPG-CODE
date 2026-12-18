// The original map fade, cadre.png banner and portals, isolated from live sessions.
function createDraftMapTransition(dialog){
  const root=document.createElement('div');root.id='playMapTransition';root.hidden=true;root.setAttribute('aria-live','polite');root.innerHTML='<div class="draft-map-fade"></div><div class="draft-location-banner" hidden><div class="draft-location-particles"></div><div class="draft-location-paper"><span class="draft-location-text"></span></div></div>';dialog.append(root)
  const fade=root.querySelector('.draft-map-fade'),banner=root.querySelector('.draft-location-banner'),paper=root.querySelector('.draft-location-paper'),text=root.querySelector('.draft-location-text'),particles=root.querySelector('.draft-location-particles')
  let timers=new Set(),pending=null,sound=null,portals=[],generation=0
  function later(fn,delay){const token=generation,id=setTimeout(()=>{timers.delete(id);if(token===generation)fn()},delay);timers.add(id)}
  function stop(){generation++;for(const timer of timers)clearTimeout(timer);timers.clear();pending=null;if(sound){sound.pause();sound.removeAttribute('src');sound.load();sound=null}for(const portal of portals)portal.remove();portals=[];particles.replaceChildren();text.textContent='';root.hidden=true;root.removeAttribute('data-phase');banner.hidden=true;banner.classList.remove('visible');paper.classList.remove('open');fade.classList.remove('covered')}
  function apply(){const run=pending;pending=null;run?.()}
  function finish(){apply();stop()}
  function run({name,commit}){
    stop();pending=commit;root.hidden=false;root.dataset.phase='covering';const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Start on the user's gesture. This is an effect channel; map music stays independent.
    sound=new Audio('audio/parchemin.mp3');let volume=.8;try{const saved=parseFloat(localStorage.getItem('rpg_effects_volume'));if(Number.isFinite(saved))volume=Math.max(0,Math.min(1,saved))}catch{}sound.volume=.8*.35*volume;sound.play().catch(()=>{})
    void fade.offsetWidth;fade.classList.add('covered')
    later(()=>{apply();root.dataset.phase='revealing';if(!reduced)for(const token of dialog.querySelectorAll('#playPreviewTokens .prep-token')){const portal=document.createElement('div');portal.className='draft-map-portal';token.append(portal);portals.push(portal)}},reduced?50:800)
    later(()=>fade.classList.remove('covered'),reduced?100:1200)
    later(()=>{
      root.dataset.phase='banner';banner.hidden=false;void banner.offsetWidth;banner.classList.add('visible')
      if(!reduced)for(let i=0;i<20;i++){const particle=document.createElement('i');particle.className='draft-location-particle';particle.style.left=Math.random()*100+'%';particle.style.animationDuration=(2+Math.random()*2)+'s';particles.append(particle)}
      later(()=>paper.classList.add('open'),reduced?0:200)
      const chars=Array.from(String(name || ''));later(()=>{if(reduced){text.textContent=chars.join('');return}let index=0;function type(){if(index<chars.length){text.textContent+=chars[index++];later(type,70)}}type()},reduced?0:800)
      later(()=>{banner.classList.remove('visible');paper.classList.remove('open');root.dataset.phase='leaving';later(stop,reduced?150:1000)},Math.max(5000,800+chars.length*70+1200))
    },reduced?150:2320)
    later(()=>{for(const portal of portals)portal.remove();portals=[]},reduced?100:2300)
  }
  dialog.addEventListener('cancel',event=>{if(event.target===dialog&&!event.defaultPrevented&&!root.hidden){event.preventDefault();finish()}})
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!root.hidden&&event.target.closest('dialog')===dialog){event.preventDefault();event.stopPropagation();finish()}})
  dialog.addEventListener('close',stop);window.addEventListener('pagehide',stop)
  return {run,finish,cancel:stop,isActive:()=>!root.hidden}
}
