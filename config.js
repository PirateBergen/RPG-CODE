/* Generated from src/source-map.json by tools/build-source.cjs. Edit the source files, then rebuild. */
﻿"use strict"

/* ========================= */
/* ÉTATS DU JEU              */
/* ========================= */

const GAME_STATE = {
  MENU:     "MENU",
  INTRO:    "INTRO",
  DIALOGUE: "DIALOGUE",
  GAME:     "GAME",
  COMBAT:   "COMBAT"
}

/* ========================= */
/* STATS JOUEURS             */
/* ========================= */

// Validate static campaign content without reading or writing a session.
function isCampaignAssetPath(value, extensions) {
  return typeof value === "string" && !/[:\\\0?#]/.test(value) && !value.startsWith("/") && !value.split("/").some(part => !part || part === "." || part === "..") && extensions.includes(value.split(".").pop().toLowerCase())
}
function createCampaignWorld(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Catalogue des lieux invalide")
  const table = (value, music) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Table des lieux invalide")
    return Object.fromEntries(Object.entries(value).map(([image, content]) => {
      if (!isCampaignAssetPath(image, ["png", "jpg", "jpeg", "webp", "svg"]) || typeof content !== "string" || music && !isCampaignAssetPath(content, ["mp3", "wav", "ogg", "m4a"])) throw Error("Lieu ou musique invalide")
      return [image, content]
    }))
  }
  // Missing names/music and empty display labels retain their historical meaning.
  return Object.freeze({names:table(input.names, false), music:table(input.music, true)})
}
function createCampaignEnemies(input) {
  if (!input || !input.stats || typeof input.stats !== "object" || Array.isArray(input.stats)) throw Error("Bestiaire invalide")
  const stats = Object.fromEntries(Object.entries(input.stats).map(([id, value]) => {
    if (!id.trim() || ["__proto__", "constructor", "prototype"].includes(id) || !value || !["weak", "medium", "high", "boss"].includes(value.tier) || !Number.isFinite(value.baseHP) || value.baseHP <= 0) throw Error("Statistiques de monstre invalides")
    return [id, {tier:value.tier, baseHP:value.baseHP}]
  }))
  const group = value => {
    if (!Array.isArray(value) || new Set(value).size !== value.length || value.some(id => typeof id !== "string" || !Object.prototype.hasOwnProperty.call(stats, id))) throw Error("Catégorie de boss invalide")
    return [...value]
  }
  const worldBosses=group(input.worldBosses), classicBosses=group(input.classicBosses)
  if (worldBosses.some(id => classicBosses.includes(id))) throw Error("Catégories de boss incompatibles")
  return Object.freeze({stats, worldBosses, classicBosses})
}
// Copy declarative content without executing it or changing any session data.
function copyCampaignContent(value, parents = new Set()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (!value || typeof value !== "object" || parents.has(value) || !Array.isArray(value) && Object.prototype.toString.call(value) !== "[object Object]") throw Error("Contenu de campagne non sérialisable")
  parents.add(value)
  let result
  if (Array.isArray(value)) result=value.map(item => copyCampaignContent(item, parents))
  else result=Object.fromEntries(Object.entries(value).map(([key, item]) => {
    if (["__proto__", "constructor", "prototype"].includes(key)) throw Error("Clé de contenu interdite")
    return [key, copyCampaignContent(item, parents)]
  }))
  parents.delete(value)
  return result
}
function campaignContentRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Table de contenu invalide")
  return Object.entries(value)
}
function campaignContentText(value) { return typeof value === "string" && !!value.trim() }
function validateCampaignAttack(value) {
  if (!value || !campaignContentText(value.name)) throw Error("Nom d’attaque absent")
  if (value.dice !== undefined && ![4,6,8,10,12,20,100].includes(value.dice)) throw Error("Dé d’attaque invalide")
  if (value.dmgMin !== undefined || value.dmgMax !== undefined) {
    if (!Number.isFinite(value.dmgMin) || !Number.isFinite(value.dmgMax) || value.dmgMin < 0 || value.dmgMax < value.dmgMin) throw Error("Dégâts d’attaque invalides")
  }
}
function createCampaignAttacks(input, characters) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Catalogue d’attaques invalide")
  const ids=new Set(characters.map(character => character.id)), result=copyCampaignContent(input)
  for (const key of ["heroes", "heroSpecials", "enemyTiers", "enemyOverrides", "enemySpecials"]) {
    for (const [id, value] of campaignContentRecord(result[key])) {
      if (!campaignContentText(id) || ["heroes", "heroSpecials"].includes(key) && !ids.has(id)) throw Error("Personnage d’attaque inconnu")
      if (key === "enemyTiers" && !["weak", "medium", "high", "boss"].includes(id)) throw Error("Niveau d’attaque ennemi inconnu")
      if (["heroSpecials", "enemySpecials"].includes(key)) validateCampaignAttack(value)
      else {
        if (!Array.isArray(value) || !value.length) throw Error("Liste d’attaques invalide")
        value.forEach(validateCampaignAttack)
        if (new Set(value.map(attack => attack.name)).size !== value.length) throw Error("Noms d’attaques dupliqués")
      }
    }
  }
  return Object.freeze(result)
}
function createCampaignItems(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Catalogue d’objets invalide")
  const result=copyCampaignContent(input)
  for (const [id, label] of campaignContentRecord(result.categories)) if (!campaignContentText(id) || typeof label !== "string") throw Error("Catégorie d’objet invalide")
  for (const key of ["armory", "shop"]) {
    if (!Array.isArray(result[key])) throw Error("Boutique invalide")
    const ids=new Set()
    for (const item of result[key]) {
      if (!item || !campaignContentText(item.id) || ids.has(item.id) || !campaignContentText(item.name) || !isCampaignAssetPath(item.img,["png","jpg","jpeg","webp","svg"]) || !Object.prototype.hasOwnProperty.call(result.categories,item.category) || !Number.isFinite(item.basePrix) || item.basePrix < 0 || !Number.isFinite(item.scaling) || item.scaling < 0) throw Error("Objet de boutique invalide")
      ids.add(item.id)
    }
  }
  return Object.freeze(result)
}
function createCampaignAllies(input) {
  if (!Array.isArray(input)) throw Error("Catalogue d’alliés invalide")
  const result=copyCampaignContent(input), ids=new Set(), actions=new Set()
  for (const ally of result) {
    if (!ally || !campaignContentText(ally.id) || ids.has(ally.id) || !campaignContentText(ally.name) || !isCampaignAssetPath(ally.image,["png","jpg","jpeg","webp","svg"]) || !Array.isArray(ally.actions) || !ally.actions.length) throw Error("Allié invalide")
    ids.add(ally.id)
    for (const action of ally.actions) {
      if (!action || !campaignContentText(action.id) || actions.has(action.id) || !campaignContentText(action.label) || !["damage","heal","buff","malus"].includes(action.type) || ![4,6,8,10,12,20,100].includes(action.dice)) throw Error("Capacité d’allié invalide")
      actions.add(action.id)
    }
  }
  return result
}
function createCampaignStory(input, characters) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Événements de campagne invalides")
  const result=copyCampaignContent(input), ids=new Set(characters.map(character => character.id))
  if (!Array.isArray(result.introduction) || result.introduction.some(line => !line || typeof line.text !== "string" || !isCampaignAssetPath(line.portrait,["png","jpg","jpeg","svg","webp"]))) throw Error("Introduction invalide")
  if (!Array.isArray(result.curseChoices) || result.curseChoices.some(choice => !choice || !campaignContentText(choice.label))) throw Error("Choix de malédiction invalides")
  for (const key of ["odinVisions", "runeDialogues"]) if (!Array.isArray(result[key]) || result[key].some(text => typeof text !== "string")) throw Error("Textes narratifs invalides")
  const cemetery=result.cemetery
  if (!cemetery || !Array.isArray(cemetery.players) || new Set(cemetery.players).size !== cemetery.players.length || cemetery.players.some(id => !ids.has(id)) || !Number.isInteger(cemetery.maxTries) || cemetery.maxTries < 0) throw Error("Paramètres du cimetière invalides")
  return Object.freeze(result)
}
// Trusted code adapters are separate from serializable, editable campaign content.
function createCampaignRuleSet(campaignId, handlers = {}) {
  if (typeof campaignId !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(campaignId) || !handlers || typeof handlers !== "object" || Array.isArray(handlers)) throw Error("Règles de campagne invalides")
  for (const [name, handler] of Object.entries(handlers)) if (!["maxHp", "equipmentState", "equipmentModifiers"].includes(name) || typeof handler !== "function") throw Error("Branchement de campagne invalide")
  return Object.freeze({campaignId, handlers:Object.freeze({...handlers})})
}
function applyCampaignRule(name, args, fallback, rules = ACTIVE_CAMPAIGN_RULES, campaign = ACTIVE_CAMPAIGN) {
  if (rules.campaignId !== campaign.id || campaign.ruleSet && campaign.ruleSet !== rules.campaignId) throw Error("Les règles ne correspondent pas à la campagne")
  const handler=Object.prototype.hasOwnProperty.call(rules.handlers,name)?rules.handlers[name]:null
  if (!handler) return fallback
  const value=handler(...args)
  return value === undefined ? fallback : value
}
// Serializable image motion, shared by abilities and GM scenes.
function createCampaignImageAnimation(input){
  if(!input||input.version!==1||typeof input.image!=='string'||input.image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(input.image)||!Number.isSafeInteger(input.duration)||input.duration<200||input.duration>15000||!['linear','ease-in','ease-out','ease-in-out'].includes(input.easing))throw Error('Importez une image et choisissez une durée de 0,2 à 15 secondes.')
  const point=value=>{
    if(!value||!['scene','actor','target'].includes(value.anchor)||!Number.isFinite(value.x)||!Number.isFinite(value.y)||value.x<(value.anchor==='scene'?0:-100)||value.x>100||value.y<(value.anchor==='scene'?0:-100)||value.y>100||!Number.isFinite(value.scale)||value.scale<10||value.scale>400||!Number.isFinite(value.rotation)||Math.abs(value.rotation)>360||!Number.isFinite(value.opacity)||value.opacity<0||value.opacity>1)throw Error('Position, taille, rotation ou opacité de l’image invalide.')
    return {anchor:value.anchor,x:value.x,y:value.y,scale:value.scale,rotation:value.rotation,opacity:value.opacity}
  }
  return {version:1,image:input.image,duration:input.duration,easing:input.easing,from:point(input.from),to:point(input.to)}
}
function campaignImagePoint(point,anchors={}){const anchor=point.anchor==='scene'?{x:0,y:0}:anchors[point.anchor] || {x:point.anchor==='actor'?20:80,y:52};return {...point,x:anchor.x+point.x,y:anchor.y+point.y}}
function draftImageAnimationDefaults(mode='event',image=''){const point=(anchor,x,y,opacity=1)=>({anchor,x,y,scale:100,rotation:0,opacity});return {version:1,image,duration:1600,easing:'ease-in-out',from:mode==='attack'?point('actor',0,0):point('scene',50,75,0),to:mode==='attack'?point('target',0,0):point('scene',50,35)}}
const CAMPAIGN_SEQUENCE_PHASES={preparation:'Préparation',launch:'Lancement',impact:'Impact'}
const CAMPAIGN_SEQUENCE_EFFECTS=['none','slash','projectile','fire','frost','lightning','heal','shield','smoke','swarm','beam','wave','explosion','mark']
function createCampaignAbilitySequence(input,kind) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Animation composée invalide')
  if(input.order!==undefined&&(!Array.isArray(input.order)||input.order.length!==3||new Set(input.order).size!==3||input.order.some(key=>!Object.hasOwn(CAMPAIGN_SEQUENCE_PHASES,key))))throw Error('Ordre des étapes invalide')
  const phases=Object.fromEntries(Object.keys(CAMPAIGN_SEQUENCE_PHASES).map(key=>{
    const phase=input[key]
    if(!phase||typeof phase.enabled!=='boolean'||!Number.isSafeInteger(phase.duration)||phase.duration<200||phase.duration>8000||!CAMPAIGN_SEQUENCE_EFFECTS.includes(phase.effect)||!/^#[a-f0-9]{6}$/i.test(phase.color)||!Number.isInteger(phase.size)||phase.size<25||phase.size>200||!['forward','reverse'].includes(phase.direction)||['darken','shake','flash'].some(field=>typeof phase[field]!=='boolean')||!Array.isArray(phase.images)||phase.images.length>3)throw Error('Réglages d’étape invalides')
    const images=phase.images.map(item=>{
      if(kind!=='special'||!item||typeof item.image!=='string'||item.image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(item.image)||!['fade','left','right','rise'].includes(item.motion)||!['actor','center','target'].includes(item.position))throw Error('Image d’étape invalide')
      return {image:item.image,motion:item.motion,position:item.position}
    })
    return [key,{enabled:phase.enabled,duration:phase.duration,effect:phase.effect,color:phase.color,size:phase.size,direction:phase.direction,darken:phase.darken,shake:phase.shake,flash:phase.flash,images}]
  }))
  return {...phases,...(input.order?{order:[...input.order]}:{})}
}
// Authoring data only; no execution or writes to a played campaign.
function createCampaignAbilities(input) {
  if(!Array.isArray(input))throw Error('Liste de capacités invalide')
  const ids=new Set()
  return input.map(a=>{
    if(!a||typeof a.id!=='string'||!/^ability-[a-z0-9-]+$/.test(a.id)||ids.has(a.id))throw Error('Identifiant de capacité invalide ou dupliqué')
    ids.add(a.id)
    if(!['normal','special'].includes(a.kind)||typeof a.name!=='string'||!a.name.trim()||a.name.length>120||typeof a.description!=='string'||a.description.length>5000)throw Error('Nom ou description de capacité invalide')
    if(!['damage','heal','protection','effect'].includes(a.type)||![4,6,8,10,12,20,100].includes(a.dice)||!['force','charme','perspi','chance','defense','none'].includes(a.stat)||!['enemy','ally','self','allEnemies','allAllies'].includes(a.target))throw Error('Paramètres de capacité invalides')
    for(const key of ['powerMin','powerMax','cooldown','uses'])if(!Number.isSafeInteger(a[key])||a[key]<0||a[key]>1000000)throw Error('Valeur de capacité invalide')
    if(a.powerMax<a.powerMin)throw Error('La puissance maximum doit être supérieure ou égale au minimum.')
    const e=a.effect,v=a.visual
    if(!e||!['none','damageReduction','damageBoost','poison','stun'].includes(e.kind)||!Number.isSafeInteger(e.value)||e.value<0||e.value>100||!Number.isSafeInteger(e.turns)||e.turns<0||e.turns>100)throw Error('Effet de capacité invalide')
    if(e.kind!=='none'&&e.turns<1)throw Error('Précisez la durée de l’effet (au moins un tour).')
    if(!v||!['none','slash','projectile','fire','frost','lightning','heal','shield','smoke','swarm'].includes(v.preset)||!/^#[a-f0-9]{6}$/i.test(v.color)||![1,2,3].includes(v.intensity))throw Error('Visuel de capacité invalide')
    if(v.image!==undefined&&(a.kind!=='special'||typeof v.image!=='string'||v.image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(v.image)))throw Error('Image de spéciale invalide')
    const extra={}
    if(a.growth!==undefined){
      const g=a.growth
      if(!g||!Number.isFinite(g.percent)||g.percent<0||g.percent>100||!Number.isSafeInteger(g.every)||g.every<1||g.every>1000||!Number.isSafeInteger(g.startLevel)||g.startLevel<1||g.startLevel>1000)throw Error('Progression automatique invalide')
      if(a.progression?.length)throw Error('Choisissez une progression automatique ou des paliers, sans les cumuler.')
      extra.growth={percent:g.percent,every:g.every,startLevel:g.startLevel}
    }
    if(a.announcement!==undefined){
      if(!a.announcement||!['auto','custom','none'].includes(a.announcement.mode)||typeof a.announcement.text!=='string'||a.announcement.text.length>1000)throw Error('Annonce de capacité invalide')
      extra.announcement={mode:a.announcement.mode,text:a.announcement.text}
    }
    if(a.progression!==undefined){
      if(!Array.isArray(a.progression))throw Error('Paliers de capacité invalides')
      const levels=new Set()
      extra.progression=a.progression.map(tier=>{
        if(!tier||!Number.isSafeInteger(tier.level)||tier.level<2||tier.level>1000||levels.has(tier.level))throw Error('Chaque palier doit avoir un niveau distinct, entre 2 et 1 000.')
        levels.add(tier.level)
        if(!Number.isSafeInteger(tier.powerMin)||!Number.isSafeInteger(tier.powerMax)||tier.powerMin<0||tier.powerMax<tier.powerMin||tier.powerMax>1000000||![1,2,3].includes(tier.intensity))throw Error('Puissance ou intensité de palier invalide')
        return {level:tier.level,powerMin:tier.powerMin,powerMax:tier.powerMax,intensity:tier.intensity}
      }).sort((a,b)=>a.level-b.level)
    }
    return {id:a.id,kind:a.kind,name:a.name,description:a.description,type:a.type,dice:a.dice,stat:a.stat,target:a.target,powerMin:a.powerMin,powerMax:a.powerMax,cooldown:a.cooldown,uses:a.uses,effect:{kind:e.kind,value:e.value,turns:e.turns},visual:{preset:v.preset,color:v.color,intensity:v.intensity,...(v.image?{image:v.image}:{}),...(v.animation!==undefined?{animation:createCampaignImageAnimation(v.animation)}:{}),...(v.sequence!==undefined?{sequence:createCampaignAbilitySequence(v.sequence,a.kind)}:{})},...extra}
  })
}
function resolveCampaignAbilityLevel(ability,level) {
  if(!Number.isSafeInteger(level)||level<1||level>1000)throw Error('Niveau de test invalide (1 à 1 000).')
  const base=createCampaignAbilities([ability])[0]
  if(base.growth){
    const bonus=campaignAbilityGrowthBonus(base.growth,level),factor=1+bonus/100
    return {...base,powerMin:Math.round(base.powerMin*factor*100)/100,powerMax:Math.round(base.powerMax*factor*100)/100}
  }
  const tier=base.progression?.filter(tier=>tier.level<=level).at(-1)
  return tier?{...base,powerMin:tier.powerMin,powerMax:tier.powerMax,visual:{...base.visual,intensity:tier.intensity}}:base
}
function campaignAbilityGrowthBonus(growth,level){return Math.round(Math.floor(Math.max(0,level-growth.startLevel)/growth.every)*growth.percent*10000)/10000}
function campaignAbilityAnnouncement(ability,characterName) {
  if(ability.announcement?.mode==='none')return ''
  const automatic=characterName+' lance '+ability.name+' !'
  if(ability.announcement?.mode!=='custom'||!ability.announcement.text.trim())return automatic
  return ability.announcement.text.replace(/\{(personnage|attaque)\}/g,(_,key)=>key==='personnage'?characterName:ability.name)
}
const DRAFT_ENEMY_VARIANTS={weak:{label:'Faible',hp:.7,stats:.85},medium:{label:'Moyen',hp:1,stats:1},high:{label:'Fort',hp:1.6,stats:1.2},boss:{label:'Boss',hp:4,stats:1.5},worldBoss:{label:'World boss',hp:10,stats:2.2}}
function createCampaignBestiary(input) {
  if(!Array.isArray(input))throw Error('Bestiaire de brouillon invalide')
  const ids=new Set(),statKeys=['hp','force','charme','perspi','chance','defense']
  return input.map(enemy=>{
    if(!enemy||typeof enemy.id!=='string'||!/^enemy-[a-z0-9-]+$/.test(enemy.id)||ids.has(enemy.id))throw Error('Identifiant d’ennemi invalide ou dupliqué')
    ids.add(enemy.id)
    if(typeof enemy.name!=='string'||!enemy.name.trim()||enemy.name.length>120||typeof enemy.description!=='string'||enemy.description.length>5000||!isCampaignAssetPath(enemy.portrait,['png','jpg','jpeg','webp','svg']))throw Error('Fiche d’ennemi invalide')
    if(!Array.isArray(enemy.variants)||!enemy.variants.length||new Set(enemy.variants).size!==enemy.variants.length||enemy.variants.some(key=>!Object.hasOwn(DRAFT_ENEMY_VARIANTS,key)))throw Error('Cochez au moins une catégorie d’ennemi.')
    if(!Number.isSafeInteger(enemy.baseLevel)||enemy.baseLevel<1||enemy.baseLevel>1000)throw Error('Niveau de référence invalide')
    if(!enemy.stats||statKeys.some(key=>!Number.isFinite(enemy.stats[key])||enemy.stats[key]<0||enemy.stats[key]>1000000)||enemy.stats.hp<=0)throw Error('Statistiques d’ennemi invalides')
    const g=enemy.growth;if(!g||!Number.isSafeInteger(g.every)||g.every<1||g.every>1000||['hpPercent','statsPercent'].some(key=>!Number.isFinite(g[key])||g[key]<0||g[key]>100))throw Error('Progression d’ennemi invalide')
    const used=new Set(),traits={}
    for(const key of ['resistances','weaknesses']){
      if(!Array.isArray(enemy[key])||enemy[key].length>20)throw Error('Résistances ou faiblesses invalides (20 maximum chacune)')
      traits[key]=enemy[key].map(item=>{
        if(!item||typeof item.name!=='string'||!item.name.trim()||item.name.length>80||!Number.isFinite(item.percent)||item.percent<0||item.percent>(key==='resistances'?100:200)||used.has(item.name.trim().toLocaleLowerCase('fr')))throw Error('Résistance/faiblesse invalide ou contradictoire')
        used.add(item.name.trim().toLocaleLowerCase('fr'));return {name:item.name.trim(),percent:item.percent}
      })
    }
    const appearance={}
    if(enemy.appearance!==undefined){
      if(!enemy.appearance||typeof enemy.appearance!=='object'||Array.isArray(enemy.appearance))throw Error('Images d’ennemi invalides')
      for(const key of ['portrait','fullBody'])if(enemy.appearance[key]!==undefined){const image=enemy.appearance[key];if(typeof image!=='string'||image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(image))throw Error('Image d’ennemi invalide');appearance[key]=image}
    }
    return {id:enemy.id,name:enemy.name,description:enemy.description,portrait:enemy.portrait,variants:[...enemy.variants],baseLevel:enemy.baseLevel,stats:Object.fromEntries(statKeys.map(key=>[key,enemy.stats[key]])),growth:{hpPercent:g.hpPercent,statsPercent:g.statsPercent,every:g.every},...traits,...(enemy.appearance!==undefined?{appearance}:{}),abilities:createCampaignAbilities(enemy.abilities || [])}
  })
}
function resolveDraftEnemy(enemy,variant,level) {
  const base=createCampaignBestiary([enemy])[0]
  if(!base.variants.includes(variant))throw Error('Cette catégorie n’est pas cochée pour cet ennemi.')
  if(!Number.isSafeInteger(level)||level<base.baseLevel||level>1000)throw Error('Choisissez un niveau entre le niveau de référence et 1 000.')
  const steps=Math.floor((level-base.baseLevel)/base.growth.every),mod=DRAFT_ENEMY_VARIANTS[variant]
  return {...base,stats:Object.fromEntries(Object.entries(base.stats).map(([key,value])=>[key,Math.round(value*(key==='hp'?mod.hp*(1+steps*base.growth.hpPercent/100):mod.stats*(1+steps*base.growth.statsPercent/100))*100)/100]))}
}
function createCampaignNpcs(input,locations=[]) {
  if(!Array.isArray(input))throw Error('Liste de PNJ invalide')
  const ids=new Set()
  return input.map(npc=>{
    if(!npc||typeof npc.id!=='string'||!/^npc-[a-z0-9-]+$/.test(npc.id)||ids.has(npc.id)||typeof npc.name!=='string'||!npc.name.trim()||npc.name.length>120||typeof npc.description!=='string'||npc.description.length>5000)throw Error('Fiche de PNJ invalide')
    ids.add(npc.id)
    if(npc.image!==undefined&&(typeof npc.image!=='string'||npc.image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(npc.image)))throw Error('Image de PNJ invalide')
    if(npc.locationIds!==undefined&&(!Array.isArray(npc.locationIds)||new Set(npc.locationIds).size!==npc.locationIds.length||npc.locationIds.some(id=>!locations.some(place=>place.id===id))))throw Error('Carte de PNJ introuvable ou dupliquée')
    return {...(npc.locationIds!==undefined?{locationIds:[...npc.locationIds]}:{}),id:npc.id,name:npc.name,description:npc.description,...(npc.image?{image:npc.image}:{})}
  })
}
function draftStagingActor(definition,token){return (token.kind==='character'?definition.characters:token.kind==='enemy'?definition.bestiary:token.kind==='npc'?definition.npcs:token.kind==='ally'?definition.allies:[])?.find(actor=>actor.id===token.refId)}
function createCampaignStaging(input,definition) {
  if(!Array.isArray(input))throw Error('Préparation des cartes invalide')
  const maps=new Set(),ids=new Set()
  return input.map(board=>{
    if(!board||!definition.locations?.some(place=>place.id===board.locationId)||maps.has(board.locationId)||!Array.isArray(board.tokens)||board.tokens.length>200)throw Error('Carte de préparation invalide (200 pions maximum)')
    maps.add(board.locationId)
    return {locationId:board.locationId,tokens:board.tokens.map(token=>{
      if(!token||typeof token.id!=='string'||!/^token-[a-z0-9-]+$/.test(token.id)||ids.has(token.id)||!['character','enemy','npc','ally'].includes(token.kind)||typeof token.refId!=='string'||!Number.isFinite(token.x)||!Number.isFinite(token.y)||token.x<0||token.x>100||token.y<0||token.y>100)throw Error('Position ou identifiant de pion invalide')
      ids.add(token.id);const actor=draftStagingActor(definition,token)
      if(!actor)throw Error('Un pion référence une fiche introuvable. Retirez ce pion avant de supprimer sa fiche.')
      if(token.label!==undefined&&(typeof token.label!=='string'||token.label.length>100))throw Error('Nom de pion invalide')
      if(token.kind==='enemy'&&(!actor.variants.includes(token.variant)||!Number.isSafeInteger(token.level)||token.level<actor.baseLevel||token.level>1000))throw Error('Un pion utilise une catégorie ou un niveau devenu indisponible. Modifiez-le sur sa carte.')
      return {id:token.id,kind:token.kind,refId:token.refId,x:token.x,y:token.y,...(token.label?{label:token.label}:{}),...(token.kind==='enemy'?{variant:token.variant,level:token.level}:{})}
    })}
  })
}
function setDraftBoard(definition,locationId,tokens){const list=definition.staging || [];return createCampaignDefinition({...definition,staging:list.some(board=>board.locationId===locationId)?list.map(board=>board.locationId===locationId?{locationId,tokens}:board):[...list,{locationId,tokens}]})}
function withoutDraftActorTokens(definition,kind,refId){return definition.staging===undefined?{}:{staging:definition.staging.map(board=>({...board,tokens:board.tokens.filter(token=>token.kind!==kind||token.refId!==refId)}))}}
function createCampaignMapGroups(input){
  if(!Array.isArray(input)||input.length>100)throw Error('Liste des onglets de cartes invalide (100 maximum)')
  const ids=new Set(),names=new Set()
  return input.map(group=>{if(!group||typeof group.id!=='string'||!/^region-[a-z0-9-]+$/.test(group.id)||ids.has(group.id)||typeof group.name!=='string'||!group.name.trim()||group.name.length>120||names.has(group.name.trim().toLocaleLowerCase('fr')))throw Error('Nom d’onglet absent ou déjà utilisé');ids.add(group.id);names.add(group.name.trim().toLocaleLowerCase('fr'));return {id:group.id,name:group.name.trim()}})
}
function setDraftMapGroup(definition,group){const list=definition.mapGroups || [];return createCampaignDefinition({...definition,mapGroups:list.some(item=>item.id===group.id)?list.map(item=>item.id===group.id?group:item):[...list,group]})}
function removeDraftMapGroup(definition,id){return createCampaignDefinition({...definition,mapGroups:(definition.mapGroups || []).filter(group=>group.id!==id),...(definition.locations?{locations:definition.locations.map(place=>{if(place.groupId!==id)return place;const {groupId,...rest}=place;return rest})}:{})})}
function draftMapHeroTokens(definition,locationId){
  const saved=definition.staging?.find(board=>board.locationId===locationId)?.tokens || []
  return definition.characters.map((actor,index)=>saved.find(token=>token.kind==='character'&&token.refId===actor.id) || {id:'token-auto-'+Array.from(locationId+'|'+actor.id).map(letter=>letter.codePointAt(0).toString(16).padStart(2,'0')).join(''),kind:'character',refId:actor.id,x:15+(index%4)*23,y:35+(Math.floor(index/4)%3)*22})
}
function createCampaignAudioTracks(input){
  if(!Array.isArray(input))throw Error('Bibliothèque de sons invalide')
  const ids=new Set()
  return input.map(track=>{
    if(!track||typeof track.id!=='string'||!/^sound-[a-z0-9-]+$/.test(track.id)||ids.has(track.id)||typeof track.name!=='string'||!track.name.trim()||track.name.length>120)throw Error('Nom ou identifiant de son invalide')
    ids.add(track.id)
    if(track.source==='builtin'){
      if(!isCampaignAssetPath(track.path,['mp3','wav','ogg','m4a'])||!track.path.startsWith('audio/'))throw Error('Chemin de son invalide')
      return {id:track.id,name:track.name.trim(),source:'builtin',path:track.path}
    }
    if(track.source!=='custom'||typeof track.sha256!=='string'||!/^[a-f0-9]{64}$/.test(track.sha256)||typeof track.fileName!=='string'||!track.fileName.trim()||track.fileName.length>255||!['audio/mpeg','audio/wav','audio/ogg','audio/mp4'].includes(track.mime)||!Number.isSafeInteger(track.bytes)||track.bytes<1||track.bytes>50*1024*1024)throw Error('Référence de son personnalisé invalide')
    return {id:track.id,name:track.name.trim(),source:'custom',sha256:track.sha256,fileName:track.fileName,mime:track.mime,bytes:track.bytes}
  })
}
function draftAudioTrackKey(track){return track.source==='custom'?'sha256:'+track.sha256:'asset:'+track.path}
function removeDraftAudioTrack(definition,id){return createCampaignDefinition({...definition,audioTracks:(definition.audioTracks || []).filter(track=>track.id!==id),...(definition.combatScenes?{combatScenes:definition.combatScenes.map(scene=>({...scene,...(scene.audioId===id?{audioId:''}:{}),...(scene.ceremonies?{ceremonies:Object.fromEntries(Object.entries(scene.ceremonies).map(([key,value])=>[key,value.sound===id?{...value,sound:'none'}:value]))}:{})}))}:{}),...(definition.locations?{locations:definition.locations.map(place=>{if(place.audioId!==id)return place;const {audioId,...rest}=place;return rest})}:{})})}
const CAMPAIGN_STATUS_MODIFIERS={maxHP:'PV maximum (%)',force:'Force (points)',charme:'Charme (points)',perspi:'Perspicacité (points)',chance:'Chance (points)',defense:'Défense (points)',damageDealt:'Dégâts infligés (%)',damageTaken:'Dégâts reçus (%)'}
function createCampaignStatusStep(step,definition){
  if(!['apply','remove'].includes(step.operation)||typeof step.effectId!=='string'||!/^effect-[a-z0-9-]+$/.test(step.effectId)||typeof step.label!=='string'||!step.label.trim()||step.label.length>120||!['blessing','curse'].includes(step.category)||!['allHeroes','selected','allEnemies'].includes(step.target)||!Array.isArray(step.characterIds)||new Set(step.characterIds).size!==step.characterIds.length||step.characterIds.some(id=>!definition.characters.some(actor=>actor.id===id))||(step.target==='selected'&&!step.characterIds.length))throw Error('Donnez un nom à l’effet et choisissez ses cibles.')
  const result={operation:step.operation,effectId:step.effectId,label:step.label.trim(),category:step.category,target:step.target,characterIds:step.target==='selected'?[...step.characterIds]:[]}
  if(step.operation==='apply'){
    if(!Object.hasOwn(CAMPAIGN_STATUS_MODIFIERS,step.modifier)||!Number.isFinite(step.value)||step.value===0||Math.abs(step.value)>1000000||(['maxHP','damageDealt','damageTaken'].includes(step.modifier)&&(step.value<(step.modifier==='maxHP'?-99:-100)||step.value>300))||!['untilRemoved','rounds'].includes(step.duration)||!Number.isSafeInteger(step.rounds)||step.rounds<1||step.rounds>100)throw Error('Réglages de bénédiction ou malédiction invalides. Pourcentages : −99 à +300 pour les PV maximum, −100 à +300 pour les dégâts.')
    Object.assign(result,{modifier:step.modifier,value:step.value,duration:step.duration,rounds:step.rounds})
  }
  return result
}
function recalculateCampaignStatusActor(input){
  const actor=copyCampaignContent(input),statuses=actor.statuses || [],sum=key=>statuses.filter(effect=>effect.modifier===key).reduce((total,effect)=>total+effect.value,0),base=actor.baseMaxHP ?? actor.maxHP
  actor.baseMaxHP=base;actor.statuses=statuses;actor.maxHP=Math.max(1,Math.round(base*(1+Math.max(-99,Math.min(300,sum('maxHP')))/100)*100)/100);actor.hp=Math.max(0,Math.min(actor.maxHP,actor.hp))
  actor.stats={...(actor.baseStats || actor.stats || {}),hp:actor.maxHP};for(const key of ['force','charme','perspi','chance','defense'])actor.stats[key]=Math.max(0,(actor.baseStats?.[key] || 0)+sum(key))
  actor.damageDealtPct=Math.max(-100,Math.min(300,sum('damageDealt')));actor.damageTakenPct=Math.max(-100,Math.min(300,sum('damageTaken')));return actor
}
function applyCampaignStatusToActor(input,step){const actor=copyCampaignContent(input);actor.statuses=(actor.statuses || []).filter(effect=>effect.effectId!==step.effectId);if(step.operation==='apply')actor.statuses.push({effectId:step.effectId,label:step.label,category:step.category,modifier:step.modifier,value:step.value,remaining:step.duration==='rounds'?step.rounds:null});return recalculateCampaignStatusActor(actor)}
function advanceCampaignActionRound(input){const state=copyCampaignContent(input),tick=actor=>recalculateCampaignStatusActor({...actor,statuses:(actor.statuses || []).map(effect=>effect.remaining===null?effect:{...effect,remaining:effect.remaining-1}).filter(effect=>effect.remaining===null||effect.remaining>0)});state.characters=Object.fromEntries(Object.entries(state.characters).map(([id,actor])=>[id,tick(actor)]));if(state.combat?.active)state.combat.enemies=state.combat.enemies.map(tick);state.round=(state.round || 0)+1;return state}
function resolveCampaignActionDamage(source,target,base){if(!Number.isFinite(base)||base<0)throw Error('Dégâts de base invalides.');return Math.round(base*(1+(source?.damageDealtPct || 0)/100)*(1+(target?.damageTakenPct || 0)/100)*100)/100}
const CAMPAIGN_COMBAT_SCENE_KINDS={normal:'Combat classique',boss:'Boss',worldBoss:'World boss'}
function createCampaignCombatScenes(input,definition){
  if(!Array.isArray(input)||input.length>100)throw Error('100 scènes de combat maximum.')
  const ids=new Set();return input.map(scene=>{
    if(!scene||typeof scene.id!=='string'||!/^scene-[a-z0-9-]+$/.test(scene.id)||ids.has(scene.id)||typeof scene.name!=='string'||!scene.name.trim()||scene.name.length>120||!Object.hasOwn(CAMPAIGN_COMBAT_SCENE_KINDS,scene.kind)||typeof scene.introduction!=='string'||scene.introduction.length>5000||typeof scene.audioId!=='string'||scene.audioId&&!definition.audioTracks?.some(track=>track.id===scene.audioId))throw Error('Donnez un nom et une catégorie à la scène, puis choisissez un son existant.')
    ids.add(scene.id);const result={id:scene.id,name:scene.name.trim(),kind:scene.kind,audioId:scene.audioId,introduction:scene.introduction}
    for(const key of ['background','portrait'])if(scene[key]!==undefined){if(typeof scene[key]!=='string'||scene[key].length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(scene[key]))throw Error('Image de scène invalide ou trop volumineuse.');result[key]=scene[key]}
    if(scene.ceremonies!==undefined){if(!scene.ceremonies||typeof scene.ceremonies!=='object'||Array.isArray(scene.ceremonies))throw Error('Présentations de combat invalides.');result.ceremonies={};for(const key of ['start','victory','defeat'])if(scene.ceremonies[key]!==undefined){const entry=scene.ceremonies[key];if(!entry||typeof entry.text!=='string'||entry.text.length>500||typeof entry.sound!=='string'||!['original','none'].includes(entry.sound)&&!definition.audioTracks?.some(track=>track.id===entry.sound))throw Error('Texte ou son de présentation invalide.');result.ceremonies[key]={text:entry.text,sound:entry.sound}}}
    if(scene.rules!==undefined){const r=scene.rules;if(!r||!['dice','stats'].includes(r.initiative)||typeof r.specialOnce!=='boolean'||!Number.isFinite(r.criticalMultiplier)||r.criticalMultiplier<1||r.criticalMultiplier>3)throw Error('Règles de combat invalides.');result.rules={initiative:r.initiative,specialOnce:r.specialOnce,criticalMultiplier:r.criticalMultiplier}}
    return result
  })
}
// Opt-in progression for authored campaigns; historical definitions remain unchanged.
const DRAFT_PROGRESSION_STATS=['force','charme','perspi','chance','defense']
function defaultDraftProgression(){return {mode:'prophecy',every:1,all:1,main:2,hp:8,xpStep:20,matchEnemies:true,levels:[]}}
function createCampaignProgression(value){
  if(!value||!['prophecy','points','percent','custom'].includes(value.mode))throw Error('Choisissez un modèle de progression.')
  const result={...defaultDraftProgression(),...value};for(const [key,min,max]of [['every',1,1000],['all',0,10000],['main',0,10000],['hp',0,10000],['xpStep',1,1000000]])if(!Number.isSafeInteger(result[key])||result[key]<min||result[key]>max||(result.mode==='percent'&&['all','main','hp'].includes(key)&&result[key]>100))throw Error('Réglage de progression invalide : '+key)
  if(typeof result.matchEnemies!=='boolean'||!Array.isArray(result.levels)||result.levels.length>999)throw Error('Progression des ennemis ou liste des niveaux invalide.')
  const used=new Set();result.levels=result.levels.map(row=>{if(!Number.isSafeInteger(row.level)||row.level<2||row.level>1000||used.has(row.level))throw Error('Niveau personnalisé invalide ou dupliqué.');used.add(row.level);for(const key of ['xp','hp',...DRAFT_PROGRESSION_STATS])if(!Number.isSafeInteger(row[key])||row[key]<(key==='xp'?1:0)||row[key]>1000000)throw Error('Gains de niveau personnalisés invalides.');return Object.fromEntries(['level','xp','hp',...DRAFT_PROGRESSION_STATS].map(key=>[key,row[key]]))}).sort((a,b)=>a.level-b.level)
  return Object.fromEntries(['mode','every','all','main','hp','xpStep','matchEnemies','levels'].map(key=>[key,result[key]]))
}
function draftXpAtLevel(definition,level){const rules=definition.progression;if(!rules)return 10*level*(level-1);const rows=new Map(rules.levels.map(row=>[row.level,row]));let xp=0;for(let at=2;at<=level;at++)xp+=rules.mode==='custom'&&rows.has(at)?rows.get(at).xp:rules.xpStep*(at-1);return xp}
function draftLevelAtXp(definition,xp){if(!definition.progression)return Math.min(1000,Math.floor((1+Math.sqrt(1+xp*.4))/2));if(definition.progression.mode!=='custom')return Math.min(1000,Math.floor((1+Math.sqrt(1+8*xp/definition.progression.xpStep))/2));let low=1,high=1000;while(low<high){const mid=Math.ceil((low+high)/2);if(draftXpAtLevel(definition,mid)<=xp)low=mid;else high=mid-1}return low}
function draftUsesHeroProgression(definition){return !!definition.progression||definition.characters.some(actor=>actor.progression)}
function draftCharacterLevel(definition,character,state){return state?.progress?draftLevelAtXp(definition,state.progress.xp):character.startingLevel || 1}
function draftCharacterStatsAtLevel(definition,character,level){
  const base=character.stats || {force:10,charme:10,perspi:10,chance:10,defense:10,hp:100,poids:100},rules=character.progression || definition.progression;if(!rules)return {...base}
  let stats={...base};const main=character.mainStat || 'force',rows=new Map(rules.levels.map(row=>[row.level,row]))
  if(rules.mode==='prophecy'){const resolved=getPlayerStatsAtLevel(character.id,level,{base,main});return {...resolved,poids:base.poids+20*Math.floor(level/8)}}
  if(rules.mode==='custom'){for(let at=2;at<=level;at++){const row=rows.get(at);if(row)for(const key of ['hp',...DRAFT_PROGRESSION_STATS])stats[key]+=row[key]}}
  else{const steps=Math.floor((level-1)/rules.every);for(const key of DRAFT_PROGRESSION_STATS){const gain=rules.all+(key===main?rules.main:0);stats[key]=base[key]+(rules.mode==='percent'?base[key]*gain/100:gain)*steps}stats.hp=base.hp+(rules.mode==='percent'?base.hp*rules.hp/100:rules.hp)*steps}
  stats.poids=base.poids+20*Math.floor(level/8);return Object.fromEntries(Object.entries(stats).map(([key,value])=>[key,Math.min(1000000000,Math.max(key==='hp'?1:0,Math.round(value)))]))
}
function draftProgressionActor(definition,character,input,level=draftCharacterLevel(definition,character,input)){
  if(!definition.progression&&!character.progression)return input;const stats=draftCharacterStatsAtLevel(definition,character,level),beforeMax=input.maxHP,beforeHP=input.hp,next=recalculateCampaignStatusActor({...input,baseMaxHP:stats.hp,baseStats:stats});next.hp=beforeHP===0?0:Math.round(Math.max(0,next.maxHP-Math.max(0,beforeMax-beforeHP))*100)/100;return next
}
function draftPartyLevel(definition,state){const heroes=definition.characters.filter(actor=>actor.kind==='hero'&&state.characters[actor.id]?.hp>0);return Math.max(1,Math.round(heroes.reduce((sum,actor)=>sum+draftCharacterLevel(definition,actor,state.characters[actor.id]),0)/(heroes.length || 1)))}
const DRAFT_ENEMY_LEVEL_OFFSETS={weak:0,medium:1,high:3,boss:3,worldBoss:6}
function draftSuggestedEnemyLevel(definition,state,enemy,variant){return definition.progression?.matchEnemies?Math.max(enemy.baseLevel,Math.min(1000,draftPartyLevel(definition,state)+DRAFT_ENEMY_LEVEL_OFFSETS[variant])):enemy.baseLevel}
function draftMatchedEnemy(definition,enemy,variant,level){
  if(!definition.progression?.matchEnemies)return resolveDraftEnemy(enemy,variant,level)
  if(!Number.isSafeInteger(level)||level<enemy.baseLevel||level>1000)throw Error('Choisissez un niveau entre le niveau de référence et 1 000.')
  const heroes=definition.characters.filter(actor=>actor.kind==='hero'),mean=(at,kind)=>heroes.reduce((sum,actor)=>{const stats=draftCharacterStatsAtLevel(definition,actor,at);if(kind==='hp')return sum+stats.hp;const abilities=(actor.abilities || []).filter(a=>a.kind==='normal'&&a.type==='damage');return sum+(abilities.length?abilities.reduce((power,original)=>{const ability=resolveCampaignAbilityLevel(original,at);return power+(ability.powerMin+ability.powerMax)/2+(stats[ability.stat] || 0)/5},0)/abilities.length:8+(stats[actor.mainStat || 'force'] || 0)/5)},0)/(heroes.length || 1)
  const hpRatio=mean(level,'hp')/Math.max(1,mean(enemy.baseLevel,'hp')),powerRatio=mean(level,'power')/Math.max(1,mean(enemy.baseLevel,'power')),base=resolveDraftEnemy(enemy,variant,enemy.baseLevel),stats=Object.fromEntries(Object.entries(base.stats).map(([key,value])=>[key,Math.min(1000000000,Math.round(value*(key==='hp'?powerRatio:hpRatio)*100)/100)]))
  const abilities=base.abilities.map(original=>{const {growth,progression,...ability}=resolveCampaignAbilityLevel(original,level);return {...ability,powerMin:Math.min(1000000,Math.round(ability.powerMin*hpRatio)),powerMax:Math.min(1000000,Math.round(ability.powerMax*hpRatio))}});return {...base,stats,abilities}
}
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
const CAMPAIGN_GM_STEP_KINDS=['text','npc','image','sound','effect','clear','health','combat','status','imageMotion','reward']
const CAMPAIGN_GM_EFFECTS=['none','slash','projectile','fire','frost','lightning','heal','shield','smoke','swarm','beam','wave','explosion','mark']
function createCampaignGmActions(input,definition){
  if(!Array.isArray(input)||input.length>100)throw Error('100 boutons MJ maximum par campagne.')
  const ids=new Set()
  return input.map(action=>{
    if(!action||typeof action.id!=='string'||!/^event-[a-z0-9-]+$/.test(action.id)||ids.has(action.id)||typeof action.name!=='string'||!action.name.trim()||action.name.length>120)throw Error('Donnez un nom au bouton MJ (120 caractères maximum).')
    ids.add(action.id)
    for(const [key,max]of [['emoji',32],['group',60]])if(action[key]!==undefined&&(typeof action[key]!=='string'||action[key].length>max||/[\u0000-\u001f\u007f]/.test(action[key])))throw Error('Icône ou onglet de rangement invalide.')
    if(!Array.isArray(action.locationIds)||new Set(action.locationIds).size!==action.locationIds.length||action.locationIds.some(id=>!definition.locations?.some(place=>place.id===id)))throw Error('Carte de bouton MJ introuvable ou dupliquée.')
    if(!Array.isArray(action.steps)||action.steps.length<1||action.steps.length>30)throw Error('Ajoutez de 1 à 30 étapes à votre bouton.')
    return {id:action.id,name:action.name.trim(),...(action.emoji!==undefined?{emoji:action.emoji.trim()}:{}),...(action.group!==undefined?{group:action.group.trim()}:{}),locationIds:[...action.locationIds],steps:action.steps.map(step=>{
      if(!step||!CAMPAIGN_GM_STEP_KINDS.includes(step.kind)||!['manual','auto'].includes(step.advance)||!Number.isFinite(step.delay)||step.delay<.2||step.delay>30)throw Error('Étape MJ invalide : délai de 0,2 à 30 secondes.')
      const result={kind:step.kind,advance:['text','health','combat','status','reward'].includes(step.kind)?'manual':step.advance,delay:step.delay}
      if(step.kind==='imageMotion')result.animation=createCampaignImageAnimation(step.animation)
      if(step.kind==='text'){if(typeof step.text!=='string'||!step.text.trim()||step.text.length>5000)throw Error('Écrivez le texte de votre étape (5 000 caractères maximum).');result.text=step.text}
      if(step.kind==='npc'){if(!definition.npcs?.some(npc=>npc.id===step.npcId))throw Error('Un bouton MJ utilise un PNJ introuvable. Modifiez son étape avant de retirer le PNJ.');result.npcId=step.npcId}
      if(step.kind==='sound'){if(!definition.audioTracks?.some(track=>track.id===step.audioId))throw Error('Un bouton MJ utilise un son introuvable. Modifiez son étape avant de retirer ce son.');if(!Number.isInteger(step.volume)||step.volume<0||step.volume>100)throw Error('Volume de son invalide.');result.audioId=step.audioId;result.volume=step.volume}
      if(step.kind==='image'){if(typeof step.image!=='string'||step.image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(step.image))throw Error('Ajoutez une image à votre étape.');result.image=step.image}
      if(step.kind==='effect'){if(!CAMPAIGN_GM_EFFECTS.includes(step.effect)||typeof step.color!=='string'||!/^#[a-f0-9]{6}$/i.test(step.color)||![1,2,3].includes(step.intensity)||!Number.isFinite(step.duration)||step.duration<.2||step.duration>8||['darken','shake','flash'].some(key=>typeof step[key]!=='boolean'))throw Error('Réglages visuels invalides.');for(const key of ['effect','color','intensity','duration','darken','shake','flash'])result[key]=step[key]}
      if(step.kind==='health'){
        if(!['damage','heal'].includes(step.operation)||!['points','percentMax'].includes(step.unit)||!Number.isFinite(step.amount)||step.amount<=0||step.amount>(step.unit==='percentMax'?100:1000000)||!['allHeroes','selected','allEnemies'].includes(step.target))throw Error('Choisissez les cibles et un montant positif de PV (pourcentage maximum : 100).')
        if(!Array.isArray(step.characterIds)||new Set(step.characterIds).size!==step.characterIds.length||step.characterIds.some(id=>!definition.characters.some(actor=>actor.id===id))||(step.target==='selected'&&!step.characterIds.length))throw Error('Choisissez au moins un personnage existant pour cet effet de PV.')
        Object.assign(result,{operation:step.operation,unit:step.unit,amount:step.amount,target:step.target,characterIds:step.target==='selected'?[...step.characterIds]:[]})
      }
      if(step.kind==='combat'){
        if(step.sceneId!==undefined){if(!definition.combatScenes?.some(scene=>scene.id===step.sceneId))throw Error('Scène de combat introuvable. Modifiez la rencontre avant de retirer cette scène.');result.sceneId=step.sceneId}
        if(!Array.isArray(step.enemies)||!step.enemies.length||step.enemies.length>20)throw Error('Ajoutez au moins un ennemi à la rencontre (20 maximum).')
        let total=0;result.enemies=step.enemies.map(entry=>{const enemy=definition.bestiary?.find(item=>item.id===entry.enemyId);if(!enemy)throw Error('Un bouton utilise un ennemi introuvable. Modifiez sa rencontre avant de retirer cet ennemi.');resolveDraftEnemy(enemy,entry.variant,entry.level);if(!Number.isSafeInteger(entry.count)||entry.count<1||entry.count>20)throw Error('Nombre d’ennemis invalide (1 à 20).');total+=entry.count;if(entry.autoLevel!==undefined&&typeof entry.autoLevel!=='boolean')throw Error('Mode de niveau invalide');return {enemyId:entry.enemyId,variant:entry.variant,level:entry.level,count:entry.count,...(entry.autoLevel!==undefined?{autoLevel:entry.autoLevel}:{})}});if(total>20)throw Error('20 ennemis maximum par rencontre.')
      }
      if(step.kind==='reward')Object.assign(result,createCampaignRewardStep(step,definition))
      if(step.kind==='status')Object.assign(result,createCampaignStatusStep(step,definition))
      return result
    })}
  })
}
// Pure gameplay commands: caller owns the session and its persistence/permissions.
function createCampaignActionSession(definition){return {characters:Object.fromEntries(definition.characters.map(actor=>{const maxHP=actor.stats?.hp || 100;return [actor.id,draftProgressionActor(definition,actor,recalculateCampaignStatusActor({hp:maxHP,maxHP,baseMaxHP:maxHP,baseStats:actor.stats || {},statuses:[]}))]})),combat:null,applied:[],round:0}}
function reconcileCampaignActionSession(definition,state){const base=createCampaignActionSession(definition);return {...state,characters:Object.fromEntries(Object.entries(base.characters).map(([id,actor])=>{const previous=state.characters[id];if(!previous)return [id,actor];const character=definition.characters.find(c=>c.id===id);if(definition.progression||character.progression)return [id,draftProgressionActor(definition,character,previous,state.combat?.active&&state.combat.play?.manualHeroLevel?state.combat.play.heroLevel:undefined)];const updated=recalculateCampaignStatusActor({...previous,baseMaxHP:actor.baseMaxHP,baseStats:actor.baseStats});if((previous.baseMaxHP ?? previous.maxHP)!==actor.baseMaxHP)updated.hp=previous.hp===0?0:Math.max(0,updated.maxHP-Math.max(0,previous.maxHP-previous.hp));return [id,draftProgressionActor(definition,definition.characters.find(c=>c.id===id),updated,state.combat?.active&&state.combat.play?.manualHeroLevel?state.combat.play.heroLevel:undefined)]}))}}
function applyCampaignGameplayStep(definition,input,step,eventId){
  if(typeof eventId!=='string'||!eventId||eventId.length>200)throw Error('Identifiant d’exécution invalide.')
  if(input.applied.includes(eventId))return {state:input,changes:[],duplicate:true}
  const checked=createCampaignGmActions([{id:'event-command',name:'Commande',locationIds:[],steps:[step]}],definition)[0].steps[0]
  if(!['health','combat','status','reward'].includes(checked.kind))throw Error('Cette étape ne modifie pas le jeu.')
  const state=copyCampaignContent(reconcileCampaignActionSession(definition,input)),changes=[]
  if(checked.kind==='combat'){
    if(state.combat?.active)throw Error('Un combat est déjà en cours. Terminez-le avant de déclencher une nouvelle rencontre.')
    const participants=definition.characters.filter(actor=>state.characters[actor.id].hp>0).map(actor=>actor.id)
    if(!participants.some(id=>definition.characters.find(actor=>actor.id===id).kind==='hero'))throw Error('Aucun héros ne peut commencer ce combat : leurs PV sont à zéro.')
    const enemies=[];for(const entry of checked.enemies){const base=definition.bestiary.find(enemy=>enemy.id===entry.enemyId),level=definition.progression?.matchEnemies&&entry.autoLevel?draftSuggestedEnemyLevel(definition,state,base,entry.variant):entry.level,resolved=draftMatchedEnemy(definition,base,entry.variant,level);for(let i=0;i<entry.count;i++)enemies.push({id:eventId+'-enemy-'+enemies.length,enemyId:base.id,name:base.name,variant:entry.variant,level,hp:resolved.stats.hp,maxHP:resolved.stats.hp,baseMaxHP:resolved.stats.hp,baseStats:resolved.stats,statuses:[],stats:resolved.stats,abilities:resolved.abilities})}
    state.combat={active:true,participants,enemies,...(checked.sceneId?{sceneId:checked.sceneId}:{})};changes.push({kind:'combat',count:enemies.length})
  }else if(checked.kind==='reward'){applyCampaignReward(definition,state,checked,changes)}else{
    let targets;if(checked.target==='allEnemies'){if(!state.combat?.active||!state.combat.enemies.length)throw Error('Aucun ennemi en combat à cibler.');targets=state.combat.enemies.map(enemy=>({actor:enemy,id:enemy.id,name:enemy.name}))}
    else targets=definition.characters.filter(actor=>checked.target==='allHeroes'?actor.kind==='hero':checked.characterIds.includes(actor.id)).map(actor=>({actor:state.characters[actor.id],id:actor.id,name:actor.name}))
    for(const target of targets){if(checked.kind==='status'){const updated=applyCampaignStatusToActor(target.actor,checked);if(checked.target==='allEnemies'){const index=state.combat.enemies.findIndex(actor=>actor.id===target.id);state.combat.enemies[index]=updated}else state.characters[target.id]=updated;changes.push({kind:'status',name:target.name,label:checked.label,operation:checked.operation});continue}const before=target.actor.hp,amount=checked.unit==='percentMax'?Math.round(target.actor.maxHP*checked.amount)/100:checked.amount;target.actor.hp=Math.round(Math.max(0,Math.min(target.actor.maxHP,before+(checked.operation==='heal'?amount:-amount)))*100)/100;changes.push({kind:'health',id:target.id,name:target.name,before,after:target.actor.hp,maxHP:target.actor.maxHP})}
  }
  state.applied=[...state.applied,eventId].slice(-1000);return {state,changes,duplicate:false}
}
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
// Description de contenu uniquement : ni connexion, ni écriture de partie.
function createCampaignDefinition(input) {
  if (!input || input.schemaVersion !== 1) throw Error("Version de campagne inconnue")
  if (typeof input.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.id)) throw Error("Identifiant de campagne invalide")
  if (typeof input.title !== "string" || !input.title.trim()) throw Error("Titre de campagne absent")
  if (input.description !== undefined && (typeof input.description !== "string" || input.description.length > 5000)) throw Error("Description invalide (5 000 caractères maximum)")
  if (!Array.isArray(input.characters) || !input.characters.length) throw Error("Personnages de campagne absents")
  const ids = new Set()
  const locations={}
  if(input.progression!==undefined)locations.progression=createCampaignProgression(input.progression)
  if(input.audioTracks!==undefined)locations.audioTracks=createCampaignAudioTracks(input.audioTracks)
  if(input.mapGroups!==undefined)locations.mapGroups=createCampaignMapGroups(input.mapGroups)
  if(input.locations!==undefined){
    if(!Array.isArray(input.locations)||input.locations.length>200)throw Error('Liste des lieux invalide (200 maximum)')
    const locationIds=new Set()
    locations.locations=input.locations.map(place=>{
      if(!place||typeof place.id!=='string'||!/^lieu-[a-z0-9-]+$/.test(place.id)||locationIds.has(place.id))throw Error('Identifiant de lieu invalide ou dupliqué')
      locationIds.add(place.id)
      if(typeof place.name!=='string'||!place.name.trim()||place.name.length>120)throw Error('Nom de lieu invalide')
      if(!['region','city','village','wilderness','dungeon','building','other'].includes(place.type))throw Error('Type de lieu invalide')
      for(const key of ['description','gmNotes'])if(typeof place[key]!=='string'||place[key].length>5000)throw Error('Texte de lieu invalide (5 000 caractères maximum)')
      if(place.groupId!==undefined&&!locations.mapGroups?.some(group=>group.id===place.groupId))throw Error('Onglet de carte introuvable')
      if(place.audioId!==undefined&&!locations.audioTracks?.some(track=>track.id===place.audioId))throw Error('Son de carte introuvable')
      if(place.background!==undefined&&(typeof place.background!=='string'||place.background.length>1200000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(place.background)))throw Error('Image de fond invalide ou trop volumineuse')
      return {id:place.id,name:place.name,type:place.type,description:place.description,gmNotes:place.gmNotes,...(place.audioId!==undefined?{audioId:place.audioId}:{}),...(place.groupId!==undefined?{groupId:place.groupId}:{}),...(place.background!==undefined?{background:place.background}:{})}
    })
  }
  const characters = input.characters.map(character => {
    if (!character || typeof character.id !== "string" || !/^[a-z][a-z0-9_-]*$/.test(character.id) || ["constructor", "prototype", "__proto__", "mob", "mob2", "mob3"].includes(character.id) || ids.has(character.id)) throw Error("Identifiant de personnage invalide ou dupliqué")
    ids.add(character.id)
    if (typeof character.name !== "string" || !character.name.trim()) throw Error("Nom de personnage absent")
    if (!["hero", "companion"].includes(character.kind)) throw Error("Type de personnage inconnu")
    if (typeof character.portrait !== "string" || /[:\\]/.test(character.portrait) || character.portrait.startsWith("/") || character.portrait.split("/").some(part => !part || part === "." || part === "..") || !/\.(png|jpe?g|webp|svg)$/i.test(character.portrait)) throw Error("Portrait de personnage invalide")
    const build={}
    if(character.startingLevel!==undefined){if(!Number.isSafeInteger(character.startingLevel)||character.startingLevel<1||character.startingLevel>1000)throw Error("Niveau de départ invalide");build.startingLevel=character.startingLevel}
    if(character.progression!==undefined)build.progression=createCampaignProgression(character.progression)
    if(character.abilities!==undefined)build.abilities=createCampaignAbilities(character.abilities)
    for (const key of ['race','class','alignment']) if(character[key]!==undefined) {
      if(typeof character[key]!=='string'||character[key].length>100)throw Error('Identité de personnage invalide')
      build[key]=character[key]
    }
    if(character.customInfo!==undefined){
      if(!Array.isArray(character.customInfo)||character.customInfo.length>30||character.customInfo.some(item=>!item||typeof item.label!=='string'||!item.label.trim()||item.label.length>100||typeof item.value!=='string'||item.value.length>2000))throw Error('Informations personnalisées invalides')
      build.customInfo=character.customInfo.map(item=>({label:item.label,value:item.value}))
    }
    if(character.appearance!==undefined){
      if(!character.appearance||typeof character.appearance!=='object'||Array.isArray(character.appearance))throw Error('Images de personnage invalides')
      build.appearance={}
      for(const key of ['portrait','fullBody'])if(character.appearance[key]!==undefined){
        const value=character.appearance[key]
        if(typeof value!=='string'||value.length>400000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value))throw Error('Image de personnage invalide ou trop volumineuse')
        build.appearance[key]=value
      }
    }
    if(character.stats!==undefined){
      const stats=copyCampaignContent(character.stats)
      if(!stats||typeof stats!=="object"||Array.isArray(stats)||["force","charme","perspi","chance","defense","hp","poids"].some(key=>!Number.isFinite(stats[key])||stats[key]<0)||stats.hp<=0)throw Error("Statistiques de personnage invalides")
      build.stats=Object.fromEntries(["force","charme","perspi","chance","defense","hp","poids"].map(key=>[key,stats[key]]))
    }
    if(character.mainStat!==undefined){if(!["force","charme","perspi","chance","defense"].includes(character.mainStat))throw Error("Statistique principale invalide");build.mainStat=character.mainStat}
    if(character.stats!==undefined&&character.mainStat===undefined)throw Error("Statistique principale absente")
    return {...build,id:character.id, name:character.name, kind:character.kind, portrait:character.portrait, ...(character.kind === "companion" ? {owner:character.owner} : {})}
  })
  const heroes = new Set(characters.filter(character => character.kind === "hero").map(character => character.id))
  if (!heroes.size) throw Error("La campagne doit définir un héros")
  for (const character of characters) if (character.kind === "companion" && !heroes.has(character.owner)) throw Error("Le compagnon doit appartenir à un héros de la campagne")
  if(input.ruleSet!==undefined&&(typeof input.ruleSet!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.ruleSet)))throw Error("Identifiant de règles invalide")
  const content={...(input.story!==undefined?{story:createCampaignStory(input.story,characters)}:{}), ...(input.ruleSet!==undefined?{ruleSet:input.ruleSet}:{}),...(input.attacks!==undefined?{attacks:createCampaignAttacks(input.attacks, characters)}:{}), ...(input.items!==undefined?{items:createCampaignItems(input.items)}:{}), ...(input.allies!==undefined?{allies:createCampaignAllies(input.allies)}:{})}
  const catalogs={...(input.bestiary!==undefined?{bestiary:createCampaignBestiary(input.bestiary)}:{}),...(input.world!==undefined?{world:createCampaignWorld(input.world)}:{}), ...(input.enemies!==undefined?{enemies:createCampaignEnemies(input.enemies)}:{})}
  const definition={schemaVersion:1, id:input.id, title:input.title, ...(input.description !== undefined ? {description:input.description} : {}), ...catalogs, ...content, ...locations, characters:Object.freeze(characters.map(character => Object.freeze(character)))}
  if(input.npcs!==undefined)definition.npcs=createCampaignNpcs(input.npcs,definition.locations)
  if(input.combatScenes!==undefined)definition.combatScenes=createCampaignCombatScenes(input.combatScenes,definition)
  if(input.gmActions!==undefined)definition.gmActions=createCampaignGmActions(input.gmActions,definition)
  if(input.staging!==undefined)definition.staging=createCampaignStaging(input.staging,definition)
  if(input.preparationNotes!==undefined){if(typeof input.preparationNotes!=='string'||input.preparationNotes.length>20000)throw Error('Notes de préparation trop longues (20 000 caractères maximum)');definition.preparationNotes=input.preparationNotes}
  return Object.freeze(definition)
}
// Draft exchange only: references media, does not bundle assets or save a played session.
const CAMPAIGN_DRAFT_MAX_BYTES=8*1024*1024
function campaignDraftUtf8Bytes(text){
  let bytes=0
  for(let index=0;index<text.length;index++){
    const code=text.charCodeAt(index)
    if(code<0x80)bytes++
    else if(code<0x800)bytes+=2
    else if(code>=0xd800&&code<=0xdbff&&text.charCodeAt(index+1)>=0xdc00&&text.charCodeAt(index+1)<=0xdfff){bytes+=4;index++}
    else bytes+=3
  }
  return bytes
}
function exportCampaignDraft(definition) {
  const content=createCampaignDefinition(definition)
  const actors=[...content.characters,...(content.bestiary || [])]
  const embedded=actors.some(character=>Object.keys(character.appearance || {}).length)
  const media=content.combatScenes?.some(scene=>scene.background||scene.portrait)||content.gmActions?.some(action=>action.steps.some(step=>step.kind==='image'||step.kind==='imageMotion'))||content.npcs?.some(npc=>npc.image)||content.locations?.some(place=>place.background)||actors.some(c=>c.abilities?.some(a=>a.visual.image||a.visual.animation||a.visual.sequence&&Object.keys(CAMPAIGN_SEQUENCE_PHASES).some(key=>a.visual.sequence[key].images.length)))?"references-and-images":embedded?"references-and-portraits":"references"
  const text=JSON.stringify({format:"rpg-campaign-draft",version:1,media,definition:content},null,2)
  if(text.length>CAMPAIGN_DRAFT_MAX_BYTES||campaignDraftUtf8Bytes(text)>CAMPAIGN_DRAFT_MAX_BYTES)throw Error("Brouillon trop volumineux (8 Mo maximum, images incluses). Réduisez les images pour pouvoir l’exporter.")
  return text
}
function importCampaignDraft(text) {
  if(typeof text!=="string" || text.length>CAMPAIGN_DRAFT_MAX_BYTES||campaignDraftUtf8Bytes(text)>CAMPAIGN_DRAFT_MAX_BYTES) throw Error("Fichier de brouillon invalide ou trop volumineux (8 Mo maximum)")
  let packet
  try{packet=JSON.parse(text)}catch(error){throw Error("Le brouillon ne contient pas un JSON valide")}
  if(!packet || packet.format!=="rpg-campaign-draft" || packet.version!==1 || !["references","references-and-portraits","references-and-images"].includes(packet.media))throw Error("Format ou version de brouillon non pris en charge")
  return createCampaignDefinition(packet.definition)
}
const CAMPAIGN_BASE_STATS = {
  greg: { force:6, charme:4, perspi:4, chance:4, defense:5, hp:120, poids:100 },
  ju:   { force:3, charme:7, perspi:6, chance:5, defense:4, hp:100, poids:100 },
  elo:  { force:4, charme:7, perspi:5, chance:5, defense:4, hp:110, poids:100 },
  bibi: { force:5, charme:4, perspi:4, chance:6, defense:4, hp:110, poids:100 }
}

const CAMPAIGN_MAIN_STATS = { greg:"force", ju:"charme", elo:"charme", bibi:"chance" }

const allStats = ["force","charme","perspi","chance","defense"]

function getMaxCarryWeight(playerId, level = 1) {
  const value=Number(level),lvl=Number.isFinite(value)?Math.max(1,Math.floor(value)):1
  return 100+20*Math.floor(lvl/8)
}

function _getLevelUpGains(lvl) {
  if      (lvl <= 2)  return { main:2, secCount:1, secAmt:1, hp:8  }
  else if (lvl <= 3)  return { main:2, secCount:2, secAmt:1, hp:10 }
  else if (lvl <= 4)  return { main:3, secCount:2, secAmt:1, hp:10 }
  else if (lvl <= 5)  return { main:3, secCount:2, secAmt:2, hp:12 }
  else if (lvl <= 8)  return { main:3, secCount:2, secAmt:2, hp:14 }
  else if (lvl <= 12) return { main:4, secCount:2, secAmt:2, hp:16 }
  else                return { main:5, secCount:2, secAmt:3, hp:18 }
}

function getPlayerStatsAtLevel(playerId, level, build = null) {
  const base = build?.base || playerBaseStats[playerId]
  const main = build?.main || playerMainStat[playerId]
  if (!base) return null
  const stats = {}
  allStats.forEach(s => { stats[s] = base[s] })
  let hp = base.hp

  for (let lvl = 2; lvl <= level; lvl++) {
    const g = _getLevelUpGains(lvl)
    stats[main] += g.main
    hp += g.hp
    // Stats secondaires — réparties déterministement mais variées
    const others = allStats.filter(s => s !== main)
    const chosen = []
    for (let i = 0; i < g.secCount; i++) {
      const seed = playerId.charCodeAt(0) + lvl * 7 + i * 31
      let idx = seed % others.length
      // Éviter de choisir deux fois la même stat au même niveau
      while (chosen.includes(idx)) idx = (idx + 1) % others.length
      chosen.push(idx)
      stats[others[idx]] += g.secAmt
    }
  }
  stats.hp    = hp
  stats.poids = getMaxCarryWeight(playerId, level)
  return stats
}

function xpForLevel(lvl) {
  let total = 0
  for (let i = 1; i < lvl; i++) total += i * 20
  return total
}

/* ========================= */
/* STATS MOBS                */
/* ========================= */

const CAMPAIGN_ENEMY_STATS = {
  gobelins:          { tier:"weak",   baseHP:20  },
  loup:              { tier:"weak",   baseHP:48  },
  draugr:            { tier:"weak",   baseHP:56  },
  fantome:           { tier:"weak",   baseHP:20  },
  vampire:           { tier:"weak",   baseHP:32  },
  witch:             { tier:"weak",   baseHP:24  },
  garde:             { tier:"weak",   baseHP:56  },
  bandit:            { tier:"weak",   baseHP:24  },
  ogre:              { tier:"medium", baseHP:48  },
  dragon:            { tier:"medium", baseHP:70  },
  liquorice:         { tier:"medium", baseHP:56  },
  valkyrie:          { tier:"medium", baseHP:60  },
  golem:             { tier:"high",   baseHP:100 },
  pretre:            { tier:"high",   baseHP:80  },
  balraug:           { tier:"boss",   baseHP:180 },
  fenrir:            { tier:"high",   baseHP:100 },
  jormungand:        { tier:"boss",   baseHP:360 },
  kraken:            { tier:"boss",   baseHP:390 },
  nhiddog:           { tier:"boss",   baseHP:330 },
  roi:               { tier:"boss",   baseHP:450 },
  chnaw:             { tier:"high",   baseHP:90  },
  tavernier:         { tier:"weak",   baseHP:20  },
  soulard:           { tier:"weak",   baseHP:16  },
  serveuse:          { tier:"weak",   baseHP:18  },
  marchand:          { tier:"weak",   baseHP:44  },
  forgeron:          { tier:"medium", baseHP:60  },
  forgeron1:         { tier:"medium", baseHP:56  },
  voyantepnj:        { tier:"medium", baseHP:44  },
  "garde baldur":    { tier:"medium", baseHP:32  },
  "child baldur":    { tier:"weak",   baseHP:15  },
  pnj1:              { tier:"weak",   baseHP:24  },
  pnj2:              { tier:"weak",   baseHP:24  },
  oldmessager:       { tier:"weak",   baseHP:20  },
  maire:             { tier:"high",   baseHP:90  },
  generalmelenchon:  { tier:"high",   baseHP:120 },
  "jarl baldur":     { tier:"high",   baseHP:55  },
  marchand2:         { tier:"weak",   baseHP:22  },
  gardedunord:       { tier:"medium", baseHP:60  },
  garde2:            { tier:"medium", baseHP:56  },
  conseillerroinord: { tier:"high",   baseHP:90  },
  intendantbrume:    { tier:"high",   baseHP:100 },
  zombie:            { tier:"high",   baseHP:120 },
  zombie2:           { tier:"high",   baseHP:110 },
  troll:             { tier:"medium", baseHP:80  },
  cyclope:           { tier:"medium", baseHP:85  },
  serpentgeant:      { tier:"high",   baseHP:130 },
  hydre:             { tier:"boss",   baseHP:450 },
  basilic:           { tier:"boss",   baseHP:400 },
  odin:              { tier:"boss",   baseHP:600 },
  thor:              { tier:"boss",   baseHP:550 },
  freya:             { tier:"boss",   baseHP:480 },
  heimdall:          { tier:"boss",   baseHP:520 },
  "ELO PION":        { tier:"weak",   baseHP:28  },
  "ju pion":         { tier:"weak",   baseHP:28  },
  "greg pion":       { tier:"weak",   baseHP:32  }
}

/* ========================= */
/* ATTAQUES JOUEURS          */
/* ========================= */

const CAMPAIGN_HERO_ATTACKS = {
  greg: [
    { name:"Chat Bite (CaC)",      type:"Mêlée",    dice:12, stat:"Force",        effect:"Morsure brutale",                                             crit:"Dégâts x2" },
    { name:"Le Bibi",              type:"Spécial",  dice:20, stat:"Chance",       effect:"Bibi attaque avec rage",                                      crit:"Bonus allié de +2 dégâts pendant 3 rounds" },
    { name:"I know Frank (si arc)",type:"Distance", dice:12, stat:"Perspicacité", effect:"Tir précis arc",                                              crit:"Dégâts x2 et saignement, -1 HP pendant 2 tours" }
  ],
  ju: [
    {name:"French cancan",type:"Mêlée",dice:12,stat:"Force",pikaKind:"cancan",effect:"Contact obligatoire. Coups selon le jet ; dégâts fondés sur la Force et le niveau.",crit:"4 coups de pied",condition:"À 180 ou moins de la cible"},
    {name:"Je suis une fille",type:"Charme",dice:12,stat:"Charme",pikaKind:"hypnosis",effect:"Hypnose 1 tour complet. Recharge : 3 tours. Faible/normal : sauf échec critique ; fort : 7+ ; boss : 10+ ; world boss : critique uniquement.",crit:"Hypnose pendant 2 tours complets"},
    {name:"Rire KRRKRR",type:"Sort à distance",dice:12,stat:"Charme",pikaKind:"laugh",effect:"Ce rire est tellement bizarre que l’ennemi en reste sans voix. Dégâts à distance fondés sur le Charme et le niveau.",crit:"Ricochet à 50 % sur une autre cible ; si elle est seule, +50 % de dégâts."}
  ],
  elo: [
    { name:"Mains magiques",                  type:"Soin",      dice:12, stat:"Defense", effect:"Restaure HP à soi ou allié",                                                     crit:"Pv restaurés x2" },
    { name:"Je vais te raconter une histoire",type:"Sort",      dice:12, stat:"Charme",  effect:"invoque les forces de la nature. Bonus de dégâts en forêt ou mine",                crit:"L'ennemi est empoisonné, -2 hp pendant 2 tours" },
    { name:"Je suis jet laguée",              type:"Invocation",dice:12, stat:"Chance",  effect:"John Pork frappe à son arrivée, encaisse les attaques à cible unique et donne un bonus D4 aux attaques d’Elo pendant 3 rounds",    crit:"Le familier devient fou, dégats x2 et attaque tous les mobs" }
  ]
}

const CAMPAIGN_HERO_SPECIALS = {
  greg: {
    name: "Crâne de Frank",
    type: "Spécial",
    dice: 20,
    stat: "Force",
    effect: "Exécution brutale sur cible affaiblie",
    crit: "Dégâts colossaux",
    fail: "Greg vacille et rate sa fenêtre d'exécution.",
    conditionText: "Cible à 40% HP ou moins",
    flavor: "Greg lâche toute retenue et termine le travail sans élégance.",
    icon: "slash_overlay.png",
    rule: "mob_below_forty",
    damageBonus: 1.95
  },
  ju: {
    name:"Endikaki",type:"Spécial",dice:20,stat:"Charme",pikaKind:"endikaki",effect:"Invoque Endikaki, une bombe vivante qui fonce sur la cible et explose.",crit:"Explosion renforcée : dégâts doublés",fail:"Endikaki explose sans toucher l’ennemi.",conditionText:"Un autre allié est à moins de 20 % de ses PV (un allié KO compte).",flavor:"Le vieux fou est parti !",icon:"endikaki-token.svg",rule:"ally_below_twenty",damageBonus:1.8
  },
  elo: {
    name: "C'est fou ce dont les humains sont capables",
    type: "Spécial",
    dice: 20,
    stat: "Charme",
    effect: "Déchaîne la nature et soigne le groupe quand il vacille",
    crit: "Soin du groupe renforcé",
    fail: "L'incantation se brise, mais un souffle d'espoir subsiste.",
    conditionText: "Un allié à 60% HP ou moins",
    flavor: "Elo appelle une histoire si vieille qu'elle mord encore.",
    icon: "rune_glow.png",
    rule: "ally_below_sixty",
    damageBonus: 1.7
  },
  bibi: {
    name: "Le zoomies final",
    type: "Spécial",
    dice: 20,
    stat: "Chance",
    effect: "Bibi déchaîne son chaos canin",
    crit: "Dégâts massifs",
    fail: "Bibi s'éparpille et ne trouve pas sa cible.",
    conditionText: "Greg à 20% HP ou moins",
    flavor: "Quand Bibi craque, tout le champ de bataille le sent.",
    icon: "fang.png",
    rule: "greg_below_twenty",
    damageBonus: 1.85
  }
}

/* ========================= */
/* ATTAQUES MOBS             */
/* ========================= */

const CAMPAIGN_ENEMY_ATTACKS = {
  weak: [
    { name:"Attaque",        icon:"⚔",  dmgMin:3,  dmgMax:8,  effect:null,    desc:"Frappe basique" }
  ],
  medium: [
    { name:"Frappe",         icon:"⚔",  dmgMin:5,  dmgMax:12, effect:null,    desc:"Attaque normale" },
    { name:"Assaut brutal",  icon:"💢", dmgMin:8,  dmgMax:18, effect:"stun",  desc:"Étourdit la cible" }
  ],
  high: [
    { name:"Coup puissant",    icon:"⚔",  dmgMin:10, dmgMax:20, effect:null,    desc:"Frappe puissante" },
    { name:"Attaque de zone",  icon:"🌀", dmgMin:6,  dmgMax:12, effect:"all",   desc:"Touche tous les joueurs" },
    { name:"Capacité spéciale",icon:"✨", dmgMin:12, dmgMax:25, effect:"curse", desc:"+1 malédiction" }
  ],
  boss: [
    { name:"Frappe dévastatrice",icon:"💥", dmgMin:20, dmgMax:40, effect:null,    desc:"Dégâts massifs" },
    { name:"Rugissement",        icon:"😤", dmgMin:8,  dmgMax:15, effect:"debuff",desc:"Force/Défense -2 pendant 2 tours" },
    { name:"Pouvoir ultime",     icon:"⚡", dmgMin:25, dmgMax:50, effect:"all",   desc:"Frappe TOUS les joueurs" }
  ]
}

const CAMPAIGN_ENEMY_ATTACK_OVERRIDES = {
  gobelins: [
    { name:"Coup de gourdin", icon:"🪵", dmgMin:4, dmgMax:9, effect:null, desc:"Un classique gobelin très mal élevé" },
    { name:"Jet de caillou", icon:"🪨", dmgMin:3, dmgMax:8, effect:null, desc:"Petit projectile, grand manque de respect" }
  ],
  loup: [
    { name:"Morsure", icon:"🦷", dmgMin:5, dmgMax:10, effect:null, desc:"Morsure rapide à la gorge" },
    { name:"Bond sauvage", icon:"🐾", dmgMin:4, dmgMax:9, effect:null, desc:"Le loup jaillit sans prévenir" }
  ],
  draugr: [
    { name:"Griffe funéraire", icon:"🪦", dmgMin:5, dmgMax:11, effect:null, desc:"Une main morte mais très motivée" },
    { name:"Souffle de caveau", icon:"💀", dmgMin:4, dmgMax:10, effect:"curse", desc:"Une haleine tombale qui colle à l'âme" }
  ],
  fantome: [
    { name:"Toucher glacé", icon:"👻", dmgMin:4, dmgMax:9, effect:null, desc:"Le froid vous traverse jusqu'à l'os" },
    { name:"Ricanement spectral", icon:"🌫", dmgMin:3, dmgMax:8, effect:null, desc:"Pas très douloureux, mais très mauvais pour le moral" }
  ],
  vampire: [
    { name:"Spider monkey", icon:"🕷", dmgMin:5, dmgMax:11, effect:null, desc:"Le vampire bondit avec une énergie très peu naturelle" },
    { name:"Glowing glass skin", icon:"✨", dmgMin:4, dmgMax:10, effect:"curse", desc:"Une beauté scintillante qui fait mal aux yeux et au reste" }
  ],
  witch: [
    { name:"No mourning", icon:"🧹", dmgMin:5, dmgMax:10, effect:"curse", desc:"La sorcière retire toute gravité à la situation, sauf les dégâts" },
    { name:"No good deed", icon:"✨", dmgMin:4, dmgMax:9, effect:null, desc:"Une bonne intention finit très mal pour la cible" }
  ],
  garde: [
    { name:"Coup de lance", icon:"🗡", dmgMin:5, dmgMax:10, effect:null, desc:"Propre, carré, réglementaire" },
    { name:"Charge au bouclier", icon:"🛡", dmgMin:4, dmgMax:9, effect:null, desc:"La garde avance, la cible recule" }
  ],
  bandit: [
    { name:"Coup sale", icon:"🔪", dmgMin:5, dmgMax:10, effect:null, desc:"Aucun honneur, un certain rendement" },
    { name:"Entaille de route", icon:"🪓", dmgMin:4, dmgMax:10, effect:null, desc:"Le péage est payable en hémoglobine" }
  ],
  ogre: [
    { name:"Couches d'onion", icon:"🧅", dmgMin:8, dmgMax:15, effect:null, desc:"L'ogre révèle de nouvelles couches de violence" },
    { name:"Fais ton RReeu", icon:"📣", dmgMin:7, dmgMax:14, effect:null, desc:"Un cri si lourd qu'il devient presque un coup" }
  ],
  dragon: [
    { name:"Morsure draconique", icon:"🐉", dmgMin:9, dmgMax:17, effect:null, desc:"Des dents premium" },
    { name:"Souffle de braise", icon:"🔥", dmgMin:8, dmgMax:15, effect:"all", desc:"Le feu règle plusieurs problèmes à la fois" }
  ],
  valkyrie: [
    { name:"Pique céleste", icon:"🪽", dmgMin:8, dmgMax:15, effect:null, desc:"Une attaque descendue d'en haut" },
    { name:"Entaille d'Asgard", icon:"⚔", dmgMin:7, dmgMax:14, effect:null, desc:"Le métal chante, la cible moins" }
  ],
  golem: [
    { name:"Poing de granite", icon:"🪨", dmgMin:10, dmgMax:18, effect:null, desc:"Une explication géologique très directe" },
    { name:"Onde de choc", icon:"💥", dmgMin:8, dmgMax:15, effect:"all", desc:"Le sol participe lui aussi" }
  ],
  pretre: [
    { name:"Sol do mi", icon:"📿", dmgMin:8, dmgMax:15, effect:"curse", desc:"Le prêtre attaque en gamme ascendante et en intensité douteuse" },
    { name:"À genoux", icon:"🕯", dmgMin:7, dmgMax:14, effect:null, desc:"L'ordre est bref, l'impact très concret" }
  ],
  fenrir: [
    { name:"Crocs du loup-monde", icon:"🐺", dmgMin:10, dmgMax:18, effect:null, desc:"La fin du monde, version morsure" },
    { name:"Déchirement du flanc", icon:"🌘", dmgMin:9, dmgMax:17, effect:null, desc:"Fenrir ouvre le combat comme un paquet cadeau" }
  ],
  zombie: [
    { name:"Claquement d'os", icon:"🧟", dmgMin:8, dmgMax:15, effect:null, desc:"Pas rapide, mais très appliqué" },
    { name:"Morsure moisie", icon:"☣", dmgMin:7, dmgMax:14, effect:"curse", desc:"Le goût reste. Longtemps." }
  ],
  zombie2: [
    { name:"Main de cave", icon:"🧟", dmgMin:8, dmgMax:14, effect:null, desc:"Une vieille habitude qui colle" },
    { name:"Morsure rance", icon:"☣", dmgMin:7, dmgMax:13, effect:"curse", desc:"Une attaque avec arrière-goût" }
  ],
  troll: [
    { name:"Patate de pont", icon:"👊", dmgMin:7, dmgMax:14, effect:null, desc:"Le troll gère les passages à sa manière" },
    { name:"Jet de gravats", icon:"🪵", dmgMin:6, dmgMax:13, effect:null, desc:"Le mobilier urbain n'est plus en sécurité" }
  ],
  cyclope: [
    { name:"Taloche monoculaire", icon:"👁", dmgMin:8, dmgMax:15, effect:null, desc:"Le cyclope vous a bien à l'œil" },
    { name:"Coup de massue", icon:"🪓", dmgMin:8, dmgMax:16, effect:null, desc:"Une discussion courte et convaincante" }
  ],
  serpentgeant: [
    { name:"Morsure constrictrice", icon:"🐍", dmgMin:9, dmgMax:17, effect:null, desc:"Ça serre et ça mord, combo classique" },
    { name:"Fouet d'écailles", icon:"🌀", dmgMin:8, dmgMax:15, effect:null, desc:"La queue fait très bien le travail" }
  ],
  balraug: [
    { name:"Fouet de feu", icon:"🔥", dmgMin:14, dmgMax:24, effect:null, desc:"Un fouet qui corrige jusqu'à l'âme" },
    { name:"Piétinement infernal", icon:"💥", dmgMin:12, dmgMax:22, effect:"all", desc:"Le sol se souvient du passage du Balraug" }
  ],
  jormungand: [
    { name:"Morsure du monde", icon:"🌊", dmgMin:15, dmgMax:26, effect:null, desc:"Le serpent-monde ferme la mâchoire sur l'horizon" },
    { name:"Vague corrosive", icon:"🫧", dmgMin:12, dmgMax:21, effect:"all", desc:"Toute la ligne prend la marée" }
  ],
  kraken: [
    { name:"Claquement de tentacule", icon:"🐙", dmgMin:14, dmgMax:24, effect:null, desc:"Le Kraken distribue des baffes maritimes" },
    { name:"Jet de maelstrom", icon:"🌊", dmgMin:12, dmgMax:20, effect:"all", desc:"Le combat devient très humide, très vite" }
  ],
  liquorice: [
    { name:"Entité démoniaque", icon:"🍬", dmgMin:7, dmgMax:13, effect:null, desc:"La réglisse assume enfin sa vraie nature cosmique" },
    { name:"Goût de cul", icon:"💀", dmgMin:6, dmgMax:12, effect:null, desc:"Le palais souffre, puis le reste du corps suit" }
  ],
  tavernier: [
    { name:"Baffe du comptoir", icon:"🍺", dmgMin:4, dmgMax:9, effect:null, desc:"Service compris, pourboire non inclus" },
    { name:"Coup de torchon", icon:"🧽", dmgMin:3, dmgMax:8, effect:null, desc:"Étonnamment humiliant" }
  ],
  soulard: [
    { name:"Moulinet ivre", icon:"🍷", dmgMin:3, dmgMax:7, effect:null, desc:"Trajectoire douteuse, impact réel" },
    { name:"Hoquet de guerre", icon:"💫", dmgMin:2, dmgMax:6, effect:null, desc:"Le souffle est une arme improvisée" }
  ],
  serveuse: [
    { name:"Revers de plateau", icon:"🍽", dmgMin:4, dmgMax:8, effect:null, desc:"Rapide, sec, professionnel" },
    { name:"Carafe expéditive", icon:"🥛", dmgMin:3, dmgMax:7, effect:null, desc:"Un service très mal orienté" }
  ],
  marchand: [
    { name:"Balance truquée", icon:"💰", dmgMin:4, dmgMax:9, effect:null, desc:"L'arnaque devient physique" },
    { name:"Contrat agressif", icon:"📜", dmgMin:4, dmgMax:8, effect:null, desc:"Les petites lignes frappent fort" }
  ],
  forgeron: [
    { name:"Marteau de forge", icon:"🔨", dmgMin:8, dmgMax:15, effect:null, desc:"Un outil devenu argument final" },
    { name:"Gerbe d'étincelles", icon:"⚒", dmgMin:6, dmgMax:12, effect:null, desc:"Le métal proteste en feu" }
  ],
  forgeron1: [
    { name:"Coup d'enclume", icon:"🔩", dmgMin:8, dmgMax:14, effect:null, desc:"Poids, précision, très peu de tendresse" },
    { name:"Scorie volante", icon:"✨", dmgMin:6, dmgMax:11, effect:null, desc:"Une petite pluie de forge" }
  ],
  voyantepnj: [
    { name:"Carte maudite", icon:"🃏", dmgMin:6, dmgMax:11, effect:"curse", desc:"La voyante tire votre pire version" },
    { name:"Prédiction acide", icon:"🔮", dmgMin:5, dmgMax:10, effect:null, desc:"L'avenir vous gifle avant l'heure" }
  ],
  "garde baldur": [
    { name:"Estoc nordique", icon:"🗡", dmgMin:6, dmgMax:12, effect:null, desc:"Le nord aime les choses simples" },
    { name:"Parade punitive", icon:"🛡", dmgMin:5, dmgMax:11, effect:null, desc:"Défense et mépris dans le même geste" }
  ],
  "child baldur": [
    { name:"Caillou héroïque", icon:"🪨", dmgMin:2, dmgMax:5, effect:null, desc:"Petit bras, grande conviction" },
    { name:"Coup de panique", icon:"💢", dmgMin:2, dmgMax:4, effect:null, desc:"Improvisé, mais sincère" }
  ],
  pnj1: [
    { name:"Poing de village", icon:"👊", dmgMin:4, dmgMax:8, effect:null, desc:"Rien de personnel, juste local" },
    { name:"Coup de botte", icon:"👢", dmgMin:3, dmgMax:7, effect:null, desc:"Un classique des places publiques" }
  ],
  pnj2: [
    { name:"Taloche civile", icon:"🖐", dmgMin:4, dmgMax:8, effect:null, desc:"Administration locale de la douleur" },
    { name:"Pichenette vexée", icon:"💢", dmgMin:3, dmgMax:6, effect:null, desc:"Le geste n'est pas grand, l'intention si" }
  ],
  oldmessager: [
    { name:"Coup de canne", icon:"🦯", dmgMin:3, dmgMax:7, effect:null, desc:"Le message était urgent, la canne aussi" },
    { name:"Avertissement sec", icon:"📯", dmgMin:3, dmgMax:6, effect:null, desc:"Un vieux ton qui claque" }
  ],
  maire: [
    { name:"Signature autoritaire", icon:"📜", dmgMin:8, dmgMax:15, effect:null, desc:"Le maire paraphe directement sur le visage" },
    { name:"Coup de marteau municipal", icon:"🏛", dmgMin:7, dmgMax:14, effect:null, desc:"Le conseil est levé, la cible aussi" }
  ],
  generalmelenchon: [
    { name:"Abattez la citadelle", icon:"📣", dmgMin:10, dmgMax:18, effect:null, desc:"L'ordre tombe avec la délicatesse d'un meeting sous tension" },
    { name:"Les frittes molles", icon:"🍟", dmgMin:9, dmgMax:17, effect:null, desc:"Une attaque politique d'une mollesse étonnamment létale" }
  ],
  "jarl baldur": [
    { name:"Commandement du jarl", icon:"👑", dmgMin:8, dmgMax:14, effect:null, desc:"Le statut social devient contondant" },
    { name:"Lame de salle longue", icon:"⚔", dmgMin:7, dmgMax:13, effect:null, desc:"Une attaque digne de la grande salle" }
  ],
  marchand2: [
    { name:"Remise brutale", icon:"🪙", dmgMin:4, dmgMax:8, effect:null, desc:"Un prix cassé, une arcade aussi" },
    { name:"Argument de comptoir", icon:"📦", dmgMin:4, dmgMax:8, effect:null, desc:"Le stock part vite, surtout à la tête" }
  ],
  gardedunord: [
    { name:"Coupe boréale", icon:"🗡", dmgMin:7, dmgMax:13, effect:null, desc:"Le froid affine le geste" },
    { name:"Charge de sentinelle", icon:"🛡", dmgMin:6, dmgMax:12, effect:null, desc:"Le rempart avance avec ses jambes" }
  ],
  garde2: [
    { name:"Taille de garnison", icon:"⚔", dmgMin:7, dmgMax:13, effect:null, desc:"Pas élégant, efficace" },
    { name:"Coup de pommeau", icon:"🪖", dmgMin:6, dmgMax:11, effect:null, desc:"Une méthode compacte et brutale" }
  ],
  conseillerroinord: [
    { name:"Conseil empoisonné", icon:"📘", dmgMin:8, dmgMax:15, effect:"curse", desc:"Un avis tranchant comme une dette" },
    { name:"Ordonnance glaciale", icon:"❄", dmgMin:7, dmgMax:13, effect:null, desc:"Le protocole fait très mal" }
  ],
  intendantbrume: [
    { name:"Taxe de brume", icon:"🌫", dmgMin:9, dmgMax:16, effect:null, desc:"Une retenue à la source, version vitale" },
    { name:"Décompte funeste", icon:"📚", dmgMin:8, dmgMax:14, effect:null, desc:"Les chiffres se referment comme une mâchoire" }
  ],
  hydre: [
    { name:"Morsure multiple", icon:"🐍", dmgMin:14, dmgMax:24, effect:null, desc:"Une tête suffit rarement" },
    { name:"Crachat venimeux", icon:"☣", dmgMin:12, dmgMax:20, effect:"all", desc:"La salle entière se fait arroser" }
  ],
  basilic: [
    { name:"Crocs minéraux", icon:"🗿", dmgMin:13, dmgMax:22, effect:null, desc:"Une pierre qui décide de mordre" },
    { name:"Reflet pétrifiant", icon:"👁", dmgMin:11, dmgMax:19, effect:null, desc:"Le regard reste collé longtemps après" }
  ],
  odin: [
    { name:"Lance du père de tout", icon:"🜂", dmgMin:16, dmgMax:27, effect:null, desc:"Gungnir a très peu de ratés" },
    { name:"Œil du savoir", icon:"👁", dmgMin:13, dmgMax:22, effect:"all", desc:"La révélation pique sur tout le groupe" }
  ],
  thor: [
    { name:"Impact de Mjolnir", icon:"⚡", dmgMin:16, dmgMax:28, effect:null, desc:"Thor argumente à coups de tonnerre" },
    { name:"Arc électrique", icon:"🌩", dmgMin:13, dmgMax:22, effect:"all", desc:"La foudre cherche des amis" }
  ],
  freya: [
    { name:"Rosée coupante", icon:"🌺", dmgMin:14, dmgMax:23, effect:null, desc:"Très beau, très douloureux" },
    { name:"Vol des vales", icon:"✨", dmgMin:12, dmgMax:20, effect:null, desc:"La grâce a pris des statistiques offensives" }
  ],
  heimdall: [
    { name:"Lame du veilleur", icon:"🌈", dmgMin:15, dmgMax:24, effect:null, desc:"Chaque coup sonne comme une alerte" },
    { name:"Signal d'alarme", icon:"📯", dmgMin:12, dmgMax:20, effect:"all", desc:"Impossible d'ignorer l'annonce" }
  ],
  roi: [
    { name:"Décret royal", icon:"👑", dmgMin:15, dmgMax:25, effect:null, desc:"Le souverain gouverne jusque dans les côtes" },
    { name:"Justice du trône", icon:"🏰", dmgMin:13, dmgMax:22, effect:"all", desc:"Le royaume frappe par ordonnance" }
  ],
  nhiddog: [
    { name:"Morsure des racines", icon:"🕳", dmgMin:14, dmgMax:24, effect:null, desc:"Le monde d'en dessous a de très bonnes dents" },
    { name:"Frappe souterraine", icon:"🌑", dmgMin:12, dmgMax:21, effect:"all", desc:"Ça remonte de très loin et très fort" }
  ],
  "elo pion": [
    { name:"Charge pionnière", icon:"♟", dmgMin:4, dmgMax:8, effect:null, desc:"Petit format, grande obstination" },
    { name:"Coup de diagonale", icon:"✨", dmgMin:3, dmgMax:7, effect:null, desc:"Presque élégant, pas vraiment" }
  ],
  "ju pion": [
    {name:"Pirouette piquante",icon:"💃",dmgMin:6,dmgMax:10,effect:null,desc:"Un pas de danse trompeur suivi d’un coup unique bien placé."},
    {name:"Couplet déroutant",icon:"🎵",dmgMin:4,dmgMax:8,effect:"debuff",desc:"Un refrain qui brouille les idées : dégâts et −2 en Force et Défense pendant 2 rounds, sans hypnose."}
  ],
  "greg pion": [
    { name:"Morsure de pion", icon:"♟", dmgMin:5, dmgMax:9, effect:null, desc:"Une agressivité disproportionnée" },
    { name:"Poussée brutale", icon:"💢", dmgMin:4, dmgMax:8, effect:null, desc:"L'avance est courte mais vexante" }
  ]
}

const mobSpecialAnimations = {
  bloodmoon: { accent:"#d14b6a", glow:"rgba(209,75,106,0.55)", bg:"radial-gradient(circle at center,rgba(90,0,20,0.92) 0%,rgba(20,0,8,0.98) 70%)" },
  howl:      { accent:"#89d1ff", glow:"rgba(90,170,255,0.52)", bg:"radial-gradient(circle at center,rgba(10,30,50,0.92) 0%,rgba(3,8,18,0.98) 72%)" },
  spectral:  { accent:"#c8f6ff", glow:"rgba(130,240,255,0.5)", bg:"radial-gradient(circle at center,rgba(8,42,46,0.94) 0%,rgba(2,10,12,0.98) 74%)" },
  venom:     { accent:"#8cff75", glow:"rgba(120,255,90,0.48)", bg:"radial-gradient(circle at center,rgba(18,56,8,0.92) 0%,rgba(6,14,4,0.98) 72%)" },
  arcane:    { accent:"#d7a8ff", glow:"rgba(181,120,255,0.55)", bg:"radial-gradient(circle at center,rgba(44,18,70,0.94) 0%,rgba(10,4,18,0.98) 72%)" },
  fire:      { accent:"#ff9b57", glow:"rgba(255,120,50,0.58)", bg:"radial-gradient(circle at center,rgba(82,20,0,0.94) 0%,rgba(18,4,0,0.98) 74%)" },
  storm:     { accent:"#9ad6ff", glow:"rgba(110,190,255,0.54)", bg:"radial-gradient(circle at center,rgba(16,34,76,0.94) 0%,rgba(4,8,18,0.98) 72%)" },
  stone:     { accent:"#d0c2a6", glow:"rgba(180,160,120,0.45)", bg:"radial-gradient(circle at center,rgba(48,38,22,0.94) 0%,rgba(14,10,6,0.98) 72%)" },
  abyss:     { accent:"#6ce2d9", glow:"rgba(50,220,210,0.5)", bg:"radial-gradient(circle at center,rgba(0,44,56,0.94) 0%,rgba(0,8,12,0.99) 74%)" },
  divine:    { accent:"#ffe08a", glow:"rgba(255,214,120,0.52)", bg:"radial-gradient(circle at center,rgba(90,62,12,0.94) 0%,rgba(20,12,2,0.98) 72%)" },
  royal:     { accent:"#ffcf7f", glow:"rgba(255,170,70,0.55)", bg:"radial-gradient(circle at center,rgba(80,28,8,0.94) 0%,rgba(20,4,0,0.98) 74%)" },
  tavern:    { accent:"#ffd9a0", glow:"rgba(255,210,150,0.45)", bg:"radial-gradient(circle at center,rgba(90,48,12,0.94) 0%,rgba(20,10,2,0.98) 74%)" }
}

const CAMPAIGN_ENEMY_SPECIALS = {
  gobelins: { name:"Les sournoiseries du gobelin", icon:"💣", dmgMin:7, dmgMax:12, effect:null, animation:"tavern", flavor:"Une pluie de bombes artisanales mal fabriquées, mais avec enthousiasme." },
  loup: { name:"Hurlement de meute", icon:"🐺", dmgMin:8, dmgMax:14, effect:null, animation:"howl", flavor:"Un hurlement glacial annonce la morsure coordonnée." },
  draugr: { name:"WHAAAAAA", icon:"🪦", dmgMin:10, dmgMax:17, effect:"curse", animation:"spectral", flavor:"Le draugr s'exprime dans la langue des Dieux." },
  fantome: { name:"Dance or die", icon:"👻", dmgMin:8, dmgMax:13, effect:null, animation:"spectral", flavor:"Le fantôme danse et son rythme est insoutenable." },
  vampire: { name:"La vie en oah oah", icon:"🩸", dmgMin:12, dmgMax:20, effect:"curse", animation:"bloodmoon", flavor:"Si si je vous promets que je suis une dangereuse créature." },
  witch: { name:"Défier la gravité", icon:"🧪", dmgMin:11, dmgMax:18, effect:"curse", animation:"arcane", flavor:"Regardez à l'Ouest.", },
  garde: { name:"J'ai pris une flèche dans le genou", icon:"🛡", dmgMin:10, dmgMax:16, effect:null, animation:"stone", flavor:"Le garde raconte son histoire et la pitié vous envahie." },
  bandit: { name:"Tres tres vilain", icon:"🪓", dmgMin:8, dmgMax:15, effect:null, animation:"tavern", flavor:"Un coup bas, mal annoncé, mais très appliqué." },
  ogre: { name:"It's all ogre now", icon:"🌳", dmgMin:14, dmgMax:22, effect:null, animation:"stone", flavor:"L'ogre prononce sa catchphrase et tout le monde regrette d'être venu." },
  dragon: { name:"Thu'um draconique", icon:"🐉", dmgMin:16, dmgMax:26, effect:"all", animation:"fire", flavor:"Ne soyez pas si arrogants, humanoïdes." },
  liquorice: { name:"Bonbon piégé", icon:"🍬", dmgMin:12, dmgMax:18, effect:null, animation:"arcane", flavor:"Quiconque ose y goûter s'assèche instantanément." },
  valkyrie: { name:"Chute de lance", icon:"🪽", dmgMin:14, dmgMax:22, effect:null, animation:"divine", flavor:"La lance traverse le ciel comme un verdict déjà signé." },
  golem: { name:"Écrasement tectonique", icon:"🪨", dmgMin:15, dmgMax:24, effect:null, animation:"stone", flavor:"Le sol oublie sa fonction de sol." },
  pretre: { name:"Mon cierge est allumé, la cire prête à couler", icon:"📿", dmgMin:16, dmgMax:24, effect:"curse", animation:"divine", flavor:"Le sermon dérape immédiatement vers quelque chose de très peu canonique." },
  fenrir: { name:"Le son de la fin du monde", icon:"🌘", dmgMin:16, dmgMax:25, effect:null, animation:"howl", flavor:"Fenrir hurle sous la lune et invoque le Ragnarok." },
  zombie: { name:"Marche des morceaux", icon:"🧟", dmgMin:13, dmgMax:20, effect:null, animation:"venom", flavor:"Chaque membre participe, même sans coordination centrale." },
  zombie2: { name:"Morsure recyclée", icon:"☣", dmgMin:13, dmgMax:19, effect:"curse", animation:"venom", flavor:"Rien n'est frais, tout est offensant." },
  troll: { name:"Pont cassé", icon:"🪵", dmgMin:12, dmgMax:18, effect:null, animation:"stone", flavor:"Le troll frappe comme si la route lui appartenait." },
  cyclope: { name:"Regard du mal calibré", icon:"👁", dmgMin:13, dmgMax:20, effect:null, animation:"stone", flavor:"Un seul œil, mais une très mauvaise intention." },
  serpentgeant: { name:"Constriction abyssale", icon:"🐍", dmgMin:15, dmgMax:24, effect:null, animation:"abyss", flavor:"Le serpent décide que respirer est devenu optionnel." },
  balraug: { name:"Coup de fouet bien placé", icon:"🔥", dmgMin:25, dmgMax:38, effect:"all", animation:"fire", flavor:"Le Balraug bloque le passage avec une autorité tout à fait litigieuse." },
  jormungand: { name:"Raz de marée", icon:"🌊", dmgMin:24, dmgMax:36, effect:"all", animation:"abyss", flavor:"Le serpent sort de l'eau et sa taille fait trembler le monde." },
  kraken: { name:"Fatale tentacule", icon:"🐙", dmgMin:23, dmgMax:35, effect:"all", animation:"abyss", flavor:"Le Kraken surgit et sa masse fait trembler le monde." },
  nhiddog: { name:"Faim insatiable", icon:"🕳", dmgMin:21, dmgMax:33, effect:"all", animation:"abyss", flavor:"Le dragon affamé suce le sang de ses opposants." },
  hydre: { name:"Conseil de têtes", icon:"🐍", dmgMin:24, dmgMax:38, effect:"all", animation:"venom", flavor:"Personne n'est d'accord, sauf sur le fait de vous dévorer." },
  basilic: { name:"Œil qui fige", icon:"🗿", dmgMin:22, dmgMax:34, effect:null, animation:"venom", flavor:"Le regard pèse comme une pierre vivante." },
  roi: { name:"Impôt terminal", icon:"👑", dmgMin:26, dmgMax:40, effect:"all", animation:"royal", flavor:"Le roi prélève directement en points de vie." },
  odin: { name:"Décret du borgne", icon:"🜂", dmgMin:28, dmgMax:42, effect:"all", animation:"divine", flavor:"Une sentence divine, cosmique, et très peu négociable." },
  thor: { name:"Procès-verbal de Mjolnir", icon:"⚡", dmgMin:27, dmgMax:41, effect:"all", animation:"storm", flavor:"Le tonnerre signe son nom sur tout le groupe." },
  freya: { name:"Grâce qui blesse", icon:"🌺", dmgMin:24, dmgMax:36, effect:null, animation:"divine", flavor:"Une beauté si parfaite qu'elle devient offensive." },
  heimdall: { name:"Alarme du pont", icon:"🌈", dmgMin:24, dmgMax:37, effect:"all", animation:"storm", flavor:"Heimdall sonne la fin avant même qu'elle commence." },
  tavernier: { name:"Tournée générale de baffes", icon:"🍺", dmgMin:7, dmgMax:12, effect:null, animation:"tavern", flavor:"Le tavernier sert chaud, vite, et avec l'avant-bras." },
  soulard: { name:"Chanson de fin de tonneau", icon:"🍷", dmgMin:6, dmgMax:10, effect:null, animation:"tavern", flavor:"Le rythme est faux mais le coup porte." },
  serveuse: { name:"Plateau orbital", icon:"🍽", dmgMin:7, dmgMax:11, effect:null, animation:"tavern", flavor:"Un service express directement à la mâchoire." },
  marchand: { name:"Offre non remboursable", icon:"💰", dmgMin:8, dmgMax:13, effect:null, animation:"royal", flavor:"Le marchand facture désormais à l'unité de douleur." },
  marchand2: { name:"Promotion létale", icon:"🪙", dmgMin:8, dmgMax:13, effect:null, animation:"royal", flavor:"Deux achetés, trois bleus offerts." },
  forgeron: { name:"Enclume du destin", icon:"🔨", dmgMin:12, dmgMax:19, effect:null, animation:"fire", flavor:"Chaque frappe résonne jusque dans la colonne vertébrale." },
  forgeron1: { name:"Reprise à chaud", icon:"⚒", dmgMin:11, dmgMax:18, effect:null, animation:"fire", flavor:"Le métal n'est pas le seul à plier." },
  maire: { name:"Discours d'urgence", icon:"📜", dmgMin:14, dmgMax:22, effect:null, animation:"royal", flavor:"Une allocution si longue qu'elle devient contondante." },
  generalmelenchon: { name:"MAIS QUI ELLE EST CELLE LA", icon:"📣", dmgMin:18, dmgMax:27, effect:"all", animation:"royal", flavor:"Humiliation gauchiste sans torticolis." }
  ,chnaw: { name:"Regroupement", icon:"📸", dmgMin:17, dmgMax:26, effect:"all", animation:"tavern", flavor:"Les chnaws se multiplient jusqu'à écraser quiconque se met en travers de leur chemin." }
}

function _getFallbackMobSpecialAttack(mobName, mobTier) {
  const label = String(mobName || "créature").toUpperCase()
  if (mobTier === "boss") return { name:"Cataclysme de " + label, icon:"☄", dmgMin:22, dmgMax:36, effect:"all", animation:"abyss", flavor:"Le boss décide que la nuance n'est plus nécessaire." }
  if (mobTier === "high") return { name:"Signature maudite", icon:"✦", dmgMin:14, dmgMax:24, effect:"curse", animation:"arcane", flavor:"Une technique personnelle visiblement interdite dans plusieurs royaumes." }
  if (mobTier === "medium") return { name:"Montée en pression", icon:"💢", dmgMin:10, dmgMax:17, effect:null, animation:"stone", flavor:"Le combat prend soudain un ton bien moins raisonnable." }
  return { name:"Sale surprise", icon:"🗡", dmgMin:7, dmgMax:12, effect:null, animation:"tavern", flavor:"Petit gabarit, mauvaises idées." }
}

function getMobSpecialAttack(mobName, mobTier) {
  const key = /^(?:(?:ju|yu|you)\s*pion|pika|you|yu)$/i.test(String(mobName || "").trim()) ? "ju pion" : String(mobName || "").toLowerCase()
  const attack = mobSpecialAttacks[key] || _getFallbackMobSpecialAttack(mobName, mobTier)
  return attack ? { ...attack, special:true, oncePerCombat:true } : null
}

function getMobAttacksForMob(mobName, mobTier) {
  const key = /^(?:(?:ju|yu|you)\s*pion|pika|you|yu)$/i.test(String(mobName || "").trim()) ? "ju pion" : String(mobName || "").toLowerCase()
  const attacks = mobAttackOverrides[key]
  if (attacks && attacks.length) return attacks.map(attack => ({ ...attack }))
  return (mobAttacks[mobTier] || mobAttacks.weak).map(attack => ({ ...attack }))
}

const mobWeaknesses = {
  gobelins: [
    { title:"Peur de se faire voler", text:"La menace de perdre ses biens ou son butin le paralyse instantanément." },
    { title:"Achetable",              text:"Une pièce d'or bien placée suffit à retourner sa loyauté sans crier gare." },
    { title:"Dragueur",               text:"Un regard ou un compliment appuyé détourne son attention plus sûrement qu'une attaque." }
  ],
  loup: [
    { title:"Gooner",              text:"Un regard trop insistant ou une posture trop attrayante le paralyse complètement." },
    { title:"Hurle à la lune",     text:"Quand la lune est couverte ou qu'on détourne son attention du ciel, son élan s'effondre." },
    { title:"Peur des chasseurs",  text:"Le moindre geste ou odeur de chasseur aguerri déclenche une fuite instinctive." }
  ],
  draugr: [
    { title:"Allergie à la poussière", text:"La poussière qu'il traîne depuis des siècles finit par devenir un vrai problème." },
    { title:"Peur des Thu'um", text:"Le simple écho d'un cri nordique bien placé fait vibrer ses vieux os." },
    { title:"Cryptomanie", text:"Dès qu'on menace son petit confort de caveau, toute sa concentration s'effondre." }
  ],
  fantome: [
    { title:"Peur des aspirateurs", text:"Le simple bruit d'une aspiration un peu trop énergique menace instantanément son intégrité spectrale." },
    { title:"Crise existentielle", text:"Le moindre doute sur sa condition le fige dans une grande spirale métaphysique." },
    { title:"Peur d'être oublié", text:"Ignoré trop longtemps, il perd contenance et se dissipe presque de lui-même." }
  ],
  vampire: [
    { title:"Peur des loups", text:"Le moindre rappel lupin suffit à fissurer sa superbe." },
    { title:"Sensible aux odeurs", text:"Les parfums trop francs, l'ail ou une odeur humide lui coupent le style." },
    { title:"Jalousie maladive", text:"Tout ce qui menace son grand roman romantique le fait perdre ses moyens." }
  ],
  witch: [
    { title:"Menace de Glinda", text:"Le simple souvenir de sa grande rivale suffit à lui faire perdre sa superbe." },
    { title:"Cause animale", text:"Dès qu'on évoque des bêtes maltraitées, sa colère brouille sa magie." },
    { title:"Blessure d'orgueil", text:"Les moqueries et le ridicule public réveillent tout ce qu'elle essaie de dominer." }
  ],
  garde: [
    { title:"Vision rognée par son casque", text:"Son champ de vision réduit le rend aveugle sur les côtés — un simple pas de côté suffit à le dérouter." },
    { title:"Peur des dragons",             text:"La simple évocation d'un dragon le fait reculer d'un pas. Personne ne lui a dit qu'il n'y en avait pas ici." },
    { title:"Aime la politique",            text:"Lancez un débat sur la gouvernance du royaume — il oubliera immédiatement pourquoi il était là." }
  ],
  bandit: [
    { title:"Paperasse",  text:"La simple mention d'un formulaire de déclaration de vol le paralyse. Il aurait dû régulariser sa situation." },
    { title:"Autographe", text:"Lui demander un autographe le désarme complètement — il a toujours rêvé d'être célèbre." },
    { title:"Reçu",       text:"Exiger un reçu pour le vol en cours le plonge dans une crise administrative dont il ne se remet pas." }
  ],
  ogre: [
    { title:"Effrayé par les petites personnes", text:"Les petites silhouettes trop sûres d'elles troublent profondément sa logique d'ogre." },
    { title:"Ne résiste pas à un oignon", text:"Un simple oignon détourne instantanément toute sa concentration." },
    { title:"Déteste qu'on lui parle trop", text:"Les longs discours et les remarques incessantes lui font perdre ses moyens." }
  ],
  dragon: [
    { title:"Peur des Thu'um", text:"Le moindre écho d'un cri draconique bien lancé réveille un instinct très ancien." },
    { title:"Voleurs de trésors", text:"La simple idée qu'on touche à son butin suffit à lui faire perdre son calme." },
    { title:"Ventre mou", text:"Sous toute cette majesté écailleuse, il reste une zone bien moins glorieuse à protéger." }
  ],
  liquorice: [
    { title:"L'eau",                         text:"Un simple verre d'eau suffit à dissoudre sa confiance en lui." },
    { title:"Les amateurs de bonbons salés", text:"Leur enthousiasme pour sa propre technique le déstabilise complètement." },
    { title:"Le sucre",                      text:"La présence de sucre pur dans son voisinage provoque une réaction de rejet incontrôlable." }
  ],
  valkyrie: [
    { title:"Syndrome de l'imposteur divin", text:"Elle se demande secrètement si elle mérite vraiment Asgard. Un seul doute exprimé à voix haute la fige sur place." },
    { title:"Jalousie",                      text:"Complimenter une autre guerrière devant elle déclenche une crise d'ego qui court-circuite son attaque." },
    { title:"Refus du destin",               text:"Lui dire \"tu n'es pas sur ma liste\" la plonge dans une crise existentielle dont elle ne sort pas vite." }
  ],
  golem:             { title:"Fissures et résonance", text:"Les impacts lourds répétés et la foudre ouvrent sa pierre." },
  pretre: [
    { title:"Déstabilisé par les enfants", text:"La présence des enfants fait vaciller son masque et brouille sa contenance." },
    { title:"Regard lubrique", text:"Un simple trouble charnel suffit à le déconcentrer et à fissurer son autorité." },
    { title:"Peur de Dieu", text:"L'idée d'un vrai jugement divin le glace bien plus qu'il ne l'admet." }
  ],
  balraug: [
    { title:"Eau", text:"Tout ce qui évoque l'eau, l'extinction ou l'étouffement de la braise lui coupe l'élan." },
    { title:"Peur du vide", text:"Le moindre rappel d'une chute sans fin fissure sa superbe infernale." },
    { title:"Peur de la magie", text:"Les forces occultes qu'il ne contrôle pas lui inspirent une vraie méfiance." }
  ],
  fenrir: [
    { title:"Peur des chaînes", text:"Les chaînes, les entraves et tout ce qui rappelle sa captivité suffisent à freiner sa rage." },
    { title:"Mâchoire vulnérable", text:"Sa mâchoire porte toute sa fureur : une frappe nette à cet endroit suffit à le dérégler." },
    { title:"Solitude de la meute", text:"Séparé des siens, Fenrir perd une partie de sa fureur et de sa présence." },
    { title:"Fratrie décimée", text:"La mort de Jormungand fissure sa volonté et laisse apparaître une vraie faille.", requiresDefeatedMob:"jormungand" }
  ],
  jormungand: [
    { title:"Fratrie décimée", text:"La mort de Fenrir fissure sa volonté et laisse apparaître une vraie faille.", requiresDefeatedMob:"fenrir" },
    { title:"Solitude", text:"Séparé de tout ce qui lui rappelle le monde, il perd une partie de sa présence et de sa rage." },
    { title:"Peur de Thor", text:"Le simple souvenir du tonnerre et du marteau suffit à troubler ses instincts les plus anciens." }
  ],
  kraken: [
    { title:"Boulet de canon", text:"Les vieux réflexes maritimes remontent vite quand il sent qu'on veut vraiment le couler." },
    { title:"Davy Jones", text:"Tout ce qui rappelle les abysses maudites et les pactes marins trouble sa rage." },
    { title:"Terre ferme", text:"Loin de l'océan et de son élément, sa majesté tentaculaire perd nettement en présence." }
  ],
  nhiddog: [
    { title:"Obsession de se nourrir", text:"Le pousse à se précipiter bêtement dès qu'il croit sentir une proie facile." },
    { title:"Dépression", text:"Le poids de son existence souterraine l'alourdit dès qu'on l'isole ou qu'on lui résiste." },
    { title:"Folie", text:"Ses pulsions deviennent erratiques et il perd toute discipline quand on le pousse à bout." }
  ],
  roi:               { title:"Humiliation publique", text:"Craque plus vite quand son autorité est tournée au ridicule." },
  tavernier:         { title:"Désordre", text:"Le chaos, les meubles qui volent et les attaques imprévisibles le dérèglent." },
  soulard:           { title:"Vertige", text:"Supporte mal les frappes rapides et tout ce qui lui fait perdre l'appui." },
  serveuse:          { title:"Espace réduit", text:"Ses grands gestes deviennent dangereux pour elle quand on la colle." },
  marchand:          { title:"Panique comptable", text:"Dès qu'il perd le contrôle, toute sa confiance s'effondre." },
  forgeron:          { title:"Refroidissement", text:"Le froid et les interruptions au rythme de frappe le punissent." },
  forgeron1:         { title:"Acier cassant", text:"Les chocs soudains et le gel lui coupent son tempo." },
  voyantepnj:        { title:"Brouillage", text:"Les actions imprévisibles brisent ses lectures d'avenir." },
  "garde baldur":    { title:"Excès de confiance", text:"Une feinte bien placée ou une attaque dans le dos fissure sa tenue." },
  "child baldur":    { title:"Fuite", text:"Le moindre gros impact ou cri d'autorité le fait hésiter." },
  pnj1:              { title:"Peur simple", text:"Rien de subtil : une vraie pression suffit à le faire flancher." },
  pnj2:              { title:"Peur simple", text:"Rien de subtil : une vraie pression suffit à le faire flancher." },
  oldmessager:       { title:"Équilibre ancien", text:"Ses appuis sont mauvais, il supporte mal les charges." },
  maire:             { title:"Pression publique", text:"Plus il est contredit frontalement, plus il se décompose." },
  generalmelenchon: [
    { title:"Peur des blondes", text:"Toute présence blonde le fait dérailler de sa ligne oratoire." },
    { title:"Frites molles", text:"Une frite trop molle suffit à ruiner son autorité gastronomique." },
    { title:"Il est sourd", text:"Les ordres, les objections et les nuances ont tendance à lui échapper complètement." }
  ],
  chnaw: [
    { title:"Touriste de l'extrême", text:"Dès qu'il aperçoit un angle parfait, il oublie totalement le combat pour capturer le meilleur cliché." },
    { title:"Ne se déplace qu'en groupe", text:"Isolé, il perd tout courage et toute coordination." },
    { title:"Barrière de langue", text:"Le moindre malentendu ou ordre mal compris suffit à briser son élan collectif." }
  ],
  "jarl baldur":     { title:"Orgueil de chef", text:"A du mal à encaisser une riposte brillante ou une humiliation claire." },
  marchand2:         { title:"Nerfs fragiles", text:"Dès que la scène sort de son contrôle, il perd ses moyens." },
  gardedunord:       { title:"Froid retourné", text:"Supporte mal les attaques rapides qui cassent sa formation." },
  garde2:            { title:"Formation brisée", text:"La garde tombe dès que le rythme du duel lui échappe." },
  conseillerroinord: { title:"Déstabilisation", text:"Les surprises et les attaques peu orthodoxes lui font perdre son calme." },
  intendantbrume:    { title:"Lumière nette", text:"Les effets francs, lumineux et directs percent sa brume politique." },
  zombie:            { title:"Tête et feu", text:"Le feu et les frappes nettes à la tête restent la solution classique." },
  zombie2:           { title:"Tête et feu", text:"Le feu et les frappes nettes à la tête restent la solution classique." },
  troll:             { title:"Articulations", text:"Les genoux et les chevilles tiennent tout ce tas de muscles ensemble." },
  cyclope:           { title:"Œil unique", text:"Toute pression sur sa vision le rend beaucoup moins fiable." },
  serpentgeant:      { title:"Cou torsadé", text:"N'aime ni les entraves ni les attaques sur le milieu du corps." },
  hydre:             { title:"Coordination", text:"Les attaques qui cassent son rythme ou frappent pendant qu'elle se divise la punissent." },
  basilic:           { title:"Miroirs et éclats", text:"Ce qui retourne son regard contre lui le gêne énormément." },
  odin:              { title:"Hubris divine", text:"Supporte mal les gestes imprévus et ceux qui défient sa lecture du destin." },
  thor:              { title:"Contre-rythme", text:"Quand on casse son élan, sa force devient moins propre." },
  freya:             { title:"Distraction du cœur", text:"Les charmes, la confusion et la rupture du tempo la troublent." },
  heimdall:          { title:"Saturation", text:"Trop d'effets à la fois brouillent sa vigilance parfaite." },
  "elo pion":        { title:"Fragile", text:"Une vraie pression suffit à l'écarter." },
  "ju pion":         { title:"Fragile", text:"Une vraie pression suffit à l'écarter." },
  "greg pion":       { title:"Fragile", text:"Une vraie pression suffit à l'écarter." }
}


function getMobWeakness(mobName, mobTier = "weak") {
  const key = /^(?:(?:ju|yu|you)\s*pion|pika|you|yu)$/i.test(String(mobName || "").trim()) ? "ju pion" : String(mobName || "").toLowerCase()
  const weakness = mobWeaknesses[key]
  if (weakness) {
    const rawPool = Array.isArray(weakness)
      ? weakness
      : [
          weakness,
          {
            title: weakness.title + " instable",
            text: weakness.text + " Une pression continue finit par l'y forcer."
          },
          {
            title: "Rupture de rythme",
            text: weakness.text + " Si on casse son tempo, la faille devient évidente."
          }
        ]
    const defeatedMobs = (typeof window !== "undefined" && window.__defeatedMobFlags) ? window.__defeatedMobFlags : {}
    const pool = rawPool.filter(entry => {
      if (!entry || !entry.requiresDefeatedMob) return true
      return !!defeatedMobs[String(entry.requiresDefeatedMob).toLowerCase()]
    })
    const usablePool = pool.length ? pool : rawPool.filter(entry => !entry?.requiresDefeatedMob)
    const pick = usablePool[Math.floor(Math.random() * usablePool.length)] || weakness
    return { ...pick }
  }
  const fallbackByTier = {
    weak: [
      { title:"Mauvaise défense", text:"Cède sous la pression et les attaques franches." },
      { title:"Rythme cassé", text:"Perd ses moyens si on l'agresse sans lui laisser reprendre l'initiative." },
      { title:"Panique rapide", text:"Une démonstration brutale suffit souvent à le faire hésiter." }
    ],
    medium: [
      { title:"Rythme cassé", text:"Perd ses moyens quand on brise son tempo." },
      { title:"Ouverture latérale", text:"Supporte mal les attaques qui changent brutalement d'angle." },
      { title:"Pression continue", text:"Dès qu'on le force à répondre trop vite, sa garde descend." }
    ],
    high: [
      { title:"Faute d'orgueil", text:"Déteste les ripostes brillantes et les coups humiliants." },
      { title:"Concentration brisée", text:"Une interruption nette peut faire tomber tout son plan." },
      { title:"Tempo retourné", text:"Si on l'oblige à subir le rythme, sa puissance devient moins propre." }
    ],
    boss: [
      { title:"Ouverture rare", text:"Attend le moment où il surestime sa propre domination." },
      { title:"Point de rupture", text:"Même un monstre finit par laisser une faille quand son enchaînement se dérègle." },
      { title:"Excès de confiance", text:"Plus il pense avoir gagné, plus la contre-attaque a de valeur." }
    ]
  }
  const fallbackPool = fallbackByTier[mobTier] || fallbackByTier.weak
  const pick = fallbackPool[Math.floor(Math.random() * fallbackPool.length)] || fallbackPool[0]
  return { ...pick }
}

const mobSpecialPresentations = {
  valkyrie: {
    scene: "valkyrie",
    sound: "impact.mp3",
    soundVolume: 0.68,
    kicker: "Jugement céleste",
    emphasis: "divine",
    particles: [],
    image: "valkyrie.png",
    quoteFrame: "cadre.png"
  },
  liquorice: {
    scene: "liquorice",
    sound: "liquorice.mp3",
    soundVolume: 0.70,
    kicker: "Assèchement sucré",
    emphasis: "arcane",
    particles: [],
    image: "sel.png",
    quoteFrame: "cadre.png"
  },
  garde: {
    scene: "garde",
    sound: "garde.mp3",
    soundVolume: 0.65,
    kicker: "Flèche dans le genou",
    emphasis: "stone",
    particles: [],
    image: "gardespé.jpg",
    quoteFrame: "cadre.png"
  },
  bandit: {
    scene: "bandit",
    sound: "bandit.mp3",
    soundVolume: 0.68,
    kicker: "Coupe gorge",
    emphasis: "sneak",
    particles: [],
    quoteFrame: "cadre.png",
    slideImages: ["banditspé.jpg","banditspé1.jpg","banditspé2.jpg","banditspé3.jpg"]
  },
  gobelins: {
    scene: "gobelins",
    sound: "gobelinspé.mp3",
    soundVolume: 0.7,
    kicker: "Pluie de ferraille",
    emphasis: "chaos",
    particles: [],
    quoteFrame: "cadre.png"
  },
  loup: {
    scene: "loup",
    sound: "loup.mp3",
    soundVolume: 0.72,
    kicker: "Meute unie",
    emphasis: "howl",
    particles: [],
    image: "loupspé.jpg",
    quoteFrame: "cadre.png"
  },
  fantome: {
    scene: "fantome",
    sound: "fantome.mp3",
    soundVolume: 0.72,
    kicker: "Disco d'outre-tombe",
    emphasis: "spectral",
    particles: [],
    video: "fantome.mp4",
    quoteFrame: "cadre.png"
  },
  vampire: {
    scene: "vampire",
    sound: "vampire spé.mp3",
    soundVolume: 0.58,
    image: "lune.png",
    kicker: "Moonlit menace",
    emphasis: "seductive",
    particles: [],
    sparkleImage: "paillettes.png",
    quoteFrame: "cadre.png"
  },
  witch: {
    scene: "witch",
    sound: "witch1.mp3",
    soundVolume: 0.24,
    kicker: "Wicked resonance",
    emphasis: "floating",
    particles: [],
    image: "witchspé.png",
    quoteFrame: "cadre.png"
  },
  draugr: {
    scene: "draugr",
    sound: "draugr.mp3",
    soundVolume: 0.5,
    kicker: "Crypt rupture",
    emphasis: "scream",
    particles: [],
    video: "draugrspé.mp4",
    quoteFrame: "cadre.png"
  },
  dragon: {
    scene: "dragon",
    sound: "dragonspé.mp3",
    soundVolume: 0.62,
    kicker: "Voix du feu",
    emphasis: "royal",
    particles: [],
    image: "dragonspé.jpg",
    quoteFrame: "cadre.png"
  },
  ogre: {
    scene: "ogre",
    sound: "ogre.mp3",
    soundVolume: 0.56,
    kicker: "Heavy impact",
    emphasis: "slam",
    particles: [],
    image: "ogrespé.jpg",
    quoteFrame: "cadre.png"
  },
  pretre: {
    scene: "pretre",
    sound: "osana.mp3",
    soundVolume: 0.9,
    kicker: "Liturgie trouble",
    emphasis: "ritual",
    particles: [],
    image: "pretrespé.png",
    quoteFrame: "cadre.png"
  },
  chnaw: {
    scene: "chnaw",
    sound: "chnaws.mp3",
    soundVolume: 0.76,
    kicker: "Multiplication de terrain",
    emphasis: "flash",
    particles: [],
    quoteFrame: "cadre.png"
  },
  fenrir: {
    scene: "fenrir",
    sound: "fenrir.mp3",
    soundVolume: 0.78,
    kicker: "Ragnarok imminent",
    emphasis: "howl",
    particles: [],
    image: "fenrirspé.jpg",
    quoteFrame: "cadre.png"
  },
  jormungand: {
    scene: "jormungand",
    sound: "jormspé.mp3",
    soundVolume: 0.8,
    kicker: "Déferlement du monde",
    emphasis: "abyss",
    particles: [],
    image: "jormspé.jpg",
    quoteFrame: "cadre.png"
  },
  kraken: {
    scene: "kraken",
    sound: "krakenspé.mp3",
    soundVolume: 0.84,
    kicker: "Abysses en colère",
    emphasis: "abyss",
    particles: [],
    video: "krakenspé.mp4",
    quoteFrame: "cadre.png"
  },
  nhiddog: {
    scene: "nhiddog",
    sound: "nispé.mp3",
    soundVolume: 0.8,
    kicker: "Soif de sang",
    emphasis: "abyss",
    particles: [],
    image: "nispé.jpg",
    quoteFrame: "cadre.png"
  },
  generalmelenchon: {
    scene: "melenchon",
    sound: "melenchon1.mp3",
    soundVolume: 0.54,
    kicker: "Tribune de guerre",
    emphasis: "speech",
    particles: [],
    image: "melenchonspé.jpg",
    quoteFrame: "cadre.png"
  },
  balraug: {
    scene: "balraug",
    sound: "balrog.mp3",
    soundVolume: 0.62,
    kicker: "Bridge of fire",
    emphasis: "boss",
    particles: [],
    image: "balrogspé.jpg",
    quoteFrame: "cadre.png"
  }
}

function getMobSpecialPresentation(mobName) {
  const key = /^(?:(?:ju|yu|you)\s*pion|pika|you|yu)$/i.test(String(mobName || "").trim()) ? "ju pion" : String(mobName || "").toLowerCase()
  const presentation = mobSpecialPresentations[key]
  return presentation ? { ...presentation } : null
}

function getMobAnimationStyle(animationKey) {
  return mobSpecialAnimations[animationKey] || mobSpecialAnimations.arcane
}


const CAMPAIGN_WORLD_BOSSES=["fenrir","jormungand","kraken","nhiddog","hydre","basilic","odin","thor","freya","heimdall","balraug","roi"]
const CAMPAIGN_CLASSIC_BOSSES=[]
function getBalanceLevelBonus(level){let bonus=0;for(let i=2;i<=level;i++)bonus+=i>=15?4:i>=10?3:i>=5?2:1;return bonus}
function getPartyDamageReference(level){
 level=Math.max(1,Math.min(99,Math.round(Number(level)||1)));const bonus=getBalanceLevelBonus(level)
 return Math.round([["greg","force",1.05],["ju","force",1.05],["elo","charme",1.12]].reduce((total,[hero,stat,factor])=>{const stats=getPlayerStatsAtLevel(hero,level);let sum=0;for(let roll=2;roll<=12;roll++)sum+=Math.max(1,Math.round(roll*factor+stats[stat]*.82+bonus))*(roll===12?2:1);return total+sum/12},0))
}
function getMobBalanceClass(name,tier){return WORLD_BOSS_NAMES.includes(name)?"world":tier==="boss"?"boss":tier==="high"?"strong":tier==="medium"?"normal":"weak"}
function balancedCombatMob(name,tier,partyLevel,enemyCount=1){
 const level=Math.max(1,Math.min(99,Math.round(Number(partyLevel)||1)))
 const chosenTier=WORLD_BOSS_NAMES.includes(name)?"boss":tier||(CLASSIC_BOSS_NAMES.includes(name)?"boss":mobStats[name]?.tier)||"weak"
 const category=getMobBalanceClass(name,chosenTier),count=Math.max(1,Math.min(3,enemyCount)),classic=["weak","normal","strong"].includes(category)
 const groupFactor=classic?[1,.85,.70][count-1]:1,damageGroupFactor=classic?[1,.92,.84][count-1]:1
 const baseline={weak:28,normal:60,strong:100,boss:300,world:400}[category]
 const species=name==="roi"&&category==="world"?1.2:Math.max(category==="world"?1:.8,Math.min(1.2,(mobStats[name]?.baseHP||baseline)/baseline))
 const unit=category==="world"?10:5,baseBalancedHP=Math.max(10,Math.round(getPartyDamageReference(level)*({weak:1,normal:2.1,strong:3,boss:6,world:12}[category])*species/unit)*unit)
 const hp=Math.max(5,Math.round(baseBalancedHP*groupFactor/5)*5)
 const partyHpReference=Math.round(["greg","ju","elo"].reduce((n,id)=>n+getPlayerStatsAtLevel(id,level).hp,0)/3)
 return {name,hp,maxHP:hp,lvl:Math.max(1,level+({weak:0,normal:1,strong:3,boss:3,world:6}[category])),tier:chosenTier,balanceVersion:2,balanceClass:category,partyLevel:level,partyHpReference,baseBalancedHP,groupFactor,damageGroupFactor,actionsPerTurn:category==="world"?2:1}
}
function getBalancedMobDamageRange(attack,mob){
 const category=mob.balanceClass||getMobBalanceClass(mob.name,mob.tier)
 // Keep damage from already saved encounters stable. New ordinary enemies hit harder.
 const damageRates=mob.balanceVersion===2?{weak:[.10,.14],normal:[.18,.25],strong:[.22,.30],boss:[.23,.32],world:[.18,.26]}:{weak:[.08,.12],normal:[.12,.17],strong:[.18,.25],boss:[.23,.32],world:[.18,.26]}
 const rates=damageRates[category]
 const normals=getMobAttacksForMob(mob.name,mob.tier).filter(a=>!a.special&&a.effect!=="all"),average=normals.reduce((n,a)=>n+(a.dmgMin+a.dmgMax)/2,0)/Math.max(1,normals.length)||10
 const weight=Math.max(.8,Math.min(1.2,((Number(attack.dmgMin)+Number(attack.dmgMax))/2||average)/average))
 const fury=category==="world"&&mob.hp<=mob.maxHP*.5?1.15:1
 const finalBossFactor=category==="world"&&mob.name==="roi"?1.1:1
 const factor=finalBossFactor*weight*(attack.special?1.4:1)*(attack.effect==="all"?(category==="world"?.45:.65):1)*(mob.damageGroupFactor||1)*fury
 const health=mob.partyHpReference||Math.round(["greg","ju","elo"].reduce((n,id)=>n+getPlayerStatsAtLevel(id,mob.partyLevel||1).hp,0)/3)
 const min=Math.max(1,Math.round(health*rates[0]*factor)),max=Math.max(min,Math.round(health*rates[1]*factor))
 return {min,max}
}

function getMobBaseDamageRange(attack, mobLvl, mobTier = "weak", mobData = null) {
  if([1,2].includes(mobData?.balanceVersion))return getBalancedMobDamageRange(attack,mobData)
  const lvl = Math.max(1, parseInt(mobLvl, 10) || 1)
  let levelBonus = 0
  for (let current = 2; current <= lvl; current += 1) {
    let perLevel = 1
    if (current >= 15) perLevel = 4
    else if (current >= 10) perLevel = 3
    else if (current >= 5) perLevel = 2
    levelBonus += perLevel
  }
  const effectiveLevelBonus = mobTier === "boss" && levelBonus > 18
    ? 18 + (levelBonus - 18) * 0.65
    : levelBonus
  const levelFactor = 1 + effectiveLevelBonus * 0.09
  const tierFactor = { weak:1.14, medium:1.24, high:1.38, boss:1.56 }[mobTier] || 1.16
  const specialFactor = attack && attack.special ? 1.24 : 1
  const factor = levelFactor * tierFactor * specialFactor
  return {
    min: Math.round(attack.dmgMin * factor),
    max: Math.round(attack.dmgMax * factor)
  }
}


/* ========================= */
/* MAPS & MUSIQUES           */
/* ========================= */

const CAMPAIGN_MAP_MUSIC = {
  "prisonbrume.jpg":      "prison-brume.mp3",
  "taverne.jpg":         "ambiancetaverne.mp3",
  "village1.jpg":        "marche.mp3",
  "armurerie.jpg":       "armurerie.mp3",
  "marche.jpg":          "marche.mp3",
  "voyante.jpg":         "voyante.mp3",
  "foret.jpg":           "foret.mp3",
  "arbre.jpg":           "arbre.mp3",
  "castleofevil.jpg":    "castleofevil.mp3",
  "cimetiere.jpg":       "cimetiere.mp3",
  "mine.jpg":            "mine.mp3",
  "port.jpg":            "port.mp3",
  "bateaunord.png":      "port.mp3",
  "neige.jpg":           "neige.mp3",
  "bifrost.jpg":         "bifrost.mp3",
  "MAPMONDE.jpg":        "prairie.mp3",
  "prairie.jpg":         "prairie.mp3",
  "chasseuraurore.jpg":  "chasseuraurore.mp3",
  "tenteaurore.jpg":     "tente.mp3",
  "bateau1.jpg":         "chasseuraurore.mp3",
  "antre.jpg":           "antre.mp3",
  "portail.jpg":         "foret.mp3",
  "tourbillon.jpg":      "tourbillon.mp3",
  "trou.jpg":            "trou.mp3",
  "cristaux.jpg":        "cristaux.mp3",
  "interieurmine.jpg":   "mine.mp3",
  "prebalraug.jpg":      "mine.mp3",
  "throne.jpg":          "throne.mp3",
  "interieurcastle.jpg": "castleofevil.mp3",
  "egout.jpg":           "egout.mp3",
  "tavernebrume.png":    "ambiancetaverne.mp3",
  "armurerie1.jpg":      "brumeinside.mp3",  // Armurerie de Brume
  "balduregout.jpg":     "egout.mp3",
  "marche1.jpg":         "port.mp3",
  "palaisville.jpg":     "brumeinside.mp3",
  "mairemaison.jpg":     "mairemaison.mp3",
  "epouventail.jpg":     "marche.mp3",
  "asgard.jpg":          "asgard.mp3",
  "rivebois.jpg":        "marche.mp3",
  "ruines.jpg":          "ruines.mp3",
  "niflheim.jpg":        "niflheim.mp3",
  "hvergelmir.jpg":      "niflheim.mp3"
}

const CAMPAIGN_MAP_NAMES = {
  "prisonbrume.jpg":      "Prison de Brume",
  "taverne.jpg":         "La Taverne",
  "village1.jpg":        "Village Rivebois",
  "armurerie.jpg":       "Forge de Rivebois",
  "voyante.jpg":         "Apothicaire",
  "marche.jpg":          "Place du marché",
  "foret.jpg":           "Forêt enchantée",
  "arbre.jpg":           "Arbre Monde",
  "castleofevil.jpg":    "The Castle of Evil",
  "cimetiere.jpg":       "Cimetière ancien",
  "mine.jpg":            "Mine du vent d'Est",
  "prebalraug.jpg":      "Salle principal",
  "port.jpg":            "La Cité du Nord Brume",
  "portail.jpg":         "Portail de Vérité",
  "trou.jpg":            "Passage de l'Antre monde",
  "cristaux.jpg":        "Cristal de vérité",
  "tourbillon.jpg":      "Le Maelestrom",
  "interieurcastle.jpg": "Salle principale",
  "throne.jpg":          "Throne",
  "bateaunord.png":      "Port de Brume",
  "bifrost.jpg":         "Bifrost",
  "MAPMONDE.jpg":        "MAP MONDE",
  "chasseuraurore.jpg":  "Camp des Chasseurs d'Aurore",
  "tenteaurore.jpg":     "Tente du Général Mélenchon",
  "antre.jpg":           "L'Antre monde",
  "egout.jpg":           "🌊 Égout de Brume",
  "bateau.jpg":           "Le for sure",
  "bateau1.jpg":         "L'Oregon III",
  "tavernebrume.png":    "Taverne de Brume",
  "armurerie1.jpg":      "Armurerie de Brume",
  "balduregout.jpg":     "Salle secrète de Baldur",
  "marche1.jpg":         "Place du Marché de Brume",
  "mairemaison.jpg":     "🏛 Mairie de Rivebois",
  "epouventail.jpg":     "",
  "asgard.jpg":          "⚡ La cité des dieux Asgard",
  "rivebois.jpg":        "🏘 Rivebois",
  "ruines.jpg":          "🏚 Ruines du village du Jarl Baldur",
  "niflheim.jpg":        "🌊 Cité engloutie Niflheim",
  "hvergelmir.jpg":      "🌊 Source sacrée Hvergelmir"
}

/* ========================= */
/* SHOP                      */
/* ========================= */

const CAMPAIGN_ARMORY_ITEMS = [
  { id:"epee",         name:"Épée",             img:"epee.png",         category:"arme",   basePrix:60,  baseStats:"Force +2",        scaling:8  },
  { id:"arc",          name:"Arc",              img:"arc.png",          category:"arme",   basePrix:70,  baseStats:"Précision +2",    scaling:8  },
  { id:"masse",        name:"Masse",            img:"masse.png",        category:"arme",   basePrix:65,  baseStats:"Force +3",        scaling:9  },
  { id:"baton",        name:"Bâton",            img:"baton.png",        category:"arme",   basePrix:55,  baseStats:"Magie +2",        scaling:7  },
  { id:"bouclier",     name:"Bouclier",         img:"bouclier.png",     category:"arme",   basePrix:70,  baseStats:"Défense +3",      scaling:8  },
  { id:"fleches",      name:"Flèches (x10)",    img:"fleche.png",       category:"arme",   basePrix:25,  baseStats:"Munitions",       scaling:3  },
  { id:"armleg",       name:"Armure Légère",    img:"armurelegere.png", category:"armure", basePrix:90,  baseStats:"Défense +2",      scaling:10 },
  { id:"armlour",      name:"Armure Lourde",    img:"armurelourde.png", category:"armure", basePrix:150, baseStats:"Défense +5",      scaling:15 },
  { id:"anneauforce",  name:"Anneau de Force",  img:"anneau1.png",      category:"armure", basePrix:120, baseStats:"Force +2",        scaling:12 },
  { id:"anneaucharme", name:"Anneau de Charme", img:"anneau2.png",      category:"armure", basePrix:120, baseStats:"Charme +2",       scaling:12 },
  { id:"anneauperspi", name:"Anneau de Perspic.",img:"anneau1.png",     category:"armure", basePrix:120, baseStats:"Perspicacité +2", scaling:12 },
  { id:"anneauchance", name:"Anneau de Chance", img:"anneau2.png",      category:"armure", basePrix:120, baseStats:"Chance +2",       scaling:12 },
  { id:"anneaudef",    name:"Anneau de Défense",img:"anneau1.png",      category:"armure", basePrix:120, baseStats:"Défense +2",      scaling:12 }
]

const CAMPAIGN_SHOP_ITEMS = [
  { id:"sort",       name:"Parchemin Sort",  img:"sort.png",      category:"magie",   basePrix:100, baseStats:"Sort unique",  scaling:12 },
  { id:"anneaumagic",name:"Anneau Mystique", img:"anneau1.png",   category:"magie",   basePrix:130, baseStats:"Magie +3",     scaling:13 },
  { id:"potion",     name:"Potion de Vie",   img:"potionvie.png", category:"consomm", basePrix:50,  baseStats:"Vie +30",      scaling:5  },
  { id:"potionres",  name:"Potion de Rés.",  img:"potionres.png", category:"consomm", basePrix:300, baseStats:"Résurrection", scaling:20 },
  { id:"lanterne",   name:"Lanterne",        img:"lanterne.png",  category:"util",    basePrix:30,  baseStats:"Vision nuit",  scaling:2  },
  { id:"torche",     name:"Torche",          img:"torche.png",    category:"util",    basePrix:15,  baseStats:"Éclairage",    scaling:1  },
  { id:"corde",      name:"Corde/Grappin",   img:"corde.png",     category:"util",    basePrix:25,  baseStats:"Utilité",      scaling:2  },
  { id:"cartedumonde", name:"Carte du Monde", img:"mapicon.png",  category:"util",    basePrix:90,  baseStats:"Révèle les routes", scaling:6 },
  { id:"selle",      name:"Selle de Bibi",   img:"bag.png",       category:"util",    basePrix:80,  baseStats:"Poids +",      scaling:5  },
  { id:"pioche",     name:"Pioche",          img:"pioche.png",    category:"util",    basePrix:40,  baseStats:"Minage",       scaling:3  },
  { id:"amulette",   name:"Amulette Sacrée", img:"anneau2.png",   category:"util",    basePrix:150, baseStats:"Curse -1",     scaling:10 },
  { id:"pierresoin", name:"Pierre de Soin",  img:"sort.png",      category:"util",    basePrix:120, baseStats:"+5 HP/tour",   scaling:8  }
]

const CAMPAIGN_ITEM_CATEGORIES = {
  arme:"⚔ Armes", armure:"🛡 Armures", magie:"✨ Magie", consomm:"🧪 Consommables", util:"🔧 Utilitaires"
}

function getShopPrice(item, partyLvl) {
  return Math.round(item.basePrix + item.scaling * (partyLvl - 1))
}

function getEquipmentLevelBonus(level) {
  const lvl=Math.max(1,Math.min(99,Math.round(Number(level)||1)))
  let bonus=0
  for(let current=2;current<=lvl;current++){
    if(current<=5)bonus+=1
    else if(current<=10)bonus+=current%2===0?2:1
    else if(current<=15)bonus+=2
    else bonus+=current%2===0?3:2
  }
  return bonus
}
function getShopStats(item, partyLvl) {
  const lvl = Math.max(1,Math.min(99,Math.round(Number(partyLvl)||1)))
  if (item.id === "cartedumonde") return "Accès aux repères du monde"
  if (item.id === "selle")      return "Poids Bibi +" + (5 + lvl * 3)
  if (item.id === "amulette")   return "Curse -" + Math.min(3, 1 + Math.floor(lvl / 3))
  if (item.id === "pierresoin") return "+" + (5 + Math.floor(lvl / 2)) + " HP/tour"
  if (item.scaling === 0)       return item.baseStats
  const match = item.baseStats.match(/(\d+)/)
  if (!match) return item.baseStats
  // Equipment improves each level with gradual, bounded growth. Acquired inventory values stay fixed.
  const equipment = item.category === "arme" || item.category === "armure"
  const scaled = parseInt(match[1]) + (equipment ? getEquipmentLevelBonus(lvl) : Math.floor(item.scaling * (lvl - 1) * 0.5))
  return item.baseStats.replace(match[1], scaled)
}

/* ========================= */
/* WANTED                    */
/* ========================= */

const WANTED_REWARDS = {
  weak:  [50, 100, 150],
  medium:[200, 350, 500],
  high:  [600, 900, 1200],
  boss:  [2000, 3500, 5000]
}

const WANTED_MOBS = [
  "gobelins","loup","ogre","dragon","bandit","garde","valkyrie","liquorice",
  "vampire","witch","pretre","fantome","draugr","zombie","zombie2","golem",
  "balraug","fenrir","jormungand","kraken","nhiddog","roi"
]

/* ========================= */
/* MALÉDICTION               */
/* ========================= */

const CAMPAIGN_CURSE_CHOICES = [
  { label:"-40% Vie",      icon:"💀", color:"#8b0000", description:"Votre vie est réduite de 40%" },
  { label:"Stat -4",       icon:"⬇",  color:"#4a0080", description:"Votre stat principale perd 4 points" },
  { label:"Critiques Only",icon:"⚔",  color:"#800040", description:"Au prochain combat, seuls les critiques comptent" },
  { label:"Perd un objet", icon:"🎒", color:"#603000", description:"Vous perdez le dernier objet de votre inventaire" }
]

/* ========================= */
/* RUNES                     */
/* ========================= */

const runeAlphabet = {
  "A":"ᚨ","B":"ᛒ","C":"ᚲ","D":"ᛞ","E":"ᛖ","F":"ᚠ","G":"ᚷ","H":"ᚺ",
  "I":"ᛁ","J":"ᛃ","K":"ᚲ","L":"ᛚ","M":"ᛗ","N":"ᚾ","O":"ᛟ","P":"ᛈ",
  "Q":"ᚲ","R":"ᚱ","S":"ᛊ","T":"ᛏ","U":"ᚢ","V":"ᚢ","W":"ᚹ","X":"ᛉ",
  "Y":"ᛃ","Z":"ᛉ",
  "a":"ᚨ","b":"ᛒ","c":"ᚲ","d":"ᛞ","e":"ᛖ","f":"ᚠ","g":"ᚷ","h":"ᚺ",
  "i":"ᛁ","j":"ᛃ","k":"ᚲ","l":"ᛚ","m":"ᛗ","n":"ᚾ","o":"ᛟ","p":"ᛈ",
  "q":"ᚲ","r":"ᚱ","s":"ᛊ","t":"ᛏ","u":"ᚢ","v":"ᚢ","w":"ᚹ","x":"ᛉ",
  "y":"ᛃ","z":"ᛉ",
  "é":"ᛖ","è":"ᛖ","ê":"ᛖ","à":"ᚨ","â":"ᚨ","ô":"ᛟ","î":"ᛁ","û":"ᚢ","ç":"ᚲ",
  "É":"ᛖ","È":"ᛖ","À":"ᚨ"
}

const runeHints = [
  { id:"hint1", runes:"ᚨ=A  ᛚ=L  ᛖ=E  ᚢ=U", desc:"Fragment I"    },
  { id:"hint2", runes:"ᛁ=I  ᛖ=E  ᚱ=R  ᛊ=S", desc:"Fragment II"   },
  { id:"hint3", runes:"ᛞ=D  ᛖ=E  ᚨ=A  ᛟ=O", desc:"Fragment III"  },
  { id:"hint4", runes:"ᛒ=B  ᚱ=R  ᚨ=A  ᚢ=V", desc:"Fragment IV"   },
  { id:"hint5", runes:"ᛏ=T  ᚱ=R  ᛁ=I  ᚾ=N", desc:"Fragment V"    },
  { id:"hint6", runes:"ᛟ=O  ᛞ=D  ᛁ=I  ᚾ=N", desc:"Fragment VI"   },
  { id:"hint7", runes:"ᚹ=W  ᛊ=S  ᛟ=O  ᛗ=M", desc:"Fragment VII"  },
  { id:"hint8", runes:"ᚷ=G  ᚨ=A  ᛈ=P",       desc:"Fragment VIII" }
]

const secretMessage = "A la lueur des aurores, les braves trinquent avec Odin au sommet de l'Arbre."
const secretAnswer  = "a la lueur des aurores les braves trinquent avec odin au sommet de larbre"

/* ========================= */
/* POUVOIR                   */
/* ========================= */

const playerPowerSounds = {
  greg: { file:"gregpower.mp3", fadeAt:3000 },
  ju:   { file:"jupower.mp3",   fadeAt:null  },
  elo:  { file:"elopower.mp3",  fadeAt:5000  },
  bibi: { file:"power.mp3",     fadeAt:null  }
}

/* ========================= */
/* VISION ODIN               */
/* ========================= */

const CAMPAIGN_ODIN_VISIONS = [
  "Odin vous voit. Son œil unique suit votre route depuis Asgard.",
  "Le Père de Tous vous accorde son soutien. Portez-le dignement.",
  "Vos noms sont gravés dans le bois d'Yggdrasil.",
  "Les corbeaux ont rapporté vos actes. Odin est satisfait.",
  "La sagesse d'Odin guide vos pas. Ne faiblissez pas.",
  "Le Tout-Puissant a entendu vos prières. Il répond.",
  "Odin lève son sceptre en votre honneur. Valhalla vous observe.",
  "Le dieu borgne sourit. Votre chemin est juste.",
  "Munin se souvient de vous. Huginn vous accompagne.",
  "Par la volonté d'Odin, les runes vous livrent leurs secrets."
]

/* ========================= */
/* ÉVÉNEMENT RUNE PNJ        */
/* ========================= */

const CAMPAIGN_RUNE_DIALOGUES = [
  "Ho, tant que j'y pense... j'ai trouvé ça, peut-être que ça peut vous être utile.",
  "Curieux... j'ai entendu dire que les anciens utilisaient ce symbole.",
  "Psst ! Gardez ça pour vous, mais j'ai vu cette marque gravée sur un vieux mur.",
  "Je ne sais pas si ça vaut quelque chose, mais tenez... j'ai trouvé ça ce matin.",
  "Les bardes chantent parfois ce signe... peut-être que ça vous dira quelque chose ?",
  "Mon grand-père m'avait montré ça. Je ne l'ai jamais compris, mais vous peut-être ?",
  "Étrange coïncidence que vous soyez là... j'ai quelque chose pour vous.",
  "Je ne suis pas sûr de ce que ça signifie, mais ça semblait important."
]

/* ========================= */
/* SORT CIMETIÈRE            */
/* ========================= */

const CAMPAIGN_CEMETERY_PLAYERS = ["greg","ju","elo"]
const CAMPAIGN_CEMETERY_MAX_TRIES = 3

/* ========================= */
/* MULTI-MOBS                */
/* ========================= */

const MOB_SLOTS = ["mob","mob2","mob3"]

/* ========================= */
/* DIALOGUE INTRO            */
/* ========================= */

const CAMPAIGN_INTRODUCTION = [
  { portrait:"tavernier.png", text:"Réveillez-vous étrangers !" },
  { portrait:"tavernier.png", text:"Vous êtes restés inconscients toute la nuit..." },
  { portrait:"serveuse.png",  text:"Bienvenue à Rivebois." }
]

/* ========================= */
/* PNJ ALLIÉS EN COMBAT      */
/* ========================= */

const CAMPAIGN_ALLIES = [
 {id:"nidhogg",name:"Nidhogg",image:"nhiddog.png",role:"Rongeur des racines",color:"#b48a9b",lore:"Le dragon vous prête sa morsure. Son pacte se gagne indépendamment de celui de Hel.",actions:[{id:"nidhogg_bite",label:"Morsure des racines",type:"damage",icon:"🐉",dice:20,dmgBase:100,dmgBonus:12,critMult:2,desc:"Dégâts adaptés au niveau. La cible subit ensuite +15 % de dégâts pendant deux rounds, +25 % sur critique naturel. Critique : dégâts ×2, plafond de 50 % des PV maximum contre 40 % normalement. Sur 1 : aucun dégât ni effet, intervention consommée. Vulnérabilité non cumulable avec elle-même.",dialogue:"Même les racines des rois finissent par céder."}]},
 {id:"hel",name:"Hel",image:"hel.png",role:"Souveraine des morts",color:"#a998c9",lore:"Un pacte lie votre souffle au royaume de Hel.",actions:[{id:"hel_reprieve",label:"Sursis de la souveraine",type:"buff",icon:"☽",dice:20,threshold:8,desc:"Sur 8+ au D20, protège un héros pendant deux rounds : le prochain coup fatal le laisse à 1 PV, puis le sursis disparaît. Sur 20 naturel : deux héros choisis. Sur 1 : aucun sursis, intervention consommée. Une utilisation par combat, sur autorisation du MJ.",dialogue:"Votre heure n’a pas encore sonné."}]},
 {id:"melenchon",name:"Les troupes de Mélenchon",image:"generalmelenchon.png",role:"Appui aérien de l’Oregon III",color:"#e5a24a",lore:"Le général engage ses troupes : l’Oregon III survole le champ de bataille et ouvre le feu.",actions:[{id:"melenchon_bombardment",label:"Bombardement de l’Oregon",type:"damage",icon:"💣",dice:20,dmgBase:160,dmgBonus:18,critMult:2,desc:"L’Oregon III bombarde un ennemi choisi : 160 + D20 × 18 dégâts au total. Critique 20 : dégâts doublés. Une seule utilisation pendant ce combat, sur autorisation du MJ.",dialogue:"L’Oregon arrive en renfort. Bombardez la cible !"}]},
 {id:"baldur",name:"Jarl Baldur",image:"jarl baldur.png",role:"Puissant guerrier et jarl de Brume",color:"#e2b36b",lore:"Un chef viking lié au groupe par son serment.",actions:[{id:"baldur_wrath",label:"Le courroux du Jarl",type:"damage",icon:"🪓",dice:20,dmgBase:120,dmgBonus:15,critMult:2,staggerOnCrit:true,desc:"Baldur abat sa hache sur un ennemi : 120 + D20 × 15 dégâts. Critique 20 : dégâts doublés et prochaine action ennemie interrompue.",dialogue:"Par mon serment, vous ne tomberez pas seuls !"}]},
  {
    id:      "odin",
    name:    "Odin",
    image:   "odin.png",
    role:    "Père de tous les dieux",
    color:   "#8866ff",
    lore:    "Le Tout-Père voit tout, sait tout. Sa lance Gungnir ne manque jamais sa cible.",
    actions: [
      {
        id:       "odin_gungnir",
        label:    "Lancer de Gungnir",
        type:     "damage",
        icon:     "⚡",
        desc:     "Odin jette sa lance sacrée. 200 + D20 × 25 dégâts. Critique 18-20 : dégâts × 4.",
        dice:     20,
        dmgBase:  200,
        dmgBonus: 25,
        critMin:  18,
        critMult: 4,
        dialogue: "Gungnir frappe vrai.",
      },
      {
        id:       "odin_ravens",
        label:    "Vision des corbeaux",
        type:     "malus",
        icon:     "🦅",
        desc:     "Huginn et Muninn révèlent les failles. D20 : sur 10+, le mob subit -15 à toutes ses actions.",
        dice:     20,
        threshold: 10,
        dialogue: "Mes corbeaux ont tout vu.",
      }
    ]
  },
  {
    id:      "thor",
    name:    "Thor",
    image:   "thor.png",
    role:    "Dieu du tonnerre",
    color:   "#ffaa00",
    lore:    "Fils d'Odin, gardien de Midgard. Mjolnir revient toujours dans sa main.",
    actions: [
      {
        id:       "thor_mjolnir",
        label:    "Mjolnir",
        type:     "damage",
        icon:     "🔨",
        desc:     "Thor abat Mjolnir. 250 + D20 × 30 dégâts. Sur 15+ : frappe tous les mobs en même temps.",
        dice:     20,
        dmgBase:  250,
        dmgBonus: 30,
        chainMin: 15,
        dialogue: "Par le tonnerre.",
      }
    ]
  },
  {
    id:      "gardienne",
    name: "La Gardienne", image: "gardienne.png", role: "Gardienne des âmes", color: "#a9dfff",
    lore: "Elle veille sur les âmes qui traversent l’Antre.",
    actions: [{id:"gardienne_souffle",label:"Souffle de la Gardienne",type:"heal",icon:"✦",desc:"Restaure D20 × 12 PV à un allié. Sur un critique (20), relève une cible KO avec tous ses PV. Une utilisation par combat, sur autorisation du MJ. Ne donne pas l’Immortalité quantique.",dice:20,healMult:12,dialogue:"Votre histoire ne s’achève pas ici."}]
  },
  {
    id:      "freya",
    name:    "Freya",
    image:   "freya.png",
    role:    "Déesse de l'amour et de la guerre",
    color:   "#ff88cc",
    lore:    "Maîtresse de la seiðr, elle choisit la moitié des guerriers tombés.",
    actions: [
      {
        id:       "freya_valkyrie",
        label:    "Grâce des Valkyries",
        type:     "heal",
        icon:     "✦",
        desc:     "Freya bénit un héros. D20 × 20 HP restaurés. Critique 20 : résurrection complète.",
        dice:     20,
        healMult: 20,
        dialogue: "Les Valkyries veillent sur vous.",
      },
      {
        id:       "freya_seidr",
        label:    "Seiðr de guerre",
        type:     "damage",
        icon:     "🌙",
        desc:     "Freya tisse un sort dévastateur. 180 + D20 × 20 dégâts. Sur 1 : dégâts réduits à 20 %.",
        dice:     20,
        dmgBase:  180,
        dmgBonus: 20,
        dialogue: "La magie ancienne vous consume.",
      }
    ]
  },
  {
    id:      "witch",
    name:    "La Sorcière",
    image:   "witch.png",
    role:    "Gardienne des secrets oubliés",
    color:   "#44ffaa",
    lore:    "Nul ne connaît son vrai nom. Elle existe depuis avant les dieux.",
    actions: [
      {
        id:       "witch_hex",
        label:    "Malédiction ancienne",
        type:     "malus",
        icon:     "🌑",
        desc:     "Elle maudit l'ennemi en son cœur. D20 : sur 10+, le mob inflige 25 % de dégâts en moins ce combat.",
        dice:     20,
        threshold: 10,
        dialogue: "Tu portes désormais mon sceau.",
      },
      {
        id:       "witch_elixir",
        label:    "Élixir de puissance",
        type:     "buff",
        icon:     "⚗",
        desc:     "Elle tend un élixir à un héros. D20 × 10 ajoutés à sa stat principale.",
        dice:     20,
        buffMult: 10,
        dialogue: "Buvez. Ne posez pas de questions.",
      }
    ]
  }
]


// Campagne historique active. Changer de campagne et de stockage sera une étape distincte.
const ACTIVE_CAMPAIGN = createCampaignDefinition({
  schemaVersion:1,
  id:"prophetie-des-mouches",
  title:"La Prophétie des Mouches",
  world:{names:CAMPAIGN_MAP_NAMES, music:CAMPAIGN_MAP_MUSIC},
  enemies:{stats:CAMPAIGN_ENEMY_STATS, worldBosses:CAMPAIGN_WORLD_BOSSES, classicBosses:CAMPAIGN_CLASSIC_BOSSES},
  attacks:{heroes:CAMPAIGN_HERO_ATTACKS, heroSpecials:CAMPAIGN_HERO_SPECIALS, enemyTiers:CAMPAIGN_ENEMY_ATTACKS, enemyOverrides:CAMPAIGN_ENEMY_ATTACK_OVERRIDES, enemySpecials:CAMPAIGN_ENEMY_SPECIALS},
  items:{armory:CAMPAIGN_ARMORY_ITEMS, shop:CAMPAIGN_SHOP_ITEMS, categories:CAMPAIGN_ITEM_CATEGORIES},
  allies:CAMPAIGN_ALLIES,
  ruleSet:"prophetie-des-mouches",
  story:{introduction:CAMPAIGN_INTRODUCTION, curseChoices:CAMPAIGN_CURSE_CHOICES, odinVisions:CAMPAIGN_ODIN_VISIONS, runeDialogues:CAMPAIGN_RUNE_DIALOGUES, cemetery:{players:CAMPAIGN_CEMETERY_PLAYERS,maxTries:CAMPAIGN_CEMETERY_MAX_TRIES}},
  characters:[
    {id:"greg", name:"Greg", kind:"hero", portrait:"greg.png", stats:CAMPAIGN_BASE_STATS.greg, mainStat:CAMPAIGN_MAIN_STATS.greg},
    {id:"ju", name:"Pika", kind:"hero", portrait:"pika-token.svg", stats:CAMPAIGN_BASE_STATS.ju, mainStat:CAMPAIGN_MAIN_STATS.ju},
    {id:"elo", name:"Elo", kind:"hero", portrait:"elo.png", stats:CAMPAIGN_BASE_STATS.elo, mainStat:CAMPAIGN_MAIN_STATS.elo},
    {id:"bibi", name:"Bibi", kind:"companion", owner:"greg", portrait:"bibi.png", stats:CAMPAIGN_BASE_STATS.bibi, mainStat:CAMPAIGN_MAIN_STATS.bibi}
  ]
})
// Stable public bindings while the rest of the engine is progressively decoupled.
// Keep the tables mutable, as with the original const-backed catalogs.
const mapNames = ACTIVE_CAMPAIGN.world?.names || {}
const mapMusic = ACTIVE_CAMPAIGN.world?.music || {}
const mobStats = ACTIVE_CAMPAIGN.enemies?.stats || {}
const WORLD_BOSS_NAMES = ACTIVE_CAMPAIGN.enemies?.worldBosses || []
const CLASSIC_BOSS_NAMES = ACTIVE_CAMPAIGN.enemies?.classicBosses || []

const attacks = ACTIVE_CAMPAIGN.attacks?.heroes || {}
const playerSpecialAttacks = ACTIVE_CAMPAIGN.attacks?.heroSpecials || {}
const mobAttacks = ACTIVE_CAMPAIGN.attacks?.enemyTiers || {}
const mobAttackOverrides = ACTIVE_CAMPAIGN.attacks?.enemyOverrides || {}
const mobSpecialAttacks = ACTIVE_CAMPAIGN.attacks?.enemySpecials || {}
const shopItemsArmurerie = ACTIVE_CAMPAIGN.items?.armory || []
const shopItems = ACTIVE_CAMPAIGN.items?.shop || []
const categoryLabels = ACTIVE_CAMPAIGN.items?.categories || {}
const ALLY_PNJS = ACTIVE_CAMPAIGN.allies || []

const dialogue = ACTIVE_CAMPAIGN.story?.introduction || []
const curseWheelChoices = ACTIVE_CAMPAIGN.story?.curseChoices || []
const ODIN_VISIONS = ACTIVE_CAMPAIGN.story?.odinVisions || []
const runeEventDialogues = ACTIVE_CAMPAIGN.story?.runeDialogues || []
const SPELL_PLAYERS = ACTIVE_CAMPAIGN.story?.cemetery?.players || []
const SPELL_MAX_TRIES = ACTIVE_CAMPAIGN.story?.cemetery?.maxTries ?? 0

const playerBaseStats = Object.fromEntries(ACTIVE_CAMPAIGN.characters.filter(character=>character.stats).map(character=>[character.id,character.stats]))
const playerMainStat = Object.fromEntries(ACTIVE_CAMPAIGN.characters.filter(character=>character.mainStat).map(character=>[character.id,character.mainStat]))
function heroDisplayName(id) { const text=pikaDisplayText(String(id || "").trim());return text==="Pika"?text:text.toUpperCase() }
function heroPortraitFile(id) { return ACTIVE_CAMPAIGN.characters.find(character => character.id === id)?.portrait || id + ".png" }
function migratePikaCharacter(character) {
  if (!character || character.buildVersion === "pika-bard-v1") return false
  const level = Math.max(1, parseInt(character.lvl, 10) || 1)
  const previous = getPlayerStatsAtLevel("ju", level, { base:{force:4,charme:5,perspi:7,chance:5,defense:4,hp:110,poids:100}, main:"perspi" })
  const next = getPlayerStatsAtLevel("ju", level)
  for (const stat of allStats) {
    const value = Number(character[stat])
    character[stat] = Math.max(0, (Number.isFinite(value) ? value : previous[stat]) + next[stat] - previous[stat])
  }
  const hp = Number(character.hp)
  character.hp = Number.isFinite(hp) ? (hp <= 0 ? 0 : Math.max(1, hp + next.hp - previous.hp)) : next.hp
  character.name = "Pika"; character.race = "Elfe"; character.class = "Barde"; character.gift = "Appétit abyssal"
  character.buildVersion = "pika-bard-v1"
  return true
}
function migratePikaRoot(root) {
  if (!root?.characters?.ju || root.characters.ju.buildVersion === "pika-bard-v1") return undefined
  const next = JSON.parse(JSON.stringify(root)); migratePikaCharacter(next.characters.ju)
  for (const key of ["participants", "order"]) for (const actor of next.combat?.turnState?.[key] || []) if (actor.id === "ju") actor.label = "Pika"
  return next
}

function pikaDisplayText(text) { return String(text || "").replace(/\b(?:(?:ju|yu|you)(?:[\s_-]*pion)?|yulian)\b/gi, "Pika") }


function parseInventoryWeight(text) {
  const warnings = [], entries = []; let total = 0
  String(text || "").split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return
    const warn = message => warnings.push({ line:index + 1, message })
    const groups = [...line.matchAll(/\(([^)]*)\)/g)].map(m => m[1].trim())
    const candidates = groups.map(value => value.match(/^(?:poids\s*[:=]?\s*)?([+-]?\d+(?:[.,]\d+)?)\s*(kg|g)?$/i)).filter(Boolean)
    if (candidates.length !== 1) { warn(candidates.length ? "Plusieurs poids sur la même ligne : séparez les objets." : "Poids manquant ou invalide. Exemple : Épée (3). Utilisez (0) pour un objet sans poids."); return }
    let weight = Number(candidates[0][1].replace(",", "."))
    if (candidates[0][2]?.toLowerCase() === "g") weight /= 1000
    const quantityText = line.replace(/\([^)]*\)/g, " ")
    const quantities = [...quantityText.matchAll(/(?:^|\s)[x×]\s*([+-]?\d+(?:[.,]\d+)?)(?=\s|$)/gi)]
    if (quantities.length > 1) { warn("Plusieurs quantités sur la même ligne : séparez les objets."); return }
    const quantityMatch = quantities[0]
    const quantity = quantityMatch ? Number(quantityMatch[1].replace(",", ".")) : 1
    if (!Number.isFinite(weight) || weight < 0 || weight > 1000000) { warn("Le poids doit être un nombre positif ou zéro."); return }
    if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1000000) { warn("La quantité doit être un nombre entier positif ou zéro."); return }
    if (!quantityMatch && /(?:^|\s)[x×](?=\s|[+\-\d])\s*(?=\S)/i.test(quantityText)) { warn("Quantité invalide. Exemple : Potion x3 (0,5)."); return }
    total += weight * quantity
    entries.push({line:index+1,weight,quantity,total:weight*quantity})
  })
  return { total:Math.round(total * 1000) / 1000, warnings, entries }
}
mobSpecialAttacks["ju pion"]={name:"Rappel tonitruant",icon:"🎭",dmgMin:10,dmgMax:16,effect:"all",animation:"arcane",flavor:"Pika conclut son spectacle par un accord magique qui frappe tout le groupe. Une seule fois par combat."};
const BALROG_SWORD_LINE="Épée mystérieuse aux inscriptions elfiques (15)"
function balrogSwordBonus(level){const lvl=Math.max(1,Math.min(99,Number(level)||1));return {force:4+getEquipmentLevelBonus(lvl),defense:Math.min(3,1+Math.floor(lvl/10))}}
function balrogSwordIsEquipped(root){return root.game?.balrogSword?.status==="claimed"&&root.game.balrogSword.holder==="greg"&&root.game.balrogSword.equipped===true&&String(root.characters?.greg?.inventaire||"").includes(BALROG_SWORD_LINE)}
function resolveBalrogSwordRequest(root,request){
 const data=root.game.balrogSword,payload=request.payload||{},testGM=root.testSchema===1&&root.roles?.[request.uid]==="gm"
 if(request.actor!=="greg"||(!testGM&&(root.profiles?.[request.uid]?.playerId!=="greg"||root.heroAssignments?.greg?.uid!==request.uid)))throw Error("Seul Greg peut récupérer l’épée")
 if(!data||data.combatId!==payload.combatId||root.combat||root.game.combatState?.active)throw Error("L’épée n’est pas disponible pendant ce combat")
 const clean=inventory=>String(inventory||"").split(/\r?\n/).filter(line=>!line.trim().startsWith("Épée mystérieuse aux inscriptions elfiques")).join("\n")
 if(payload.operation==="equip"){
  if(data.status!=="claimed"||data.holder!=="greg")throw Error("L’épée doit être dans l’inventaire de Greg")
  data.equipped=payload.equipped===true
 }else{
  if(!["claim","transfer"].includes(payload.operation)||!["greg","bibi"].includes(payload.holder))throw Error("Choisissez Greg ou Bibi")
  if(payload.operation==="claim"&&data.status!=="available")throw Error("L’épée a déjà été récupérée")
  if(payload.operation==="transfer"&&data.status!=="claimed")throw Error("L’épée n’a pas encore été récupérée")
  const target=root.characters?.[payload.holder];if(!target)throw Error("Inventaire introuvable")
  const base=clean(target.inventaire),weight=parseInventoryWeight(base);if(weight.warnings.length)throw Error("Corrigez les poids manquants ou invalides de cet inventaire avant le transfert")
  const capacity=getMaxCarryWeight(payload.holder,target.lvl)
  if(weight.total+15>capacity)throw Error("Cet inventaire dépasse "+capacity+" avec le poids 15 de l’épée. Libérez de la place ou choisissez l’autre inventaire")
  for(const id of ["greg","bibi"])root.characters[id].inventaire=clean(root.characters[id].inventaire)
  target.inventaire=(base.trim()?base.trim()+"\n":"")+BALROG_SWORD_LINE
  data.status="claimed";data.holder=payload.holder;data.equipped=payload.holder==="greg";data.claimedBy="greg"
 }
 for(const id of ["greg","bibi"]){const c=root.characters[id];c.equipmentModifiers=getEffectiveCharacterData(id,c,data).__inventoryStatMods;c.carriedWeight=parseInventoryWeight(c.inventaire).total}
 return {mode:"relic",message:payload.operation==="equip"?(data.equipped?"Épée équipée":"Épée déséquipée"):"L’épée rejoint l’inventaire de "+heroDisplayName(data.holder)}
}


function applyBalrogSwordEquipment(playerId,data,sword,mods){
 if(playerId==="greg"&&Object.prototype.hasOwnProperty.call(data,"inventaire")&&sword?.status==="claimed"&&sword.holder==="greg"&&sword.equipped&&String(data.inventaire).includes(BALROG_SWORD_LINE)){const bonus=balrogSwordBonus(data.lvl);mods.force+=bonus.force;mods.defense+=bonus.defense}
 return mods
}
const SPECIAL_DAMAGE_MULTIPLIER=1.35
function getMobDamageRange(attack,lvl,tier="weak",data=null){if(data?.balanceVersion===3)return getCalibratedMobDamageRange(attack,data);const range=getMobBaseDamageRange(attack,lvl,tier,data);return attack?.special?{min:Math.round(range.min*SPECIAL_DAMAGE_MULTIPLIER),max:Math.round(range.max*SPECIAL_DAMAGE_MULTIPLIER)}:range}
function helAdjustedMaxHP(id,data,base){
 const marked=Object.prototype.hasOwnProperty.call(data||{},"helMark")?data.helMark===true:!!window.__helMarks?.[id]
 return Math.max(1,marked?Math.floor(base*.85):base)
}
function applyHelPactCommand(current,uid,revision,command,id,time=Date.now()){
 if(current?.roles?.[uid]!=="gm")throw Error("Action réservée au MJ")
 if(current.sessionControl?.phase||(current.sessionControl?.revision||"initial")!==revision)throw Error("La partie a changé")
 if(!current.characters||!current.game)throw Error("Aucune partie active")
 if(current.game.helCommands?.[id])return current
 const root=JSON.parse(JSON.stringify(current)),g=root.game
 let text=""
 if(command.kind==="revoke"){
  const ally=ALLY_PNJS.find(p=>p.id===command.allyId);if(!ally)throw Error("Allié inconnu")
  g.allyBreaks||={};g.allyBreaks[ally.id]={time};if(g.allyDiscoveries)delete g.allyDiscoveries[ally.id]
  if(ally.actions.some(a=>a.id===g.playerAllyAccess?.actionId)||["hel","nidhogg"].includes(ally.id)&&g.playerAllyAccess?.actionId==="hel_nidhogg_judgment")delete g.playerAllyAccess
  for(const [key,token]of Object.entries(g.summonedAllies||{}))if(token.pnjId===ally.id)delete g.summonedAllies[key]
  text="Alliance rompue : "+ally.name+". Ses autorisations restantes sont annulées."
 }else if(["mark","lift"].includes(command.kind)){
  const targets=[...new Set(command.targets||[])];if(!targets.length||targets.some(p=>!["greg","ju","elo","bibi"].includes(p)||!root.characters[p]))throw Error("Choisissez les personnages concernés")
  g.helMarks||={};let changed=false
  for(const target of targets){const c=root.characters[target],marked=!!g.helMarks[target]||c.helMark===true
   if(command.kind==="mark"&&!marked){c.helMark=true;g.helMarks[target]={time};c.hp=Math.min(Math.max(0,Number(c.hp)||0),getCharacterMaxHp(target,c));changed=true}
   if(command.kind==="lift"&&marked){c.helMark=false;delete g.helMarks[target];changed=true}
  }
  if(!changed)throw Error(command.kind==="mark"?"Ces personnages portent déjà la marque":"Ces personnages ne portent pas la marque")
  text=(command.kind==="mark"?"Courroux de Hel — Marque des parjures : PV maximum −15 %. ":"Courroux de Hel levé, sans soin gratuit. ")+targets.map(heroDisplayName).join(", ")
  if(command.kind==="mark")g.helWrathEvent={id,time,targets}
 }else throw Error("Commande inconnue")
 if(command.kind==="lift")revealHelNidhoggAlliance(root,time)
 g.helCommands||={};g.helCommands[id]={time};Object.keys(g.helCommands).slice(0,-80).forEach(k=>delete g.helCommands[k])
 g.sessionLog||={};g.sessionLog[id]={text,time,display:new Date(time).toTimeString().slice(0,5),status:"applied"}
 return root
}
function helPreventKO(root,request,id,before,next){
 const ward=root.combat?.helReprieves?.[id],round=root.combat?.turnState?.round||1
 if(before>0&&next<=0&&ward&&ward.expiresAfterRound>=round){delete root.combat.helReprieves[id];combatRecord(root,request,"HEL",heroDisplayName(id),0,"reprieve","Sursis de Hel : "+heroDisplayName(id)+" reste à 1 PV. Le sursis est consommé.");return 1}
 return next
}
const HEL_NIDHOGG_DUO={id:"hel_nidhogg_duo",name:"Duo — Hel et Nidhogg",image:"hel.png",role:"Invocation conjointe — uniquement contre le Roi",color:"#bfa0d8",actions:[{id:"hel_nidhogg_judgment",label:"Le Jugement de la Couronne creuse",type:"damage",icon:"☽",dice:20,desc:"Uniquement contre le Roi. D20 : 2–19, dégâts de base égaux à 25 % de ses PV maximum ; 20 naturel, 30 %. Sa prochaine attaque inflige 50 % de dégâts en moins, spéciale comprise. Sur 1 : aucun effet. Consomme l’action du héros et les interventions de Hel et Nidhogg, même sur échec. Protections conservées ; aucun multiplicateur critique supplémentaire.",dialogue:"Tu portes une couronne. Tu n’en restes pas moins mortel."}]}
function combatAllyDefinition(id){return id===HEL_NIDHOGG_DUO.id?HEL_NIDHOGG_DUO:ALLY_PNJS.find(p=>p.id===id)}
function helNidhoggAllied(root){return ["hel","nidhogg"].every(id=>root.game?.allyDiscoveries?.[id]&&!root.game?.allyBreaks?.[id])}
function helNidhoggWrath(root){return ["greg","ju","elo","bibi"].some(id=>root.game?.helMarks?.[id]||root.characters?.[id]?.helMark===true)}
function helNidhoggAvailability(root,target=null){
 const c=root.combat,kingSlots=["mob","mob2","mob3"].filter(id=>c?.[id]?.name==="roi"&&c[id].hp>0),visible=c?.phase==="active"&&kingSlots.length>0&&helNidhoggAllied(root)
 let reason=""
 if(!kingSlots.length)reason="Cette invocation est réservée au Roi"
 else if(!helNidhoggAllied(root))reason="Hel et Nidhogg doivent être tous les deux alliés"
 else if(helNidhoggWrath(root))reason="Le courroux de Hel doit d’abord être levé"
 else if(["hel_reprieve","nidhogg_bite","hel_nidhogg_judgment"].some(id=>c.usedAllies?.[id]))reason="Hel ou Nidhogg a déjà été invoqué pendant ce combat"
 else if(c.phase!=="active"||c.turnState?.phase!=="active")reason="Attendez le début des tours de combat"
 else if(target&&!kingSlots.includes(target))reason="Choisissez le Roi comme cible"
 return {visible,allowed:!reason,reason,kingSlots}
}
function revealHelNidhoggAlliance(root,time=Date.now()){
 const g=root.game;if(!g||g.helNidhoggRevealed||!helNidhoggAllied(root)||helNidhoggWrath(root))return false
 g.helNidhoggRevealed=true;g.helNidhoggAnnouncement={id:"hel-nidhogg-"+time,time}
 for(const id of ["hel","nidhogg"])if(g.allyDiscoveries[id]?.time===time)g.allyDiscoveries[id].duoAnnouncement=true
 g.sessionLog||={};g.sessionLog[g.helNidhoggAnnouncement.id]={text:"Hel et Nidhogg vous accordent leur soutien commun. Le Jugement de la Couronne creuse sera disponible uniquement contre le Roi, sur autorisation du MJ.",time,status:"applied",display:new Date(time).toTimeString().slice(0,5)}
 return true
}
function nidhoggIncomingDamage(root,slot,amount){const wound=root.combat?.[slot]?.nidhoggWound;return wound&&wound.expiresAfterRound>=(root.combat.turnState?.round||1)?Math.round(amount*(1+wound.percent/100)):amount}

function currentCombatAllyContext(){return {combat:window.__combatSnapshot,game:{...window.__explorationState,helMarks:window.__helMarks},characters:window.__publicCharacters}}
function combatAllyOptions(){const context=currentCombatAllyContext();return [...ALLY_PNJS,...(helNidhoggAvailability(context).visible?[HEL_NIDHOGG_DUO]:[])]}
const KING_PHASES=[
 {name:"Le mépris du souverain",scene:"sentence",hint:"100 à 80 % des PV. Sentence royale annonce une cible pour le prochain round. Les joueurs décrivent leur parade ; le MJ règle les protections avant l’impact. Si le coup est entièrement évité, deux actions offensives de héros gagnent +25 % de dégâts. Une Sentence par phase. Aucun abri imposé par le jeu.",quote:"Enfants de mouche… Votre prophétie ne signifie rien. Personne ne décide de mon destin. L’ère des vampires est arrivée, et aucune prophétie ne défera ma puissance."},
 {name:"Le tribut de sang",scene:"blood",hint:"Brisez le lien pour empêcher le soin. Les marques au sol annoncent aussi les deux Schnaw de la prochaine phase : leur rituel peut être perturbé.",quote:"Votre sang nourrira le règne que vous prétendez arrêter."},
 {name:"Mes sujets vous dévoreront",scene:"schnaw",hint:"Deux Schnaw renforcés arrivent, jamais davantage. Le garde réduit les dégâts reçus par le Roi de 20 %. Le Roi reste vulnérable.",quote:"Vous vouliez atteindre votre roi ? Traversez donc mes sujets."},
 {name:"Personne ne décide de mon destin",scene:"sweep",hint:"Le balayage est annoncé. Décrivez votre abri, votre déplacement ou votre protection ; le MJ valide la réduction pour chacun.",quote:"Aucun dieu. Aucun mortel. Aucune prophétie. Personne ne décide de mon destin !"},
 {name:"La couronne brisée",scene:"aurora",hint:"Turn Around rappelle les dernières aurores pour les éteindre. Libérez les trois brèches, rassemblez-vous dans les refuges et faites valider votre position par le MJ. Les trois aurores permettent d’appeler Odin, même après une trahison.",quote:"Regardez-les une dernière fois, enfants de mouche. Après cette nuit, aucune aurore ne se lèvera."}
]
function isKingEncounter(mob){return mob?.name==="roi"&&mob.encounterProfile==="king-v1"}
function initializeKingEncounter(mob){
 if(mob.name!=="roi")return mob
 const hp=Math.round(mob.maxHP*2.25/5)*5
 return {...mob,hp,maxHP:hp,baseBalancedHP:hp,actionsPerTurn:1,encounterProfile:"king-v1",king:{phase:1,pillars:3,disruptions:0,auroras:{},specialsUsed:{},openingHits:0}}
}
function kingStage(mob){return Math.max(mob?.king?.phase||1,mob?.hp<=mob?.maxHP*.2?5:mob?.hp<=mob?.maxHP*.4?4:mob?.hp<=mob?.maxHP*.6?3:mob?.hp<=mob?.maxHP*.8?2:1)}
function kingPhaseInfo(mob){return KING_PHASES[kingStage(mob)-1]}
function kingAuroraCount(mob){return [0,1,2].filter(i=>mob?.king?.auroras?.[i]).length}
function kingSpecialAttack(mob){
 const stage=mob.chargingSpecial?.kingStage||kingStage(mob)
 return {name:["","Sentence royale","Le tribut de sang","Décret des sujets","Le refus du destin","Turn Around"][stage],icon:stage===5?"☄":"👑",dmgMin:26,dmgMax:40,special:true,oncePerCombat:false,oncePerPhase:true,effect:stage>=3?"all":null,kingStage:stage,healSelfRatio:stage===2?.75:0,flavor:KING_PHASES[stage-1].hint}
}
function kingNormalAttacks(mob){return getMobAttacksForMob("roi","boss")}
function kingSpecialUsed(mob){return !!mob.king?.specialsUsed?.[mob.chargingSpecial?.kingStage||kingStage(mob)]}
function kingDamageFactor(attack,mob){return isKingEncounter(mob)?1.35*(attack.special?[0,2.1,1.35,1,3.2,4.5][attack.kingStage||kingStage(mob)]:1):1}
function kingOdinAvailable(mob){return isKingEncounter(mob)&&mob.hp>0&&kingStage(mob)===5&&kingAuroraCount(mob)===3&&!mob.king.odinInvoked&&mob.chargingSpecial?.kingStage===5}
const ACTIVE_CAMPAIGN_RULES = createCampaignRuleSet("prophetie-des-mouches", {
  maxHp:helAdjustedMaxHP,
  equipmentState:()=>window.__balrogSword,
  equipmentModifiers:applyBalrogSwordEquipment
})
