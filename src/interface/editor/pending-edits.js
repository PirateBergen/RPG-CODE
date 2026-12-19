// Track unapplied editor dialogs separately from the committed draft's dirty flag.
function createDraftPendingEdits(){
  const ids=['create','characterDialog','locationDialog','abilityDialog','enemyDialog','mapGroupDialog','gmActionEditor','combatSceneEditor','animationWorkshop','audioLibraryDialog']
  const baselines=new Map(),inline=new Map()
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
  for(const [id,label]of [['npcEditor','PNJ'],['draftProgressionFields','Progression']]){const root=document.getElementById(id);if(root)inline.set(root,{label,baseline:snapshot(root)})}
  document.addEventListener('draft-inline-baseline',event=>{if(inline.has(event.target))inline.get(event.target).baseline=snapshot(event.target)})
  const inlineChanges=()=>[...inline].filter(([root,entry])=>snapshot(root)!==entry.baseline)
  return {hasInlineChanges:id=>inlineChanges().some(([root])=>!id||root.id===id),requireApplied(){const changes=inlineChanges();if(changes.length)throw Error('Saisies non appliquées : '+changes.map(([,entry])=>entry.label).join(', ')+'. Appliquez ou annulez ces saisies avant d’enregistrer ou d’exporter.')},hasChanges(){return inlineChanges().length>0||[...baselines].some(([dialog,baseline])=>dialog.open&&snapshot(dialog)!==baseline)}}
}

function acceptDraftInlineEdits(id){document.getElementById(id)?.dispatchEvent(new Event('draft-inline-baseline',{bubbles:true}))}
