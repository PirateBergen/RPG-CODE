// Shared, visual-only character entrance. No campaign or session writes.
function createDraftCharacterAppearance({container,image,name}){
  container.classList.add('draft-character-appearance');image.classList.add('draft-appearance-image');name.classList.add('draft-appearance-name');const aura=document.createElement('div');aura.className='draft-appearance-aura';aura.setAttribute('aria-hidden','true');container.prepend(aura);let signature=null
  image.addEventListener('error',()=>{if(!container.hidden){image.hidden=true;container.classList.add('appearance-no-image')}})
  function clear(){signature=null;for(const animation of image.getAnimations())animation.cancel();for(const animation of name.getAnimations())animation.cancel();container.hidden=true;container.classList.remove('appearance-visible','appearance-ally','appearance-no-image');container.style.removeProperty('--appearance-color');delete container.dataset.appearanceId;delete container.dataset.appearanceKind;image.hidden=true;image.removeAttribute('src');name.textContent=''}
  function show(figure,{key=figure?.id || '',ally=false,force=false}={}){
    if(!figure){clear();return false}const color=ally&&/^#[0-9a-f]{6}$/i.test(figure.color || '')?figure.color:'#1ea0b4',next=JSON.stringify([key,figure.name,figure.image || '',ally,color]);if(!force&&signature===next&&!container.hidden)return false
    clear();signature=next;container.hidden=false;container.dataset.appearanceId=key;container.dataset.appearanceKind=ally?'ally':'npc';container.style.setProperty('--appearance-color',color);name.textContent=figure.name || '';image.hidden=!figure.image;if(figure.image)image.src=figure.image;container.classList.toggle('appearance-ally',ally);container.classList.toggle('appearance-no-image',!figure.image);void container.offsetWidth;container.classList.add('appearance-visible');return true
  }
  window.addEventListener('pagehide',clear)
  return {show,clear}
}
