// Read-only turn presentation. Wait for attacks and modal introductions to finish.
function createDraftCombatTurnPresentation({dialog,getDefinition,getState,getBoard,isBusy,isBlocked}){
  const banner=document.createElement('div');banner.id='playCombatTurnBanner';banner.hidden=true;banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');banner.innerHTML='<img class="draft-turn-portrait" alt=""><div class="draft-turn-copy"><div class="draft-turn-label"></div><div class="draft-turn-name"></div></div>';dialog.append(banner)
  const portrait=banner.querySelector('img'),label=banner.querySelector('.draft-turn-label'),name=banner.querySelector('.draft-turn-name');let fadeTimer=null,hideTimer=null,lastKey=null,lastRound=0,lastEncounter=null
  portrait.addEventListener('error',()=>{if(portrait.getAttribute('src')!=='images/draft-hero.svg')portrait.src='images/draft-hero.svg';else portrait.hidden=true})
  function tokens(){return getBoard().querySelectorAll('[data-token-id],[data-enemy-id]')}
  function mark(actorId){for(const token of tokens()){const active=!!actorId&&(token.dataset.actorId || token.dataset.enemyId)===actorId;token.classList.toggle('draft-active-turn',active);if(active)token.setAttribute('aria-current','true');else token.removeAttribute('aria-current')}}
  function hide(){clearTimeout(fadeTimer);clearTimeout(hideTimer);fadeTimer=hideTimer=null;banner.hidden=true;banner.classList.remove('leaving');dialog.classList.remove('draft-turn-announcing')}
  function reset(){hide();mark(null);lastKey=null;lastRound=0;lastEncounter=null;portrait.removeAttribute('src');name.textContent=label.textContent='';for(const key of ['actorId','round','turn','newRound'])delete banner.dataset[key]}
  function sync(){
    if(!dialog.open){reset();return}const state=getState(),combat=state.combat,play=combat?.play;if(!combat?.active||!play||play.outcome||combat.returned){reset();return}
    if(isBusy()||isBlocked()){hide();mark(null);return}
    const definition=getDefinition(),actor=campaignTrialCurrent(definition,state);if(!actor||actor.actor.hp<=0){hide();mark(null);return}mark(actor.id)
    const encounter=combat.enemies[0]?.id,key=encounter+':'+state.round+':'+play.turn+':'+actor.id;if(key===lastKey)return
    const newRound=encounter!==lastEncounter||state.round!==lastRound;lastKey=key;lastEncounter=encounter;lastRound=state.round;hide()
    const base=actor.side==='heroes'?definition.characters.find(item=>item.id===actor.refId):definition.bestiary?.find(item=>item.id===actor.refId),image=base?.appearance?.portrait || base?.portrait || 'images/draft-hero.svg';portrait.hidden=false;if(portrait.getAttribute('src')!==image)portrait.src=image
    label.textContent=(newRound?'Nouveau round · ':'Round ')+state.round;name.textContent='Au tour de '+actor.name;banner.title=label.textContent+' — '+name.textContent;banner.dataset.actorId=actor.id;banner.dataset.round=String(state.round);banner.dataset.turn=String(play.turn);banner.dataset.newRound=String(newRound);banner.style.setProperty('--turn-color',actor.side==='enemies'?'#ff8080':'#f3ddb0');banner.classList.toggle('round-start',newRound);banner.hidden=false;dialog.classList.add('draft-turn-announcing')
    fadeTimer=setTimeout(()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){hide();return}banner.classList.add('leaving');hideTimer=setTimeout(hide,600)},2200)
  }
  dialog.addEventListener('close',reset);window.addEventListener('pagehide',reset)
  return {sync,reset}
}
