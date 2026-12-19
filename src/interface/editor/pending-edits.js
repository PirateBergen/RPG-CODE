// Track unapplied editor dialogs separately from the committed draft's dirty flag.
function createDraftPendingEdits(){
  const ids=['create','characterDialog','locationDialog','abilityDialog','enemyDialog','mapGroupDialog','gmActionEditor','combatSceneEditor','animationWorkshop']
  const baselines=new Map()
  function snapshot(dialog){
    return JSON.stringify([
      [...dialog.querySelectorAll('input,textarea,select')].map(field=>[field.id,field.type,field.value,field.checked,field.tagName==='SELECT'&&field.multiple?[...field.selectedOptions].map(option=>option.value):null,[...(field.files || [])].map(file=>[file.name,file.size,file.lastModified])]),
      [...dialog.querySelectorAll('img')].map(image=>[image.id,image.getAttribute('src')])
    ])
  }
  const observer=new MutationObserver(records=>{
    for(const {target:dialog}of records){if(dialog.open){if(!baselines.has(dialog))baselines.set(dialog,snapshot(dialog))}else baselines.delete(dialog)}
  })
  for(const id of ids){const dialog=document.getElementById(id);if(dialog){observer.observe(dialog,{attributes:true,attributeFilter:['open']});if(dialog.open)baselines.set(dialog,snapshot(dialog))}}
  return {hasChanges(){return [...baselines].some(([dialog,baseline])=>dialog.open&&snapshot(dialog)!==baseline)}}
}
