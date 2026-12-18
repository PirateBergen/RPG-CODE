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
