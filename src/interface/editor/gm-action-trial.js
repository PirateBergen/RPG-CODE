// Temporary sessions belong to local draft IDs, never campaign definitions.
function createDraftGmTrialSession({getDefinition,getDraftId,status}){
  const $=id=>document.getElementById(id),sessions=new Map(),listeners=new Set()
  function trialState(){const key=getDraftId();const state=refreshCampaignTrialCombat(getDefinition(),reconcileCampaignActionSession(getDefinition(),sessions.get(key) || createCampaignActionSession(getDefinition())));sessions.set(key,state);return state}
  function renderTrial(){renderDraftActionState($('gmActionTrialState'),getDefinition(),trialState());$('gmActionTrialEnd').hidden=!trialState().combat?.active}
  function set(value){sessions.set(getDraftId(),value);renderTrial();for(const listener of listeners)listener()}
  $('gmActionTrialReset').addEventListener('click',()=>{if(!window.confirm('Réinitialiser cette partie d’essai : PV, combats, XP, or et objets reçus ?'))return;set(createCampaignActionSession(getDefinition()));status('Partie d’essai réinitialisée. Le brouillon reste inchangé.')})
  $('gmActionTrialEnd').addEventListener('click',()=>{const state=trialState();set({...state,combat:null});status('Combat d’essai terminé.')})
  $('gmActionTrialRound').addEventListener('click',()=>{if(trialState().combat?.active&&trialState().combat.play){status('Terminez les tours dans Aperçu → Combat : le round avancera automatiquement.',true);return}set(advanceCampaignActionRound(trialState()));status('Round d’essai avancé. Les effets arrivés à leur terme sont levés.')})
  return {get:trialState,render:renderTrial,set,subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener)}}
}
