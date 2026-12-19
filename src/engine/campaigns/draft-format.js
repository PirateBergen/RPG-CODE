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
