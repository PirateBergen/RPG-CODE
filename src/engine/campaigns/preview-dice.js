// Local preview dice: no live game storage, permissions or network dependencies.
function campaignPreviewDiceActor(definition,state,id){
  const character=definition.characters.find(actor=>actor.id===id);if(character)return {id,name:character.name,actor:state.characters[id],level:draftCharacterLevel(definition,character,state.characters[id])}
  const enemy=state.combat?.active&&state.combat.enemies.find(actor=>actor.id===id);if(enemy)return {id,name:enemy.name,actor:enemy,level:enemy.level}
  if(id==='MJ'||id==='MOB'&&state.combat?.active)return {id,name:id,actor:null,level:1}
  throw Error('Ce personnage ne fait plus partie de cet essai.')
}
function campaignPreviewChanceBonus(stats,level){const chance=Math.max(0,stats?.chance || 0);return Math.min(2,Math.floor(3*chance/(chance+10+Math.max(1,Math.min(99,level)))))}
function rollCampaignPreviewDice(definition,input,{actorId,sides,kind},random=Math.random){
  if(![4,6,8,10,12,20,100].includes(sides)||!['free','chance','initiative'].includes(kind))throw Error('Dé ou type de jet invalide.')
  const state=copyCampaignContent(reconcileCampaignActionSession(definition,input)),source=campaignPreviewDiceActor(definition,state,actorId)
  if(kind!=='free'&&!source.actor)throw Error('Choisissez un personnage pour ce jet.')
  if(kind==='initiative'){
    if(definition.combatScenes?.find(scene=>scene.id===state.combat?.sceneId)?.rules?.initiative==='stats')throw Error('Cette scène classe les initiatives selon la perspicacité, sans dé.');
    if(!state.combat?.active||state.combat.play)throw Error('L’initiative se lance avant le début des tours.')
    if(source.actor.hp<=0||!campaignTrialFighters(definition,state).some(f=>f.id===actorId))throw Error('Ce participant ne peut pas lancer son initiative.')
    if(state.combat.preparationRolls?.[actorId])throw Error('L’initiative de ce participant est déjà enregistrée.')
    sides=12
  }
  const sample=random();if(!Number.isFinite(sample)||sample<0||sample>=1)throw Error('Jet aléatoire invalide.')
  const natural=1+Math.floor(sample*sides),bonus=kind==='initiative'?campaignTrialInitiativeBonus(source.actor,source.level):kind==='chance'&&natural!==1&&natural!==sides?Math.max(0,Math.min(campaignPreviewChanceBonus(source.actor.stats,source.level),sides-1-natural)):0
  const entry={id:(state.diceSerial || 0)+1,actorId,name:source.name,kind,sides,natural,bonus,total:natural+bonus,critical:kind!=='initiative'&&natural===sides,failed:kind!=='initiative'&&natural===1}
  if(kind==='initiative'){state.combat.preparationRolls ||= {};state.combat.preparationRolls[actorId]={natural,bonus,total:entry.total}}
  state.diceSerial=entry.id;state.diceLog=[...(state.diceLog || []),entry].slice(-100);return {state,entry}
}
