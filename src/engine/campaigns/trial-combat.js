function campaignTrialInitiativeBonus(actor,level){const ratio=key=>Math.max(0,actor.stats?.[key] || 0)/(Math.max(0,actor.stats?.[key] || 0)+10+Math.min(99,level));return Math.min(4,Math.floor(4*ratio('perspi'))+Math.min(2,Math.floor(3*ratio('chance'))))}
// Pure local-preview rules. No storage, historical combat globals or network calls.
function campaignTrialFighters(definition,state){
  const combat=state.combat;if(!combat)return []
  return [...definition.characters.filter(actor=>combat.participants.includes(actor.id)).map(actor=>({id:actor.id,name:actor.name,side:'heroes',level:draftUsesHeroProgression(definition)&&!combat.play?.manualHeroLevel?draftCharacterLevel(definition,actor,state.characters[actor.id]):combat.play?.heroLevel || 1,actor:state.characters[actor.id],abilities:actor.abilities || [],refId:actor.id})),...combat.enemies.map(actor=>({id:actor.id,name:actor.name,side:'enemies',level:actor.level,actor,abilities:actor.abilities || [],refId:actor.enemyId}))]
}
function campaignTrialLog(state,text,detail={}){const play=state.combat.play;play.log=[...play.log,{turn:play.turn,round:state.round,text,...detail}].slice(-100)}
function campaignTrialOutcome(definition,state){
  const fighters=campaignTrialFighters(definition,state),heroes=fighters.some(f=>f.side==='heroes'&&f.actor.hp>0),enemies=fighters.some(f=>f.side==='enemies'&&f.actor.hp>0)
  if(heroes&&enemies)return false
  const play=state.combat.play;play.outcome=heroes?'victory':enemies?'defeat':'draw';state.combat.active=false;campaignTrialLog(state,heroes?'Victoire : tous les ennemis sont hors combat.':enemies?'Défaite : tous les participants alliés sont hors combat.':'Fin du combat : aucun participant debout.');return true
}
function refreshCampaignTrialCombat(definition,input){
  if(!input.combat?.active||!input.combat.play)return input
  let state=copyCampaignContent(input);if(campaignTrialOutcome(definition,state))return state
  const play=state.combat.play
  while(!campaignTrialFighters(definition,state).find(f=>f.id===play.order[play.index])?.actor.hp){
    play.index++;if(play.index>=play.order.length){state=advanceCampaignActionRound(state);state.combat.play.index=0;return refreshCampaignTrialCombat(definition,state)}
  }
  return state
}
function startCampaignTrialCombat(definition,input,{heroLevel,rules=null}={},random=Math.random){
  if(!input.combat?.active)throw Error('Déclenchez d’abord une rencontre dans le menu Mobs ou avec un bouton MJ.')
  if(input.combat.play)throw Error('Les tours de ce combat sont déjà lancés.')
  const automatic=!!draftUsesHeroProgression(definition)&&heroLevel===undefined;if(heroLevel===undefined)heroLevel=automatic?draftPartyLevel(definition,input):1
  if(!Number.isSafeInteger(heroLevel)||heroLevel<1||heroLevel>1000)throw Error('Niveau des héros : de 1 à 1 000.')
  const state=copyCampaignContent(reconcileCampaignActionSession(definition,input));state.round=1
  const checked=rules?createCampaignCombatScenes([{id:'scene-rules',name:'Règles',kind:'normal',audioId:'',introduction:'',rules}],definition)[0].rules:null
  if(draftUsesHeroProgression(definition)&&!automatic)for(const character of definition.characters)state.characters[character.id]=draftProgressionActor(definition,character,state.characters[character.id],heroLevel)
  const rolls={},fighters=campaignTrialFighters(definition,state).filter(f=>f.actor.hp>0).map(f=>({...f,level:f.side==='heroes'&&!automatic?heroLevel:f.level}))
  if(checked?.initiative==='dice')for(const f of fighters){const recorded=state.combat.preparationRolls?.[f.id];let natural;if(recorded&&Number.isInteger(recorded.natural)&&recorded.natural>=1&&recorded.natural<=12)natural=recorded.natural;else{const sample=random();if(!Number.isFinite(sample)||sample<0||sample>=1)throw Error('Jet d’initiative invalide.');natural=1+Math.floor(sample*12)}const bonus=campaignTrialInitiativeBonus(f.actor,f.level);rolls[f.id]={natural,bonus,total:natural+bonus}}
  const order=fighters.sort((a,b)=>checked?.initiative==='dice'?rolls[b.id].total-rolls[a.id].total:(b.actor.stats?.perspi || 0)-(a.actor.stats?.perspi || 0)).map(f=>f.id)
  state.combat.play={heroLevel,...(draftUsesHeroProgression(definition)?{manualHeroLevel:!automatic}:{}),order,index:0,turn:0,usage:{},log:[],outcome:null,...(checked?{rules:checked,rolls}:{})}
  campaignTrialLog(state,'Combat jouable lancé. Ordre : '+(checked?.initiative==='dice'?'D12 + bonus de perspicacité et de chance':'perspicacité décroissante')+'. Niveau des héros '+heroLevel+(draftUsesHeroProgression(definition)?' (statistiques et capacités évolutives appliquées).':' (progression des attaques ; statistiques de la fiche conservées).'),{kind:'setup'})
  for(const fighter of fighters)if(rolls[fighter.id]){const r=rolls[fighter.id];campaignTrialLog(state,fighter.name+' · initiative D12 : '+r.natural+' + '+r.bonus+' = '+r.total,{roll:{kind:'initiative',actorId:fighter.id,name:fighter.name,side:fighter.side,dice:12,natural:r.natural,bonus:r.bonus,total:r.total}})}
  return refreshCampaignTrialCombat(definition,state)
}
function campaignTrialCurrent(definition,state){if(!state.combat?.active||!state.combat.play)return null;return campaignTrialFighters(definition,state).find(f=>f.id===state.combat.play.order[state.combat.play.index]) || null}
function campaignTrialTargets(definition,state,source,ability){
  const fighters=campaignTrialFighters(definition,state),same=['ally','allAllies'].includes(ability.target)
  return fighters.filter(f=>f.actor.hp>0&&(ability.target==='self'?f.id===source.id:same?f.side===source.side:f.side!==source.side))
}
function campaignTrialUnavailable(state,source,ability){
  const usage=state.combat.play.usage[source.id]?.[ability.id]
  if((ability.uses&&usage?.used>=ability.uses)||(ability.kind==='special'&&state.combat.play.rules?.specialOnce&&usage?.used>=1))return 'Utilisations épuisées'
  if(usage?.ready>state.round)return 'Disponible au round '+usage.ready
  if(source.actor.combatEffects?.some(effect=>effect.kind==='stun'))return 'Étourdi : passez le tour'
  return ''
}
function campaignTrialHit(source,target,amount){
  const boosts=(source?.combatEffects || []).filter(e=>e.kind==='damageBoost').reduce((n,e)=>n+e.value,0),reduction=(target.combatEffects || []).filter(e=>e.kind==='damageReduction').reduce((n,e)=>n+e.value,0)
  let damage=Math.round(resolveCampaignActionDamage(source,target,amount)*(1+Math.min(300,boosts)/100)*(1-Math.min(100,reduction)/100)*100)/100,absorbed=0
  for(const effect of target.combatEffects || [])if(effect.kind==='shield'){const block=Math.min(effect.value,damage);effect.value=Math.round((effect.value-block)*100)/100;damage=Math.round((damage-block)*100)/100;absorbed+=block}
  target.combatEffects=(target.combatEffects || []).filter(effect=>effect.kind!=='shield'||effect.value>0)
  const before=target.hp;target.hp=Math.round(Math.max(0,before-damage)*100)/100;return {before,after:target.hp,damage:Math.round((before-target.hp)*100)/100,absorbed:Math.round(absorbed*100)/100,boost:Math.min(300,boosts),reduction:Math.min(100,reduction)}
}
function performCampaignTrialTurn(definition,input,command,random=Math.random){
  const state=refreshCampaignTrialCombat(definition,reconcileCampaignActionSession(definition,input)),play=state.combat?.play,source=campaignTrialCurrent(definition,state)
  if(!source||!play||command.turn!==play.turn||command.actorId!==source.id)throw Error('Ce tour a changé. Choisissez une action pour le participant actuel.')
  const actor=source.actor,impacts=[],appliedEffects=[];let event=null
  if(command.skip){campaignTrialLog(state,source.name+(actor.combatEffects?.some(e=>e.kind==='stun')?' est étourdi et passe son tour.':' passe son tour.'))}
  else{
    const original=source.abilities.find(a=>a.id===command.abilityId);if(!original)throw Error('Attaque introuvable pour ce participant.')
    const ability=resolveCampaignAbilityLevel(original,source.level),unavailable=campaignTrialUnavailable(state,source,ability);if(unavailable)throw Error(unavailable)
    const candidates=campaignTrialTargets(definition,state,source,ability),multiple=['allAllies','allEnemies'].includes(ability.target),targets=multiple?candidates:candidates.filter(f=>f.id===(ability.target==='self'?source.id:command.targetId));if(!targets.length)throw Error('Choisissez une cible vivante autorisée par cette attaque.')
    const sample=random();if(!Number.isFinite(sample)||sample<0||sample>=1)throw Error('Jet aléatoire invalide.')
    const roll=1+Math.floor(sample*ability.dice),bonus=ability.stat==='none'?0:Math.floor((actor.stats?.[ability.stat] || 0)/5),criticalRange=Math.min(Math.floor(ability.dice/4),1+Math.floor((actor.stats?.chance || 0)/20)),failed=roll===1,critical=!failed&&roll>ability.dice-criticalRange,power=Math.round((ability.powerMin+(ability.powerMax-ability.powerMin)*(roll-1)/(ability.dice-1)+bonus)*(critical?(play.rules?.criticalMultiplier || 1.5):1)*100)/100
    play.usage[source.id] ||= {};const previous=play.usage[source.id][ability.id];play.usage[source.id][ability.id]={used:(previous?.used || 0)+1,ready:state.round+ability.cooldown+1}
    campaignTrialLog(state,source.name+' lance '+ability.name+' · D'+ability.dice+' : '+roll+' · bonus '+ability.stat+' : +'+bonus+' · puissance '+power+(failed?' · échec critique : aucun effet.':critical?' · critique : puissance ×'+(play.rules?.criticalMultiplier || 1.5)+'.':'.'),{roll:{kind:'attack',actorId:source.id,name:source.name,side:source.side,ability:ability.name,type:ability.type,dice:ability.dice,natural:roll,bonus,stat:ability.stat,critical,failed,power,multiplier:play.rules?.criticalMultiplier || 1.5}})
    for(const target of failed?[]:targets){const recipient=target.actor,prefix=target.name+' : '
      if(ability.type==='damage'){
        const defense=Math.max(0,recipient.stats?.defense || 0),mitigation=Math.min(.6,defense/(100+defense)),hit=campaignTrialHit(actor,recipient,power*(1-mitigation))
        impacts.push({targetId:target.id,kind:'damage',amount:hit.damage,absorbed:hit.absorbed});campaignTrialLog(state,prefix+power+' bruts · défense −'+Math.round(mitigation*100)+' % · bonus infligés '+(actor.damageDealtPct || 0)+' % / reçus '+(recipient.damageTakenPct || 0)+' % · bonus de combat +'+hit.boost+' % / protection −'+hit.reduction+' % · bouclier absorbe '+hit.absorbed+' · '+hit.damage+' dégâts · PV '+hit.before+' → '+hit.after+'.')
      }else if(ability.type==='heal'){const before=recipient.hp;recipient.hp=Math.round(Math.min(recipient.maxHP,before+power)*100)/100;impacts.push({targetId:target.id,kind:'heal',amount:Math.round((recipient.hp-before)*100)/100});campaignTrialLog(state,prefix+'soin '+Math.round((recipient.hp-before)*100)/100+' · PV '+before+' → '+recipient.hp+'.')}
      const add=(kind,value,turns)=>{appliedEffects.push({targetId:target.id,kind,value,turns});if(kind==='shield')impacts.push({targetId:target.id,kind:'shield',amount:value});recipient.combatEffects ||= [];const key=source.id+':'+ability.id+':'+kind;recipient.combatEffects=recipient.combatEffects.filter(e=>e.key!==key);recipient.combatEffects.push({key,kind,value,remaining:turns,appliedTurn:play.turn,label:ability.name});campaignTrialLog(state,prefix+({shield:'Bouclier',poison:'Poison',stun:'Étourdissement',damageBoost:'Dégâts augmentés',damageReduction:'Dégâts réduits'}[kind])+' '+value+(kind==='poison'?' % des PV max':kind==='damageReduction'||kind==='damageBoost'?' %':'')+' · '+turns+' tour(s) de cette cible.')}
      if(ability.type==='protection'&&power>0)add('shield',power,Math.max(1,ability.effect.turns))
      if(ability.effect.kind!=='none'&&recipient.hp>0)add(ability.effect.kind,ability.effect.value,ability.effect.turns)
    }
    event={sourceId:source.id,targetIds:targets.map(t=>t.id),name:source.name,ability,roll,critical,failed}
  }
  // Durations belong to the affected actor's turns, not to each global action.
  for(const effect of [...(actor.combatEffects || [])])if(effect.appliedTurn<play.turn){
    if(effect.kind==='poison'&&actor.hp>0){const hit=campaignTrialHit(null,actor,actor.maxHP*effect.value/100);impacts.push({targetId:source.id,kind:'damage',amount:hit.damage,absorbed:hit.absorbed,poison:true});campaignTrialLog(state,source.name+' : poison · '+hit.damage+' dégâts · bouclier '+hit.absorbed+' · PV '+hit.before+' → '+hit.after+'.')}
    effect.remaining--
  }
  actor.combatEffects=(actor.combatEffects || []).filter(effect=>effect.remaining>0&&(effect.kind!=='shield'||effect.value>0))
  play.lastAction={name:source.name,ability:event?.ability.name || 'Tour passé',roll:event?.roll || null,critical:!!event?.critical,multiplier:event?.critical?(play.rules?.criticalMultiplier || 1.5):null,failed:!!event?.failed,effect:event?copyCampaignContent(event.ability.effect):null,impacts:copyCampaignContent(impacts),appliedEffects:copyCampaignContent(appliedEffects)}
  play.turn++;if(!campaignTrialOutcome(definition,state)){play.index++;if(play.index>=play.order.length){const advanced=advanceCampaignActionRound(state);advanced.combat.play.index=0;return {state:refreshCampaignTrialCombat(definition,advanced),event,impacts}}}
  return {state:refreshCampaignTrialCombat(definition,state),event,impacts}
}
