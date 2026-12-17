function createDraftTrialCombatPanel({getDefinition,getState,setState,getBoard,onChange,status}){
  const stage=document.createElement('div'),effects=document.createElement('div'),motionLayer=document.createElement('div'),announcement=document.createElement('p');stage.id='playCombatStage';stage.className='ability-stage';effects.id='playCombatFx';motionLayer.className='draft-motion-layer';announcement.id='playCombatAnnouncement';stage.append(effects,motionLayer,announcement);getBoard().append(stage)
  const motion=createDraftImageMotionPlayer(motionLayer),sequence=createDraftSequencePlayer(stage,effects,()=>{});let timer=null,busy=false
  const effectLabels={shield:'Bouclier',poison:'Poison',stun:'Étourdissement',damageBoost:'Dégâts augmentés',damageReduction:'Dégâts réduits'}
  function text(parent,tag,value){const node=document.createElement(tag);node.textContent=value;parent.append(node);return node}
  function button(parent,label,action){const node=document.createElement('button');node.type='button';node.textContent=label;node.addEventListener('click',()=>{try{action()}catch(error){status(error.message,true)}});parent.append(node);return node}
  function cancel(){clearTimeout(timer);timer=null;motion.stop();sequence.cancel();announcement.textContent='';busy=false}
  function actorNode(id){return [...getBoard().querySelectorAll('[data-token-id],[data-enemy-id]')].find(node=>node.dataset.enemyId===id||node.dataset.tokenId==='hero-'+id||node.dataset.actorId===id)}
  function play(event){
    if(!event)return;cancel();busy=true;onChange({animating:true});const ability=event.ability
    announcement.textContent=campaignAbilityAnnouncement(ability,event.name)+(event.failed?' · Échec critique':event.critical?' · Critique !':'')
    const phase={enabled:true,effect:ability.visual.preset,duration:1100,color:ability.visual.color,size:100,direction:actorNode(event.sourceId)?.dataset.enemyId?'reverse':'forward',darken:false,shake:false,flash:false,images:[]},composed=ability.visual.sequence || {order:['launch'],launch:phase}
    sequence.play({...ability,visual:{...ability.visual,sequence:composed}})
    if(ability.visual.animation)motion.play(ability.visual.animation,{anchors:draftImageMotionAnchors(stage,actorNode(event.sourceId),actorNode(event.targetIds[0]))})
    const duration=Math.max(ability.visual.animation?.duration || 0,(composed.order || Object.keys(CAMPAIGN_SEQUENCE_PHASES)).reduce((sum,key)=>sum+(composed[key]?.enabled?composed[key].duration:0),0),1100)
    timer=setTimeout(()=>{cancel();onChange({finished:true})},window.matchMedia('(prefers-reduced-motion: reduce)').matches?150:duration+100);onChange()
  }
  function command(source,ability,targetId,skip=false){const before=getState(),result=performCampaignTrialTurn(getDefinition(),before,{actorId:source.id,turn:before.combat.play.turn,abilityId:ability?.id,targetId,skip});setState(result.state);play(result.event)}
  function render(parent){
    const definition=getDefinition(),state=getState(),combat=state.combat;renderDraftActionState(parent,definition,state)
    if(!combat){text(parent,'p','Préparez une rencontre dans Mobs ou déclenchez un bouton MJ de combat.');return}
    if(!combat.play){const label=document.createElement('label'),level=document.createElement('input');label.textContent='Niveau de test des héros';level.type='number';level.min=1;level.max=1000;level.value=1;level.id='playCombatHeroLevel';label.append(level);parent.append(label);text(parent,'p','Ce niveau fait évoluer leurs attaques ; les statistiques restent celles de leurs fiches.');button(parent,'Jouer ce combat',()=>setState(startCampaignTrialCombat(definition,getState(),{heroLevel:level.valueAsNumber})));return}
    const fighters=campaignTrialFighters(definition,state),source=campaignTrialCurrent(definition,state)
    text(parent,'h4',combat.play.outcome?({victory:'Victoire',defeat:'Défaite',draw:'Match nul'}[combat.play.outcome]):'Round '+state.round+' · Tour de '+source?.name).id='playCombatTurn'
    for(const fighter of fighters){const list=(fighter.actor.combatEffects || []).map(e=>effectLabels[e.kind]+' '+e.value+(e.kind==='poison'?' % PV max':e.kind==='damageBoost'||e.kind==='damageReduction'?' %':'')+' · '+e.remaining+' tour(s)').join(' ; ');if(list)text(parent,'p',fighter.name+' : '+list).className='trial-combat-effects'}
    if(source){
      text(parent,'p','Choisissez une attaque et sa cible. Vous pilotez aussi les ennemis. Un personnage à 0 PV ne joue plus.').className='hint'
      for(const original of source.abilities){const ability=resolveCampaignAbilityLevel(original,source.level),card=document.createElement('article');card.className='play-preview-card';card.dataset.combatAbility=ability.id;parent.append(card);text(card,'h4',ability.name);text(card,'p',ability.description || '');const usage=combat.play.usage[source.id]?.[ability.id];text(card,'p',({damage:'Dégâts',heal:'Soin',protection:'Protection',effect:'Effet'}[ability.type])+' · D'+ability.dice+' · puissance '+ability.powerMin+'–'+ability.powerMax+' · '+(ability.uses?Math.max(0,ability.uses-(usage?.used || 0))+' utilisation(s) restante(s)':'utilisations illimitées')).className='hint'
        const targets=campaignTrialTargets(definition,state,source,ability),select=document.createElement('select'),multiple=['allAllies','allEnemies'].includes(ability.target);select.setAttribute('aria-label','Cible de '+ability.name)
        if(multiple){const option=document.createElement('option');option.textContent='Toutes les cibles autorisées ('+targets.length+')';select.append(option)}else for(const target of targets){const option=document.createElement('option');option.value=target.id;option.textContent=target.name+' · '+target.actor.hp+' / '+target.actor.maxHP+' PV';select.append(option)}select.disabled=multiple||ability.target==='self';card.append(select)
        const reason=campaignTrialUnavailable(state,source,ability),launch=button(card,'Lancer '+ability.name,()=>command(source,ability,select.value));launch.disabled=busy||!!reason||!targets.length;if(reason)text(card,'p',reason).className='hint'
      }
      if(!source.abilities.length)text(parent,'p','Ce participant n’a pas encore d’attaque : préparez ses capacités dans l’éditeur, ou passez son tour.')
      const skip=button(parent,'Passer le tour de '+source.name,()=>command(source,null,null,true));skip.disabled=busy
      if(busy)text(parent,'p','Animation en cours…').setAttribute('role','status')
    }
    const journal=document.createElement('details');journal.open=true;const summary=document.createElement('summary');summary.textContent='Journal du combat';journal.append(summary);const list=document.createElement('ol');list.id='playCombatLog';for(const entry of [...combat.play.log].reverse())text(list,'li','R'+entry.round+' · '+entry.text);journal.append(list);parent.append(journal)
    const rules=document.createElement('details');text(rules,'summary','Comment les résultats sont calculés');text(rules,'p','Puissance entre le minimum et le maximum selon le dé, +1 par tranche de 5 dans la statistique choisie. Le 1 naturel échoue ; le maximum est critique (×1,5). La chance ajoute une face critique par tranche de 20, avec un plafond de 25 % des faces. La défense réduit les dégâts : défense / (100 + défense), au maximum 60 %. Les bonus et réductions de dégâts s’appliquent ensuite, puis les boucliers. Le poison utilise le pourcentage de PV maximum indiqué ; il agit à la fin du tour de sa cible. Les effets durent les tours de leur cible, les bénédictions les rounds complets. Un délai de 1 impose un round intermédiaire sans réutilisation. Les résistances narratives du bestiaire ne sont pas automatiques : utilisez une protection ou un effet MJ. Aucun soin ne relève un participant à 0 PV.');parent.append(rules)
  }
  return {render,cancel,isBusy:()=>busy}
}
