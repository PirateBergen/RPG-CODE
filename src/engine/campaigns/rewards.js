// Reward commands for temporary authoring sessions, independent of live campaign data.
function campaignRewardLevel(xp,definition){if(definition?.progression)return draftLevelAtXp(definition,xp);return Math.min(1000,Math.floor((1+Math.sqrt(1+xp*.4))/2))}
function campaignRewardBar(xp,definition){const level=campaignRewardLevel(xp,definition),start=definition?draftXpAtLevel(definition,level):10*level*(level-1),end=definition?draftXpAtLevel(definition,level+1):10*level*(level+1);return {level,start,end,percent:level===1000?100:Math.max(0,Math.min(100,(xp-start)/(end-start)*100))}}
function createCampaignRewardStep(step,definition){
  if(!['allHeroes','selected'].includes(step.target)||!Array.isArray(step.characterIds)||new Set(step.characterIds).size!==step.characterIds.length||step.characterIds.some(id=>!definition.characters.some(actor=>actor.id===id))||(step.target==='selected'&&!step.characterIds.length))throw Error('Choisissez les personnages qui recevront la récompense.')
  for(const key of ['xp','gold'])if(!Number.isSafeInteger(step[key])||step[key]<0||step[key]>1000000)throw Error('XP et or : nombres entiers de 0 à 1 000 000.')
  if(typeof step.itemName!=='string'||step.itemName.length>120||typeof step.text!=='string'||step.text.length>1000)throw Error('Nom d’objet ou message de récompense trop long.')
  const itemName=step.itemName.trim(),quantity=itemName?step.quantity:0;if(itemName&&(!Number.isSafeInteger(quantity)||quantity<1||quantity>10000))throw Error('Quantité d’objets : de 1 à 10 000.')
  if(!step.xp&&!step.gold&&!itemName)throw Error('Ajoutez de l’XP, de l’or ou un objet à la récompense.')
  if(step.image!==undefined&&step.image!==''&&(typeof step.image!=='string'||step.image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(step.image)))throw Error('Illustration de récompense invalide.')
  return {xp:step.xp,gold:step.gold,itemName,quantity,text:step.text,target:step.target,characterIds:step.target==='selected'?[...step.characterIds]:[],...(step.image?{image:step.image}:{})}
}
function applyCampaignReward(definition,state,step,changes){
  const targets=definition.characters.filter(actor=>step.target==='allHeroes'?actor.kind==='hero':step.characterIds.includes(actor.id));if(!targets.length)throw Error('Aucun personnage ne peut recevoir cette récompense.')
  for(const target of targets){const actor=state.characters[target.id],progress=copyCampaignContent(actor.progress || {xp:draftXpAtLevel(definition,target.startingLevel || 1),gold:0,items:[]}),before={xp:progress.xp,gold:progress.gold,level:campaignRewardLevel(progress.xp,definition)}
    if(!Number.isSafeInteger(progress.xp)||progress.xp<0||!Number.isSafeInteger(progress.gold)||progress.gold<0||!Array.isArray(progress.items))throw Error('Progression d’essai invalide.')
    progress.xp+=step.xp;progress.gold+=step.gold;if(progress.xp>draftXpAtLevel(definition,1000)||!Number.isSafeInteger(progress.gold)||progress.gold>1000000000)throw Error('Limite de progression de l’essai atteinte (niveau 1 000, or 1 milliard).')
    if(step.itemName){const item=progress.items.find(item=>item.name.normalize('NFC').toLocaleLowerCase('fr')===step.itemName.normalize('NFC').toLocaleLowerCase('fr'));if(item){if(!Number.isSafeInteger(item.quantity+step.quantity)||item.quantity+step.quantity>1000000)throw Error('Quantité totale de cet objet trop élevée.');item.quantity+=step.quantity}else{if(progress.items.length>=100)throw Error('100 objets différents maximum dans cet essai.');progress.items.push({name:step.itemName,quantity:step.quantity})}}
    actor.progress=progress;state.characters[target.id]=draftProgressionActor(definition,target,actor);changes.push({kind:'reward',id:target.id,name:target.name,xp:step.xp,gold:step.gold,itemName:step.itemName,quantity:step.quantity,before,after:{xp:progress.xp,gold:progress.gold,level:campaignRewardLevel(progress.xp,definition)}})
  }
}
