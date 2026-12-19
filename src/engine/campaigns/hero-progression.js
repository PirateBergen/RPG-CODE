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
