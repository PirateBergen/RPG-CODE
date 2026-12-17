const CAMPAIGN_COMBAT_SCENE_KINDS={normal:'Combat classique',boss:'Boss',worldBoss:'World boss'}
function createCampaignCombatScenes(input,definition){
  if(!Array.isArray(input)||input.length>100)throw Error('100 scènes de combat maximum.')
  const ids=new Set();return input.map(scene=>{
    if(!scene||typeof scene.id!=='string'||!/^scene-[a-z0-9-]+$/.test(scene.id)||ids.has(scene.id)||typeof scene.name!=='string'||!scene.name.trim()||scene.name.length>120||!Object.hasOwn(CAMPAIGN_COMBAT_SCENE_KINDS,scene.kind)||typeof scene.introduction!=='string'||scene.introduction.length>5000||typeof scene.audioId!=='string'||scene.audioId&&!definition.audioTracks?.some(track=>track.id===scene.audioId))throw Error('Donnez un nom et une catégorie à la scène, puis choisissez un son existant.')
    ids.add(scene.id);const result={id:scene.id,name:scene.name.trim(),kind:scene.kind,audioId:scene.audioId,introduction:scene.introduction}
    for(const key of ['background','portrait'])if(scene[key]!==undefined){if(typeof scene[key]!=='string'||scene[key].length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(scene[key]))throw Error('Image de scène invalide ou trop volumineuse.');result[key]=scene[key]}
    return result
  })
}
