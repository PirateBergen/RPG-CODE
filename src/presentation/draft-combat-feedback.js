// Dice and impacts use the resolved local turn. They never roll or write game state.
function createDraftCombatFeedback({dialog,getBoard,actorNode}){
  const root=document.createElement('div');root.id='playCombatFeedback';root.hidden=true;root.innerHTML='<div class="draft-combat-flash"></div><div id="playCombatDice" role="status" aria-live="polite"><div class="draft-dice-label"></div><div class="draft-dice-context"></div><div class="draft-dice-wrap"><div class="draft-dice-cube"></div></div><div class="draft-dice-result"></div></div>';dialog.append(root)
  const dice=root.querySelector('#playCombatDice'),cube=root.querySelector('.draft-dice-cube'),label=root.querySelector('.draft-dice-label'),context=root.querySelector('.draft-dice-context'),result=root.querySelector('.draft-dice-result'),flash=root.querySelector('.draft-combat-flash'),layer=document.createElement('div');layer.id='playCombatImpacts';getBoard().append(layer)
  let timers=new Set(),generation=0,affected=new Set(),sounds=new Set()
  function later(fn,time){const token=generation,id=setTimeout(()=>{timers.delete(id);if(token===generation)fn()},time);timers.add(id)}
  function cancel(){generation++;for(const timer of timers)clearTimeout(timer);timers.clear();for(const node of affected)node.classList.remove('draft-token-hit','draft-token-heal');affected.clear();for(const sound of sounds){sound.pause();sound.removeAttribute('src');sound.load()}sounds.clear();getBoard().classList.remove('draft-combat-shake');dialog.classList.remove('draft-feedback-running','draft-dice-showing');layer.replaceChildren();cube.replaceChildren();cube.className='draft-dice-cube';cube.style.removeProperty('transform');label.textContent='';context.textContent='';result.textContent='';root.hidden=true;dice.hidden=true;flash.className='draft-combat-flash';dice.className='';for(const attr of ['data-phase','data-roll','data-sides'])dice.removeAttribute(attr)}
  function sound(file){const audio=new Audio('audio/'+file);sounds.add(audio);let volume=.8;try{const saved=parseFloat(localStorage.getItem('rpg_effects_volume'));if(Number.isFinite(saved))volume=Math.max(0,Math.min(1,saved))}catch{}audio.volume=.8*.35*volume;audio.play().catch(()=>{});audio.addEventListener('ended',()=>{audio.removeAttribute('src');audio.load();sounds.delete(audio)},{once:true})}
  function impacts(items,reduced){
    const board=getBoard().getBoundingClientRect(),counts=new Map()
    for(const item of items){const token=actorNode(item.targetId);if(!token)continue;const bounds=token.getBoundingClientRect(),bubble=document.createElement('div'),index=counts.get(item.targetId) || 0;counts.set(item.targetId,index+1);bubble.className='draft-impact-number draft-impact-'+item.kind+(reduced?' draft-impact-static':'');bubble.dataset.targetId=item.targetId;bubble.dataset.amount=String(item.amount);bubble.textContent=item.kind==='damage'?(item.amount?'−'+item.amount+' PV'+(item.poison?' · Poison':''):item.absorbed?'Bloqué · '+item.absorbed:'Protégé'):item.kind==='heal'?'+'+item.amount+' PV':'Bouclier +'+item.amount;bubble.style.left=Math.max(40,Math.min(board.width-40,bounds.x+bounds.width/2-board.x))+'px';bubble.style.top=Math.max(36,Math.min(board.height-20,bounds.y-board.y))-index*24+'px';layer.append(bubble)
      if(item.amount>0&&item.kind!=='shield'){const cls=item.kind==='damage'?'draft-token-hit':'draft-token-heal';token.classList.add(cls);affected.add(token);later(()=>token.classList.remove(cls),450)}
    }
  }
  function play(event,items=[],onImpact=()=>{}){
    cancel();const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches,hasRoll=!!event?.ability,impactDelay=hasRoll?(reduced?450:1500):0;root.hidden=false;dialog.classList.add('draft-feedback-running');dialog.classList.toggle('draft-dice-showing',hasRoll);dice.hidden=!hasRoll
    const impact=()=>{dialog.classList.remove('draft-dice-showing');dice.classList.add('leaving');later(()=>dice.hidden=true,200);impacts(items,reduced);if(!event?.failed)onImpact()};if(!hasRoll){impact();return {duration:reduced?900:1400,impactDelay:0}}
    if(!event.failed||items.length)later(impact,impactDelay)
    const faces=[1,6,3,4,5,2],rotations={1:[0,0],2:[90,0],3:[0,-90],4:[0,90],5:[-90,0],6:[0,180]},landing=(event.roll-1)%6+1
    for(const [index,value]of faces.entries()){const face=document.createElement('div');face.className='draft-dice-face draft-dice-face-'+index;face.textContent=String(value);face.dataset.face=String(value);cube.append(face)}
    label.textContent=event.name+' — D'+event.ability.dice;context.textContent=campaignAbilityAnnouncement(event.ability,event.name);dice.dataset.roll=String(event.roll);dice.dataset.sides=String(event.ability.dice);dice.dataset.phase='rolling';if(!reduced)cube.classList.add('rolling')
    function reveal(){cube.classList.remove('rolling');cube.querySelector('[data-face="'+landing+'"]').textContent=String(event.roll);const [x,y]=rotations[landing];cube.style.transform='rotateX('+x+'deg) rotateY('+y+'deg)';dice.dataset.phase='result';result.textContent=event.failed?'1 · Échec critique':event.critical?'✦ '+event.roll+' · Critique ! ✦':String(event.roll);dice.classList.toggle('crit',event.critical);dice.classList.toggle('fail',event.failed)
      if(event.critical||event.failed){sound(event.failed?'critfail.mp3':'crit.mp3');if(!reduced){flash.classList.add(event.failed?'red':'gold');getBoard().classList.add('draft-combat-shake');later(()=>{getBoard().classList.remove('draft-combat-shake');flash.className='draft-combat-flash'},400)}}
    }
    if(reduced)reveal();else later(reveal,1100)
    return {duration:event.failed&&!items.length?(reduced?900:2400):impactDelay+(reduced?900:1500),impactDelay}
  }
  dialog.addEventListener('close',cancel);window.addEventListener('pagehide',cancel)
  return {play,cancel}
}
