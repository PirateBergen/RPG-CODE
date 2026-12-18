// Draft-only histories: the original artwork, fed by the local trial session.
function createDraftCombatHistory({dialog,getDefinition,getState}){
  const root=document.createElement('aside');root.id='playCombatHistories';root.hidden=true;root.setAttribute('aria-label','Historiques du combat');root.innerHTML='<button type="button" id="playCombatHistoryClose">Fermer les historiques · Échap</button><details id="playCombatStates" open><summary>États du combat</summary><div class="trial-history-content"></div></details><details id="playAttackHistory" open><summary>Historique des attaques</summary><ol id="playCombatLog" class="trial-history-content"></ol></details><details id="playDiceHistory" open><summary>Historique des dés</summary><ol id="playCombatDiceLog" class="trial-history-content"></ol></details>';dialog.querySelector('.play-preview-content').append(root)
  const toggle=document.createElement('button');toggle.type='button';toggle.id='playCombatHistoryToggle';toggle.textContent='Historiques';toggle.setAttribute('aria-controls',root.id);toggle.setAttribute('aria-expanded','false');toggle.hidden=true;dialog.querySelector('#playPreviewDrawerClose').before(toggle)
  let visible=false,shown=false,signature=null,encounter=null
  const mobile=()=>window.matchMedia('(max-width:1000px)').matches
  function text(parent,tag,value,className){const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;parent.append(node);return node}
  function display(){root.hidden=!visible||!shown;toggle.hidden=!visible;toggle.setAttribute('aria-expanded',String(!root.hidden));dialog.classList.toggle('trial-history-open',!root.hidden)}
  function close(focus=false){shown=false;display();if(focus)toggle.focus({preventScroll:true})}
  toggle.addEventListener('click',()=>{shown=!shown;display();if(shown)root.querySelector('summary').focus({preventScroll:true})});root.querySelector('#playCombatHistoryClose').addEventListener('click',()=>close(true))
  dialog.addEventListener('cancel',event=>{if(event.target===dialog&&!event.defaultPrevented&&!root.hidden&&(mobile()||root.contains(document.activeElement))){event.preventDefault();close(true)}})
  dialog.addEventListener('close',()=>{visible=false;shown=false;signature=null;encounter=null;display();for(const node of root.querySelectorAll('.trial-history-content'))node.replaceChildren()})
  function render(active){
    const state=getState(),definition=getDefinition(),play=state.combat?.play,next=!!active&&!!play;if(next&&encounter!==state.combat.enemies[0]?.id){encounter=state.combat.enemies[0]?.id;shown=!mobile()}visible=next;display();if(!next)return
    const key=JSON.stringify([state.combat.enemies[0]?.id,state.round,play.turn,play.log,campaignTrialFighters(definition,state).map(f=>[f.id,f.actor.hp,f.actor.combatEffects,f.actor.statuses])]);if(key===signature)return;signature=key
    const opened=new Set([...root.querySelectorAll('[data-history-key][open]')].map(node=>node.dataset.historyKey)),scrolls=[...root.querySelectorAll(':scope>details,.trial-history-content')].map(node=>node.scrollTop)
    const states=root.querySelector('#playCombatStates>div');states.replaceChildren();const source=campaignTrialCurrent(definition,state);if(source)text(states,'p','Round '+state.round+' · '+source.name+' joue maintenant','trial-state-active')
    const labels={shield:'Bouclier',poison:'Poison',stun:'Étourdissement',damageBoost:'Dégâts augmentés',damageReduction:'Dégâts réduits'};let count=0
    for(const fighter of campaignTrialFighters(definition,state)){
      for(const effect of fighter.actor.combatEffects || []){count++;const row=text(states,'div','', 'trial-state-item');text(row,'strong',fighter.name+' — '+labels[effect.kind]);text(row,'p',(effect.kind==='stun'?'Action neutralisée':effect.value+(effect.kind==='shield'?' PV':effect.kind==='poison'?' % des PV max':' %'))+' · '+effect.remaining+' tour(s) restant(s)')}
      if(fighter.actor.statuses?.length){count+=fighter.actor.statuses.length;const row=text(states,'div','', 'trial-state-item');text(row,'strong',fighter.name);renderDraftActorStatuses(row,fighter.actor)}
    }if(!count)text(states,'p','Aucun effet actif.','trial-history-empty')
    const dice=root.querySelector('#playCombatDiceLog'),log=root.querySelector('#playCombatLog');dice.replaceChildren();log.replaceChildren();const groups=new Map()
    for(const entry of play.log){const id=entry.kind==='setup'?'setup':entry.round+':'+entry.turn;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(entry)}
    for(const [id,entries]of [...groups].reverse()){
      const attack=entries.find(entry=>entry.roll?.kind==='attack'),others=entries.filter(entry=>entry.roll?.kind!=='initiative');if(!others.length)continue
      const li=document.createElement('li');log.append(li)
      if(attack){const row=document.createElement('details');row.dataset.historyKey=id;row.open=opened.has(id);row.className='trial-attack-entry '+(attack.roll.failed?'trial-roll-fail':attack.roll.critical?'trial-roll-critical':attack.roll.type==='heal'?'trial-attack-heal':attack.roll.side==='enemies'?'trial-attack-enemy':'trial-attack-hero');li.append(row);text(row,'summary','R'+attack.round+' · '+attack.roll.name+' — '+attack.roll.ability+(attack.roll.failed?' · Échec critique':attack.roll.critical?' · Critique !':''));for(const entry of others)text(row,'p',entry.text)}else for(const entry of others)text(li,'p','R'+entry.round+' · '+entry.text)
    }
    for(const entry of [...play.log].reverse())if(entry.roll){const r=entry.roll,row=text(dice,'li','',r.failed?'trial-roll-fail':r.critical?'trial-roll-critical':'');text(row,'strong',r.name+' · '+(r.kind==='initiative'?'Initiative':r.ability));text(row,'p',r.kind==='initiative'?'D12 : '+r.natural+' + '+r.bonus+' = '+r.total:'D'+r.dice+' : '+r.natural+(r.bonus?' · bonus de puissance ('+(DRAFT_CHARACTER_STATS[r.stat] || r.stat)+') +'+r.bonus:'')+(r.failed?' · Échec critique':r.critical?' · Critique ×'+r.multiplier:''));text(row,'small','Round '+entry.round)}
    if(!dice.children.length)text(dice,'li','Aucun jet pour le moment.','trial-history-empty');if(!log.children.length)text(log,'li','Aucune attaque pour le moment.','trial-history-empty')
    ;[...root.querySelectorAll(':scope>details,.trial-history-content')].forEach((node,index)=>node.scrollTop=scrolls[index])
  }
  return {render,close}
}
