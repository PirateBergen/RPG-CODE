/* Generated from src/source-map.json by tools/build-source.cjs. Edit the source files, then rebuild. */
// Espace autonome : aucune clé ni connexion de partie.
function createLocalCampaignDraftStore(storage) {
  const prefix = "rpg-campaign-editor:v1:draft:"
  const key = id => {
    if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) throw Error("Identifiant de brouillon invalide")
    return prefix + id
  }
  function get(id) {
    const raw = storage.getItem(key(id))
    if (raw === null) return null
    const record = JSON.parse(raw)
    if (!record || record.version !== 1 || record.draftId !== id || !Number.isSafeInteger(record.revision) || record.revision < 1 || !Number.isFinite(record.createdAt) || !Number.isFinite(record.updatedAt)) throw Error("Brouillon local illisible")
    return {...record, definition:createCampaignDefinition(record.definition)}
  }
  return {
    get,
    list() {
      const drafts = [], issues = []
      for (let i=0;i<storage.length;i++) {
        const name=storage.key(i)
        if (!name?.startsWith(prefix)) continue
        try { drafts.push(get(name.slice(prefix.length))) } catch { issues.push(name) }
      }
      return {drafts:drafts.sort((a,b)=>b.updatedAt-a.updatedAt),issues}
    },
    save(record) {
      const definition=createCampaignDefinition(record.definition), previous=get(record.draftId)
      if ((previous?.revision || 0) !== record.revision) throw Error("Ce brouillon a changé dans un autre onglet. Exportez vos modifications avant de le rouvrir.")
      const now=Date.now(), next={version:1,draftId:record.draftId,revision:record.revision+1,createdAt:previous?.createdAt || now,updatedAt:now,definition}
      storage.setItem(key(record.draftId),JSON.stringify(next))
      return next
    },
    remove(record) {
      if (get(record.draftId)?.revision !== record.revision) throw Error("Ce brouillon a changé dans un autre onglet. Rouvrez-le avant de le supprimer.")
      storage.removeItem(key(record.draftId))
    }
  }
}
function createDraftAudioStore(){
  let opening=null
  function database(){if(!opening)opening=new Promise((resolve,reject)=>{const request=indexedDB.open('rpg-campaign-editor-audio-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('files');request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)};request.onerror=()=>{opening=null;reject(Error('Le stockage audio du navigateur est indisponible. Conservez vos fichiers originaux.'))};request.onblocked=()=>{opening=null;reject(Error('Fermez les autres onglets de l’éditeur pour ouvrir le stockage audio.'))}});return opening}
  async function run(mode,action){const db=await database();return new Promise((resolve,reject)=>{const transaction=db.transaction('files',mode),request=action(transaction.objectStore('files'));transaction.oncomplete=()=>resolve(request.result);transaction.onerror=transaction.onabort=()=>reject(Error('Impossible de conserver ce son dans le navigateur. Vérifiez l’espace disponible et gardez le fichier original.'))})}
  return {get:hash=>run('readonly',store=>store.get(hash)),put:(hash,blob)=>run('readwrite',store=>store.put(blob,hash))}
}
async function readDraftAudioFile(file){
  const extension=file.name.split('.').pop().toLowerCase(),mime={mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4'}[extension]
  if(!mime||file.size<1||file.size>50*1024*1024)throw Error('Choisissez un fichier MP3, WAV, OGG ou M4A de 50 Mo maximum.')
  const bytes=await file.arrayBuffer(),digest=await crypto.subtle.digest('SHA-256',bytes),sha256=Array.from(new Uint8Array(digest)).map(byte=>byte.toString(16).padStart(2,'0')).join(''),blob=new Blob([bytes],{type:mime})
  const url=URL.createObjectURL(blob),test=new Audio();test.preload='metadata'
  try{await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Ce fichier audio ne peut pas être lu par ce navigateur.')),15000);test.onloadedmetadata=()=>{clearTimeout(timeout);resolve()};test.onerror=()=>{clearTimeout(timeout);reject(Error('Fichier audio illisible ou format non pris en charge.'))};test.src=url})}finally{test.onloadedmetadata=test.onerror=null;test.pause();test.removeAttribute('src');test.load();URL.revokeObjectURL(url)}
  return {sha256,mime,blob,fileName:file.name,bytes:file.size}
}
function createDraftMapAudioPlayer({resolveSource,createAudio=()=>new Audio(),revoke=url=>URL.revokeObjectURL(url)}){
  const audio=createAudio();audio.loop=true;audio.volume=.5;let key=null,url=null,disposable=false,generation=0
  function release(){audio.pause();audio.removeAttribute('src');audio.load();if(url&&disposable)revoke(url);key=null;url=null;disposable=false}
  return {
    async play(track){const token=++generation;if(!track){release();return}const next=draftAudioTrackKey(track);if(key===next&&url){if(audio.paused)try{await audio.play()}catch(error){if(token===generation)throw error}return}let source;try{source=await resolveSource(track)}catch(error){if(token===generation)release();if(token===generation)throw error;return}if(token!==generation){if(source.disposable)revoke(source.url);return}release();key=next;url=source.url;disposable=!!source.disposable;audio.src=url;try{await audio.play()}catch(error){if(token===generation)throw error}},
    pause(){generation++;audio.pause()},stop(){generation++;release()},setVolume(value){audio.volume=Math.min(1,Math.max(0,Number(value)||0))},currentKey:()=>key
  }
}
// The original map fade, cadre.png banner and portals, isolated from live sessions.
function createDraftMapTransition(dialog){
  const root=document.createElement('div');root.id='playMapTransition';root.hidden=true;root.setAttribute('aria-live','polite');root.innerHTML='<div class="draft-map-fade"></div><div class="draft-location-banner" hidden><div class="draft-location-particles"></div><div class="draft-location-paper"><span class="draft-location-text"></span></div></div>';dialog.append(root)
  const fade=root.querySelector('.draft-map-fade'),banner=root.querySelector('.draft-location-banner'),paper=root.querySelector('.draft-location-paper'),text=root.querySelector('.draft-location-text'),particles=root.querySelector('.draft-location-particles')
  let timers=new Set(),pending=null,sound=null,portals=[],generation=0
  function later(fn,delay){const token=generation,id=setTimeout(()=>{timers.delete(id);if(token===generation)fn()},delay);timers.add(id)}
  function stop(){generation++;for(const timer of timers)clearTimeout(timer);timers.clear();pending=null;if(sound){sound.pause();sound.removeAttribute('src');sound.load();sound=null}for(const portal of portals)portal.remove();portals=[];particles.replaceChildren();text.textContent='';root.hidden=true;root.removeAttribute('data-phase');banner.hidden=true;banner.classList.remove('visible');paper.classList.remove('open');fade.classList.remove('covered')}
  function apply(){const run=pending;pending=null;run?.()}
  function finish(){apply();stop()}
  function run({name,commit}){
    stop();pending=commit;root.hidden=false;root.dataset.phase='covering';const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Start on the user's gesture. This is an effect channel; map music stays independent.
    sound=new Audio('audio/parchemin.mp3');let volume=.8;try{const saved=parseFloat(localStorage.getItem('rpg_effects_volume'));if(Number.isFinite(saved))volume=Math.max(0,Math.min(1,saved))}catch{}sound.volume=.8*.35*volume;sound.play().catch(()=>{})
    void fade.offsetWidth;fade.classList.add('covered')
    later(()=>{apply();root.dataset.phase='revealing';if(!reduced)for(const token of dialog.querySelectorAll('#playPreviewTokens .prep-token')){const portal=document.createElement('div');portal.className='draft-map-portal';token.append(portal);portals.push(portal)}},reduced?50:800)
    later(()=>fade.classList.remove('covered'),reduced?100:1200)
    later(()=>{
      root.dataset.phase='banner';banner.hidden=false;void banner.offsetWidth;banner.classList.add('visible')
      if(!reduced)for(let i=0;i<20;i++){const particle=document.createElement('i');particle.className='draft-location-particle';particle.style.left=Math.random()*100+'%';particle.style.animationDuration=(2+Math.random()*2)+'s';particles.append(particle)}
      later(()=>paper.classList.add('open'),reduced?0:200)
      const chars=Array.from(String(name || ''));later(()=>{if(reduced){text.textContent=chars.join('');return}let index=0;function type(){if(index<chars.length){text.textContent+=chars[index++];later(type,70)}}type()},reduced?0:800)
      later(()=>{banner.classList.remove('visible');paper.classList.remove('open');root.dataset.phase='leaving';later(stop,reduced?150:1000)},Math.max(5000,800+chars.length*70+1200))
    },reduced?150:2320)
    later(()=>{for(const portal of portals)portal.remove();portals=[]},reduced?100:2300)
  }
  dialog.addEventListener('cancel',event=>{if(event.target===dialog&&!event.defaultPrevented&&!root.hidden){event.preventDefault();finish()}})
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!root.hidden&&event.target.closest('dialog')===dialog){event.preventDefault();event.stopPropagation();finish()}})
  dialog.addEventListener('close',stop);window.addEventListener('pagehide',stop)
  return {run,finish,cancel:stop,isActive:()=>!root.hidden}
}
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
// Read-only turn presentation. Wait for attacks and modal introductions to finish.
function createDraftCombatTurnPresentation({dialog,getDefinition,getState,getBoard,isBusy,isBlocked}){
  const banner=document.createElement('div');banner.id='playCombatTurnBanner';banner.hidden=true;banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');banner.innerHTML='<img class="draft-turn-portrait" alt=""><div class="draft-turn-copy"><div class="draft-turn-label"></div><div class="draft-turn-name"></div></div>';dialog.append(banner)
  const portrait=banner.querySelector('img'),label=banner.querySelector('.draft-turn-label'),name=banner.querySelector('.draft-turn-name');let fadeTimer=null,hideTimer=null,lastKey=null,lastRound=0,lastEncounter=null
  portrait.addEventListener('error',()=>{if(portrait.getAttribute('src')!=='images/draft-hero.svg')portrait.src='images/draft-hero.svg';else portrait.hidden=true})
  function tokens(){return getBoard().querySelectorAll('[data-token-id],[data-enemy-id]')}
  function mark(actorId){for(const token of tokens()){const active=!!actorId&&(token.dataset.actorId || token.dataset.enemyId)===actorId;token.classList.toggle('draft-active-turn',active);if(active)token.setAttribute('aria-current','true');else token.removeAttribute('aria-current')}}
  function hide(){clearTimeout(fadeTimer);clearTimeout(hideTimer);fadeTimer=hideTimer=null;banner.hidden=true;banner.classList.remove('leaving');dialog.classList.remove('draft-turn-announcing')}
  function reset(){hide();mark(null);lastKey=null;lastRound=0;lastEncounter=null;portrait.removeAttribute('src');name.textContent=label.textContent='';for(const key of ['actorId','round','turn','newRound'])delete banner.dataset[key]}
  function sync(){
    if(!dialog.open){reset();return}const state=getState(),combat=state.combat,play=combat?.play;if(!combat?.active||!play||play.outcome||combat.returned){reset();return}
    if(isBusy()||isBlocked()){hide();mark(null);return}
    const definition=getDefinition(),actor=campaignTrialCurrent(definition,state);if(!actor||actor.actor.hp<=0){hide();mark(null);return}mark(actor.id)
    const encounter=combat.enemies[0]?.id,key=encounter+':'+state.round+':'+play.turn+':'+actor.id;if(key===lastKey)return
    const newRound=encounter!==lastEncounter||state.round!==lastRound;lastKey=key;lastEncounter=encounter;lastRound=state.round;hide()
    const base=actor.side==='heroes'?definition.characters.find(item=>item.id===actor.refId):definition.bestiary?.find(item=>item.id===actor.refId),image=base?.appearance?.portrait || base?.portrait || 'images/draft-hero.svg';portrait.hidden=false;if(portrait.getAttribute('src')!==image)portrait.src=image
    label.textContent=(newRound?'Nouveau round · ':'Round ')+state.round;name.textContent='Au tour de '+actor.name;banner.title=label.textContent+' — '+name.textContent;banner.dataset.actorId=actor.id;banner.dataset.round=String(state.round);banner.dataset.turn=String(play.turn);banner.dataset.newRound=String(newRound);banner.style.setProperty('--turn-color',actor.side==='enemies'?'#ff8080':'#f3ddb0');banner.classList.toggle('round-start',newRound);banner.hidden=false;dialog.classList.add('draft-turn-announcing')
    fadeTimer=setTimeout(()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){hide();return}banner.classList.add('leaving');hideTimer=setTimeout(hide,600)},2200)
  }
  dialog.addEventListener('close',reset);window.addEventListener('pagehide',reset)
  return {sync,reset}
}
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
// Presentation only: receives the gains already resolved by a reward command.
function createDraftRewardPresentation({getDefinition}){
  const dialog=document.createElement('dialog');dialog.id='draftRewardPresentation';dialog.setAttribute('aria-labelledby','draftRewardTitle');dialog.innerHTML='<div class="draft-reward-light" aria-hidden="true"></div><div id="draftRewardParticles" aria-hidden="true"></div><p id="draftRewardMode"></p><h2 id="draftRewardTitle">Récompense reçue</h2><p id="draftRewardMessage"></p><img id="draftRewardArtwork" alt="Illustration de la récompense" hidden><div id="draftRewardRecipients"></div><button type="button" id="draftRewardClose">Continuer · Échap</button>';document.body.append(dialog);const $=id=>dialog.querySelector('#'+id),sounds=new Set(),timers=new Set();let generation=0
  function later(fn,delay){const token=generation,id=setTimeout(()=>{timers.delete(id);if(token===generation)fn()},delay);timers.add(id)}
  function cleanup(){generation++;for(const timer of timers)clearTimeout(timer);timers.clear();for(const sound of sounds){sound.pause();sound.removeAttribute('src');sound.load()}sounds.clear();$('draftRewardParticles').replaceChildren();$('draftRewardRecipients').replaceChildren();$('draftRewardArtwork').removeAttribute('src');$('draftRewardArtwork').hidden=true;dialog.classList.remove('level-up')}
  function sound(file){const audio=new Audio('audio/'+file);sounds.add(audio);let volume=.8;try{const stored=parseFloat(localStorage.getItem('rpg_effects_volume'));if(Number.isFinite(stored))volume=Math.max(0,Math.min(1,stored))}catch{}audio.volume=.8*.35*volume;audio.play().catch(()=>{})}
  function text(parent,tag,value,cls){const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;parent.append(node);return node}
  function open(changes,step,mode){cleanup();const leveled=changes.some(change=>change.after.level>change.before.level),reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;dialog.classList.toggle('level-up',leveled);$('draftRewardMode').textContent=mode==='live'?'GAINS APPLIQUÉS À LA PARTIE D’ESSAI':mode==='test'?'TEST VISUEL · AUCUN GAIN ATTRIBUÉ':'SIMULATION · PARTIE D’ESSAI INCHANGÉE';$('draftRewardTitle').textContent=leveled?'NIVEAU SUPÉRIEUR !':'Récompense reçue';$('draftRewardMessage').textContent=step.text || '';if(step.image){$('draftRewardArtwork').src=step.image;$('draftRewardArtwork').hidden=false}
    for(const change of changes){const actor=getDefinition().characters.find(actor=>actor.id===change.id),card=document.createElement('article');card.className='draft-reward-recipient';card.dataset.actorId=change.id;$('draftRewardRecipients').append(card);const portrait=document.createElement('img');portrait.src=actor?.appearance?.portrait || actor?.portrait || 'images/draft-hero.svg';portrait.alt='';portrait.addEventListener('error',()=>portrait.hidden=true,{once:true});card.append(portrait);text(card,'h3',change.name);if(change.after.level>change.before.level)text(card,'p','Niveau '+change.before.level+' → '+change.after.level,'draft-reward-level')
      text(card,'p',[change.xp?'+'+change.xp+' XP':'',change.gold?'+'+change.gold+' or':'',change.itemName?change.itemName+' × '+change.quantity:''].filter(Boolean).join(' · '),'draft-reward-gains')
      const before=campaignRewardBar(change.before.xp),after=campaignRewardBar(change.after.xp),track=document.createElement('div'),fill=document.createElement('div');track.className='draft-reward-xp';fill.className='draft-reward-xp-fill';fill.style.width=(reduced?after.percent:before.percent)+'%';track.setAttribute('role','progressbar');track.setAttribute('aria-label','XP de '+change.name);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(Math.round(after.percent)));track.append(fill);card.append(track);const finalCaption=after.level===1000?'Niveau maximum':(change.after.xp-after.start)+' / '+(after.end-after.start)+' XP vers le niveau '+(after.level+1),caption=text(card,'small',!reduced&&change.after.level>change.before.level?'Passage au niveau '+after.level:finalCaption);if(!reduced)later(()=>{fill.style.width=change.after.level>change.before.level?'100%':after.percent+'%';if(change.after.level>change.before.level)later(()=>{fill.style.transition='none';fill.style.width='0%';caption.textContent=finalCaption;later(()=>{fill.style.removeProperty('transition');fill.style.width=after.percent+'%'},50)},650)},50)
    }
    if(leveled&&!reduced)for(let i=0;i<20;i++){const particle=document.createElement('i');particle.style.setProperty('--i',i);$('draftRewardParticles').append(particle)}
    if(!dialog.open)dialog.showModal();$('draftRewardClose').focus({preventScroll:true});if(leveled)sound('lvlup.mp3');else if(changes.some(change=>change.gold))sound('coin.mp3')
  }
  $('draftRewardClose').addEventListener('click',()=>dialog.close());dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dialog.close()}});dialog.addEventListener('close',cleanup);window.addEventListener('pagehide',cleanup)
  return {open,close(){if(dialog.open)dialog.close();else cleanup()}}
}
// User-selected raster images are decoded locally and reduced before being embedded.
async function readDraftImage(file,{maxSide=900,maxLength=400000,preserveTransparency=false}={}) {
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('Choisissez une image PNG, JPEG ou WebP de 10 Mo maximum.')
  const bitmap=await createImageBitmap(file)
  try {
    if(bitmap.width*bitmap.height>40000000)throw Error('Cette image est trop grande. Choisissez une version plus petite.')
    let size=maxSide, result=''
    do {
      const ratio=Math.min(1,size/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas')
      canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
      const ctx=canvas.getContext('2d');if(!preserveTransparency){ctx.fillStyle='#19232d';ctx.fillRect(0,0,canvas.width,canvas.height)}ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
      result=canvas.toDataURL(preserveTransparency?'image/png':'image/jpeg',.82);size=Math.floor(size*.75)
    }while(result.length>maxLength && size>=150)
    if(result.length>maxLength)throw Error('Image trop volumineuse après réduction.')
    return result
  }finally{bitmap.close()}
}
function createDraftCharacterProfile() {
  const $=id=>document.getElementById(id)
  let appearance={},generation=0,pending=0
  const sequences={portrait:0,fullBody:0}
  function preview(key) {
    const image=$(key+'Preview');image.hidden=!appearance[key];if(appearance[key])image.src=appearance[key];else image.removeAttribute('src')
    $(key+'Remove').disabled=!appearance[key]
  }
  function addInfo(item={label:'',value:''}) {
    if($('customInfo').children.length>=30)throw Error('30 informations personnalisées maximum.')
    const row=document.createElement('fieldset'),legend=document.createElement('legend'),label=document.createElement('input'),value=document.createElement('textarea'),remove=document.createElement('button'),labelTitle=document.createElement('label'),valueTitle=document.createElement('label')
    legend.textContent='Information personnalisée';label.maxLength=100;label.required=true;label.value=item.label;value.maxLength=2000;value.rows=3;value.value=item.value
    labelTitle.textContent='Intitulé (ex. : origine, don, idéal)';valueTitle.textContent='Contenu';labelTitle.append(label);valueTitle.append(value)
    remove.type='button';remove.textContent='Retirer cette information';remove.addEventListener('click',()=>row.remove());row.append(legend,labelTitle,valueTitle,remove);$('customInfo').append(row)
  }
  $('addCustomInfo').addEventListener('click',()=>{try{addInfo()}catch(e){$('characterError').textContent=e.message}})
  for(const key of ['portrait','fullBody']) {
    $(key+'File').addEventListener('change',async()=>{
      const file=$(key+'File').files[0],token=generation;$(key+'File').value='';if(!file)return
      const sequence=++sequences[key]
      pending++;$('characterError').textContent='Préparation de l’image…'
      try{const data=await readDraftImage(file);if(token===generation&&sequence===sequences[key]){appearance[key]=data;preview(key);$('characterError').textContent=''}}
      catch(e){if(token===generation&&sequence===sequences[key])$('characterError').textContent=e.message || 'Impossible de lire cette image.'}
      finally{if(token===generation)pending--}
    })
    $(key+'Remove').addEventListener('click',()=>{sequences[key]++;appearance={...appearance};delete appearance[key];preview(key)})
  }
  return {
    open(c){generation++;pending=0;appearance={...c.appearance};$('characterRace').value=c.race || '';$('characterClass').value=c.class || '';
      for(const option of $('characterAlignment').querySelectorAll('[data-custom]'))option.remove()
      if(c.alignment&&![...$('characterAlignment').options].some(option=>option.value===c.alignment)){const option=document.createElement('option');option.value=c.alignment;option.textContent=c.alignment;option.dataset.custom='true';$('characterAlignment').append(option)}
      $('characterAlignment').value=c.alignment || '';$('customInfo').replaceChildren();(c.customInfo || []).forEach(addInfo);for(const key of ['portrait','fullBody']){$(key+'File').value='';preview(key)}},
    read(){if(pending)throw Error('Attendez la fin de la préparation des images.');return {race:$('characterRace').value.trim(),class:$('characterClass').value.trim(),alignment:$('characterAlignment').value,customInfo:[...$('customInfo').children].map(row=>({label:row.querySelector('input').value.trim(),value:row.querySelector('textarea').value})),appearance}}
  }
}
function draftImageMotionAnchors(stage,actor=null,target=null){const bounds=stage.getBoundingClientRect(),point=(node,fallback)=>{if(!node||node.hidden||!node.getClientRects().length||!bounds.width||!bounds.height)return fallback;const rect=node.getBoundingClientRect();return {x:(rect.x+rect.width/2-bounds.x)*100/bounds.width,y:(rect.y+rect.height/2-bounds.y)*100/bounds.height}};return {actor:point(actor,{x:20,y:52}),target:point(target,{x:80,y:52})}}
function createDraftImageMotionPlayer(layer){
  let motion=null,image=null,definition=null,generation=0,progress=0,fromPoint=null,toPoint=null
  const style=point=>({left:point.x+'%',top:point.y+'%',transform:'translate(-50%, -50%) rotate('+point.rotation+'deg) scale('+point.scale/100+')',opacity:String(point.opacity)})
  function stop(){generation++;motion?.cancel();motion=null;image=null;definition=null;progress=0;layer.replaceChildren()}
  function play(input,{anchors={},onFinish=()=>{}}={}){
    stop();definition=createCampaignImageAnimation(input);const token=generation,from=campaignImagePoint(definition.from,anchors),to=campaignImagePoint(definition.to,anchors);fromPoint=from;toPoint=to;image=document.createElement('img');image.className='draft-motion-image';image.src=definition.image;image.alt='Image animée';image.draggable=false;layer.append(image)
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){Object.assign(image.style,style(to));progress=1;onFinish();return}
    motion=image.animate([style(from),style(to)],{duration:definition.duration,easing:definition.easing,fill:'forwards'});motion.finished.then(()=>{if(token===generation){progress=1;onFinish()}}).catch(()=>{})
  }
  function seek(value){if(!definition||!image)return;progress=Math.max(0,Math.min(1,value));if(motion){motion.pause();motion.currentTime=definition.duration*progress}else{const point=Object.fromEntries(['x','y','scale','rotation','opacity'].map(key=>[key,fromPoint[key]+(toPoint[key]-fromPoint[key])*progress]));Object.assign(image.style,style(point))}}
  return {play,stop,seek,getProgress:()=>motion?Math.max(0,Math.min(1,Number(motion.currentTime || 0)/definition.duration)):progress,isPlaying:()=>motion?.playState==='running'}
}
function createDraftAnimationWorkshop({getDefinition}){
  const $=id=>document.getElementById(id),dialog=$('animationWorkshop'),stage=$('motionWorkshopStage'),handle=$('motionWorkshopHandle'),player=createDraftImageMotionPlayer($('motionWorkshopLayer'))
  let data=null,selected='from',apply=null,generation=0,request=0,pending=false,drag=null,frame=null
  const anchors={actor:{x:20,y:52},target:{x:80,y:52}},point=()=>data[selected],resolved=key=>campaignImagePoint(data[key],anchors)
  function error(message=''){$('motionWorkshopError').textContent=message}
  function stop(){player.stop();cancelAnimationFrame(frame);frame=null;handle.hidden=!data?.image;$('motionWorkshopProgress').value=0;$('motionWorkshopPlayState').textContent='Position '+(selected==='from'?'de départ':'d’arrivée')}
  function draw(){
    if(!data)return;const from=resolved('from'),to=resolved('to'),current=resolved(selected)
    for(const [id,value]of [['motionGhostFrom',from],['motionGhostTo',to]]){$(id).style.left=value.x+'%';$(id).style.top=value.y+'%'}
    const path=$('motionWorkshopPath');path.setAttribute('x1',from.x);path.setAttribute('y1',from.y);path.setAttribute('x2',to.x);path.setAttribute('y2',to.y)
    handle.style.left=current.x+'%';handle.style.top=current.y+'%';handle.style.transform='translate(-50%, -50%) rotate('+current.rotation+'deg) scale('+current.scale/100+')';handle.style.opacity=Math.max(.25,current.opacity)
    $('motionWorkshopScaleValue').textContent=current.scale+' %';$('motionWorkshopRotationValue').textContent=current.rotation+'°';$('motionWorkshopOpacityValue').textContent=Math.round(current.opacity*100)+' %'
    handle.hidden=!data.image;if(data.image){if($('motionWorkshopImage').getAttribute('src')!==data.image)$('motionWorkshopImage').src=data.image;}else $('motionWorkshopImage').removeAttribute('src');$('motionWorkshopApply').disabled=pending||!data.image;$('motionWorkshopPlay').disabled=pending||!data.image;$('motionWorkshopProgress').disabled=!data.image
  }
  function controls(){$('motionWorkshopControls').setAttribute('aria-labelledby',selected==='from'?'motionWorkshopFrom':'motionWorkshopTo');const value=point();$('motionWorkshopAnchor').value=value.anchor;$('motionWorkshopX').min=$('motionWorkshopY').min=value.anchor==='scene'?0:-100;for(const [id,key]of [['motionWorkshopX','x'],['motionWorkshopY','y'],['motionWorkshopScale','scale'],['motionWorkshopRotation','rotation']])$(id).value=value[key];$('motionWorkshopOpacity').value=value.opacity*100;for(const [id,key]of [['motionWorkshopFrom','from'],['motionWorkshopTo','to']]){$(id).setAttribute('aria-selected',String(selected===key));$(id).tabIndex=selected===key?0:-1}draw()}
  function select(key){selected=key;stop();controls();error()}
  function setPosition(x,y){const base=point().anchor==='scene'?{x:0,y:0}:anchors[point().anchor];point().x=Math.round((Math.max(0,Math.min(100,x))-base.x)*100)/100;point().y=Math.round((Math.max(0,Math.min(100,y))-base.y)*100)/100;$('motionWorkshopX').value=point().x;$('motionWorkshopY').value=point().y;draw()}
  function coords(event){const bounds=stage.getBoundingClientRect();return {x:(event.clientX-bounds.left)*100/bounds.width,y:(event.clientY-bounds.top)*100/bounds.height}}
  handle.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();event.stopPropagation();stop();handle.focus({preventScroll:true});const cursor=coords(event),center=resolved(selected);drag={id:event.pointerId,dx:cursor.x-center.x,dy:cursor.y-center.y};handle.setPointerCapture(event.pointerId)})
  handle.addEventListener('pointermove',event=>{if(drag?.id!==event.pointerId)return;const cursor=coords(event);setPosition(cursor.x-drag.dx,cursor.y-drag.dy)})
  for(const type of ['pointerup','pointercancel'])handle.addEventListener(type,()=>drag=null)
  handle.addEventListener('keydown',event=>{const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!delta)return;event.preventDefault();stop();const current=resolved(selected),factor=event.shiftKey?5:1;setPosition(current.x+delta[0]*factor,current.y+delta[1]*factor)})
  stage.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;event.preventDefault();stop();const cursor=coords(event);setPosition(cursor.x,cursor.y)})
  $('motionWorkshopFrom').addEventListener('click',()=>select('from'));$('motionWorkshopTo').addEventListener('click',()=>select('to'))
  for(const id of ['motionWorkshopFrom','motionWorkshopTo'])$(id).addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();select(event.key==='Home'?'from':event.key==='End'?'to':selected==='from'?'to':'from');$(selected==='from'?'motionWorkshopFrom':'motionWorkshopTo').focus()}})
  $('motionWorkshopAnchor').addEventListener('change',()=>{stop();const current=resolved(selected),anchor=$('motionWorkshopAnchor').value;Object.assign(point(),{anchor,x:anchor==='scene'?current.x:0,y:anchor==='scene'?current.y:0});controls()})
  for(const [id,key,factor]of [['motionWorkshopX','x',1],['motionWorkshopY','y',1],['motionWorkshopScale','scale',1],['motionWorkshopRotation','rotation',1],['motionWorkshopOpacity','opacity',.01]])$(id).addEventListener('input',()=>{stop();point()[key]=$(id).valueAsNumber*factor;draw();error()})
  $('motionWorkshopDuration').addEventListener('input',()=>{stop();data.duration=Math.round($('motionWorkshopDuration').valueAsNumber*1000);error()});$('motionWorkshopEasing').addEventListener('change',()=>{stop();data.easing=$('motionWorkshopEasing').value})
  function background(){const place=getDefinition()?.locations?.find(item=>item.id===$('motionWorkshopMap').value);$('motionWorkshopBackground').hidden=!place?.background;if(place?.background)$('motionWorkshopBackground').src=place.background;else $('motionWorkshopBackground').removeAttribute('src')}
  $('motionWorkshopMap').addEventListener('change',background)
  $('motionWorkshopFile').addEventListener('change',async()=>{const file=$('motionWorkshopFile').files[0];$('motionWorkshopFile').value='';if(!file)return;const token=generation,sequence=++request;pending=true;error('Préparation de l’image…');draw();try{const image=await readDraftImage(file,{maxSide:1200,maxLength:600000,preserveTransparency:true});if(token===generation&&sequence===request){stop();data.image=image;draw();error()}}catch(e){if(token===generation&&sequence===request)error(e.message)}finally{if(token===generation&&sequence===request){pending=false;draw()}}})
  for(const button of document.querySelectorAll('[data-motion-preset]'))button.addEventListener('click',()=>{stop();const preset=button.dataset.motionPreset,base=draftImageAnimationDefaults(preset==='projectile'?'attack':'event',data.image);if(preset==='appear'){base.from={...base.from,x:50,y:50,opacity:0};base.to={...base.to,x:50,y:50,opacity:1}}if(preset==='cross'){base.from={...base.from,x:10,y:50,opacity:1};base.to={...base.to,x:90,y:50,opacity:1}}data={...data,from:base.from,to:base.to};selected='from';controls();error()})
  function progress(){if(!dialog.open)return;$('motionWorkshopProgress').value=Math.round(player.getProgress()*100);if(player.isPlaying())frame=requestAnimationFrame(progress)}
  function play(){try{if(pending)throw Error('Attendez la fin de l’import.');const animation=createCampaignImageAnimation(data);stop();handle.hidden=true;player.play(animation,{anchors,onFinish:()=>{$('motionWorkshopProgress').value=100;$('motionWorkshopPlayState').textContent='Animation terminée'}});if(player.isPlaying())$('motionWorkshopPlayState').textContent='Lecture en cours';frame=requestAnimationFrame(progress);error()}catch(e){error(e.message)}}
  $('motionWorkshopPlay').addEventListener('click',play);$('motionWorkshopStop').addEventListener('click',()=>{stop();draw()});$('motionWorkshopProgress').addEventListener('input',()=>{const value=$('motionWorkshopProgress').valueAsNumber;if(!player.getProgress()&&!$('motionWorkshopLayer').children.length)play();cancelAnimationFrame(frame);player.seek(value/100);$('motionWorkshopProgress').value=value;$('motionWorkshopPlayState').textContent='Position dans l’animation : '+$('motionWorkshopProgress').value+' %'})
  $('motionWorkshopApply').addEventListener('click',()=>{try{if(pending)throw Error('Attendez la préparation de l’image.');const animation=createCampaignImageAnimation(data);apply?.(animation);dialog.close()}catch(e){error(e.message)}})
  $('motionWorkshopCancel').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;request++;pending=false;drag=null;stop();$('motionWorkshopImage').removeAttribute('src');$('motionWorkshopBackground').removeAttribute('src');apply=null;data=null})
  return {open({animation=null,image='',mode='event',title='Atelier d’animation',onApply}){generation++;pending=false;drag=null;data=animation?copyCampaignContent(createCampaignImageAnimation(animation)):draftImageAnimationDefaults(mode,image);apply=onApply;selected='from';$('motionWorkshopTitle').textContent=title;$('motionWorkshopDuration').value=data.duration/1000;$('motionWorkshopEasing').value=data.easing;$('motionWorkshopFile').value='';const select=$('motionWorkshopMap');select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Décor neutre';select.append(blank);for(const place of getDefinition()?.locations || [])if(place.background){const option=document.createElement('option');option.value=place.id;option.textContent=place.name;select.append(option)}select.selectedIndex=select.options.length>1?1:0;background();dialog.showModal();stop();controls();error();$('motionWorkshopFrom').focus({preventScroll:true})}}
}
const DRAFT_CHARACTER_STATS = {force:'Force',charme:'Charme',perspi:'Perspicacité',chance:'Chance',defense:'Défense',hp:'PV maximum',poids:'Capacité d’inventaire'}
function createDraftHero(id, name = 'Nouveau héros') {
  return {id,name,kind:'hero',portrait:'images/draft-hero.svg',stats:{force:10,charme:10,perspi:10,chance:10,defense:10,hp:100,poids:100},mainStat:'force'}
}
// Validate the whole draft before replacing a character; keep identities and dependencies.
function updateDraftCharacter(definition, id, changes) {
  if (!definition.characters.some(c=>c.id===id)) throw Error('Personnage introuvable')
  const profile=Object.fromEntries(['race','class','alignment','customInfo','appearance'].filter(key=>changes[key]!==undefined).map(key=>[key,changes[key]]))
  return createCampaignDefinition({...definition,characters:definition.characters.map(c=>c.id===id?{...c,...profile,name:changes.name,stats:changes.stats,mainStat:changes.mainStat}:c)})
}
function removeDraftCharacter(definition, id) {
  if (!definition.characters.some(c=>c.id===id)) throw Error('Personnage introuvable')
  if (definition.ruleSet || definition.characters.some(c=>c.owner===id) || definition.attacks?.heroes?.[id] || definition.attacks?.heroSpecials?.[id] || definition.story?.cemetery?.players.includes(id)) throw Error('Ce personnage est lié à un compagnon, des attaques ou un scénario. Sa suppression attend l’édition de ces liens.')
  if (definition.characters.filter(c=>c.kind==='hero'&&c.id!==id).length===0) throw Error('Conservez au moins un héros dans la campagne.')
  return createCampaignDefinition({...definition,...withoutDraftActorTokens(definition,'character',id),characters:definition.characters.filter(c=>c.id!==id)})
}
function createDraftCharacterPanel({getDefinition,replaceDefinition,changed,message,guard,onAbilities}) {
  const $=id=>document.getElementById(id), dialog=$('characterDialog'), fields=$('characterStats')
  const profile=createDraftCharacterProfile()
  let selected=null, pendingHero=null
  for(const [key,label] of Object.entries(DRAFT_CHARACTER_STATS)) {
    const wrapper=document.createElement('div'), title=document.createElement('label'),input=document.createElement('input')
    title.htmlFor='stat-'+key;title.textContent=label;input.id='stat-'+key;input.type='number';input.min=key==='hp'?'1':'0';input.step='1';input.required=true
    wrapper.append(title,input);fields.append(wrapper)
    if(!['hp','poids'].includes(key)){const option=document.createElement('option');option.value=key;option.textContent=label;$('characterMainStat').append(option)}
  }
  function render() {
    const list=$('characters');list.replaceChildren()
    for(const c of getDefinition().characters) {
      const row=document.createElement('div'),name=document.createElement('h3'),detail=document.createElement('p'),button=document.createElement('button')
      row.className='character-card';name.textContent=c.name;detail.className='hint';detail.textContent=c.kind==='companion'?'Compagnon de '+getDefinition().characters.find(hero=>hero.id===c.owner)?.name:'Héros · '+(c.stats?c.stats.hp+' PV maximum':'statistiques à définir')
      button.type='button';button.textContent='Modifier';button.setAttribute('aria-label','Modifier '+c.name);button.addEventListener('click',()=>edit(c));row.append(name,detail)
      if(c.appearance?.portrait){const image=document.createElement('img');image.src=c.appearance.portrait;image.alt='Portrait de '+c.name;image.className='hero-avatar';row.prepend(image)}
      const identity=document.createElement('p');identity.className='hint';identity.textContent=[c.race,c.class,c.alignment].filter(Boolean).join(' · ');row.append(identity,button)
      const abilities=document.createElement('button');abilities.type='button';abilities.textContent='Attaques et capacités';abilities.setAttribute('aria-label','Attaques et capacités de '+c.name);abilities.addEventListener('click',()=>onAbilities(c.id));row.append(abilities);list.append(row)
    }
  }
  function edit(c, isNew=false) {
    pendingHero=isNew?c:null
    selected=c.id;$('characterName').value=c.name
    profile.open(c)
    const stats=c.stats || createDraftHero('preview').stats
    for(const key of Object.keys(DRAFT_CHARACTER_STATS))$('stat-'+key).value=stats[key]
    $('characterMainStat').value=c.mainStat || 'force';$('characterError').textContent='';dialog.showModal();$('characterName').focus()
  }
  $('addHero').addEventListener('click',guard(()=>{
    edit(createDraftHero('hero-'+crypto.randomUUID()),true)
  }))
  $('characterCancel').addEventListener('click',()=>dialog.close())
  $('characterForm').addEventListener('submit',event=>{
    event.preventDefault()
    try {
      const name=$('characterName').value.trim();if(!name)throw Error('Saisissez un nom de personnage.')
      const stats=Object.fromEntries(Object.keys(DRAFT_CHARACTER_STATS).map(key=>[key,$('stat-'+key).valueAsNumber]))
      if(Object.values(stats).some(value=>!Number.isSafeInteger(value)))throw Error('Utilisez des nombres entiers pour les statistiques.')
      const d=pendingHero?createCampaignDefinition({...getDefinition(),characters:[...getDefinition().characters,pendingHero]}):getDefinition()
      replaceDefinition(updateDraftCharacter(d,selected,{name,stats,mainStat:$('characterMainStat').value,...profile.read()}));changed();render();dialog.close();message('Fiche modifiée. Enregistrez le brouillon pour la conserver.')
    }catch(error){$('characterError').textContent=error.message}
  })
  $('characterRemove').addEventListener('click',()=>{
    try {
      if(pendingHero){dialog.close();return}
      const next=removeDraftCharacter(getDefinition(),selected)
      if(!window.confirm('Retirer ce personnage et ses pions de préparation du brouillon ?'))return
      replaceDefinition(next);changed();render();dialog.close();message('Personnage retiré du brouillon.')
    }catch(error){$('characterError').textContent=error.message}
  })
  return {render}
}
const DRAFT_LOCATION_TYPES={region:'Région',city:'Ville',village:'Village',wilderness:'Nature / extérieur',dungeon:'Donjon / souterrain',building:'Bâtiment / intérieur',other:'Autre'}
function setDraftLocation(definition,place) {
  const places=definition.locations || [], exists=places.some(item=>item.id===place.id)
  return createCampaignDefinition({...definition,locations:exists?places.map(item=>item.id===place.id?place:item):[...places,place]})
}
function removeDraftLocation(definition,id) {
  if(!definition.locations?.some(place=>place.id===id))throw Error('Lieu introuvable')
  return createCampaignDefinition({...definition,locations:definition.locations.filter(place=>place.id!==id),...(definition.gmActions!==undefined?{gmActions:definition.gmActions.map(action=>({...action,locationIds:action.locationIds.filter(value=>value!==id)}))}:{}),...(definition.npcs!==undefined?{npcs:definition.npcs.map(npc=>npc.locationIds?{...npc,locationIds:npc.locationIds.filter(value=>value!==id)}:npc)}:{}),...(definition.staging!==undefined?{staging:definition.staging.filter(board=>board.locationId!==id)}:{})})
}
function createDraftLocationPanel({getDefinition,replaceDefinition,changed,message,audioLibrary}) {
  const $=id=>document.getElementById(id),dialog=$('locationDialog')
  const contextual=setupDraftLocationHelp(dialog)
  let selected=null,background=null,generation=0,sequence=0,pending=0
  function preview() {
    $('locationBackgroundPreview').hidden=!background
    if(background)$('locationBackgroundPreview').src=background;else $('locationBackgroundPreview').removeAttribute('src')
    $('locationBackgroundRemove').disabled=!background
  }
  function scene(image,name,description) {
    $('locationSceneImage').hidden=!image
    if(image)$('locationSceneImage').src=image;else $('locationSceneImage').removeAttribute('src')
    $('locationSceneTitle').textContent=name || 'Votre lieu';$('locationSceneDescription').textContent=description || '';$('locationScene').showModal();$('locationSceneClose').focus()
  }
  $('locationSceneClose').addEventListener('click',()=>$('locationScene').close());$('locationScene').addEventListener('cancel',event=>{event.preventDefault();$('locationScene').close()})
  $('locationSceneOpen').addEventListener('click',()=>{if(pending){$('locationError').textContent='Attendez la fin de la préparation de l’image.';return}scene(background,$('locationName').value,$('locationDescription').value)})
  $('locationBackgroundFile').addEventListener('change',async()=>{
    const file=$('locationBackgroundFile').files[0],token=generation,request=++sequence;$('locationBackgroundFile').value='';if(!file)return
    pending++;$('locationError').textContent='Préparation de l’image…'
    try{const image=await readDraftImage(file,{maxSide:1920,maxLength:1200000});if(token===generation&&request===sequence){background=image;preview();$('locationError').textContent=''}}
    catch(error){if(token===generation&&request===sequence)$('locationError').textContent=error.message || 'Impossible de lire cette image.'}
    finally{if(token===generation)pending--}
  })
  $('locationBackgroundRemove').addEventListener('click',()=>{sequence++;background=null;preview()})
  for(const [value,label] of Object.entries(DRAFT_LOCATION_TYPES)){const option=document.createElement('option');option.value=value;option.textContent=label;$('locationType').append(option)}
  function edit(place,groupId='') {
    contextual.close()
    generation++;pending=0;background=place?.background || null;$('locationBackgroundFile').value='';preview()
    audioLibrary.fillSelect($('locationAudioSelect'),place?.audioId || '')
    $('locationGroup').replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='À classer';$('locationGroup').append(empty);for(const group of getDefinition().mapGroups || []){const option=document.createElement('option');option.value=group.id;option.textContent=group.name;$('locationGroup').append(option)}$('locationGroup').value=place?.groupId || groupId
    selected=place?.id || null;$('locationName').value=place?.name || '';$('locationType').value=place?.type || 'other';$('locationDescription').value=place?.description || '';$('locationNotes').value=place?.gmNotes || '';$('locationError').textContent='';$('locationRemove').hidden=!place;dialog.showModal();$('locationName').focus()
  }
  function render() {
    const definition=getDefinition(),list=$('locations');list.replaceChildren()
    if(!definition.locations?.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='Aucun lieu créé. Commencez par un village, une forêt ou le premier décor de votre histoire.';list.append(empty)}
    for(const place of definition.locations || []) {
      const card=document.createElement('div'),name=document.createElement('h3'),type=document.createElement('p'),description=document.createElement('p'),button=document.createElement('button')
      card.className='location-card';name.textContent=place.name;type.className='hint';type.textContent=[DRAFT_LOCATION_TYPES[place.type],definition.mapGroups?.find(group=>group.id===place.groupId)?.name].filter(Boolean).join(' · ');description.textContent=place.description || 'Description à imaginer.';description.className='location-description';button.type='button';button.textContent='Modifier';button.setAttribute('aria-label','Modifier le lieu '+place.name);button.addEventListener('click',()=>edit(place));card.append(name,type,description,button)
      if(place.background){const image=document.createElement('img');image.src=place.background;image.alt='Fond du lieu '+place.name;image.className='location-thumbnail';card.prepend(image)}
      const show=document.createElement('button');show.type='button';show.textContent='Aperçu du lieu';show.setAttribute('aria-label','Aperçu du lieu '+place.name);show.addEventListener('click',()=>scene(place.background,place.name,place.description));card.append(show);list.append(card)
    }
    // Existing story maps are references, kept intact until the map editor is available.
    const legacy=$('legacyLocations');legacy.replaceChildren()
    for(const [map,name] of Object.entries(definition.world?.names || {})) {
      const item=document.createElement('li');item.textContent=name || 'Carte sans nom';legacy.append(item)
    }
    $('legacyLocationPanel').hidden=!legacy.children.length
  }
  $('addLocation').addEventListener('click',()=>edit(null))
  $('locationCancel').addEventListener('click',()=>dialog.close())
  $('locationForm').addEventListener('submit',event=>{
    event.preventDefault()
    try {
      if(pending)throw Error('Attendez la fin de la préparation de l’image.')
      const place={id:selected || 'lieu-'+crypto.randomUUID(),name:$('locationName').value.trim(),type:$('locationType').value,description:$('locationDescription').value,gmNotes:$('locationNotes').value,...($('locationAudioSelect').value?{audioId:$('locationAudioSelect').value}:{}),...($('locationGroup').value?{groupId:$('locationGroup').value}:{}),...(background?{background}:{})}
      replaceDefinition(setDraftLocation(getDefinition(),place));changed();render();dialog.close();message('Lieu préparé. Enregistrez le brouillon pour le conserver.')
    }catch(error){$('locationError').textContent=error.message}
  })
  $('locationRemove').addEventListener('click',()=>{
    try {
      if(!selected||!window.confirm('Retirer ce lieu et ses pions de préparation du brouillon ?'))return
      replaceDefinition(removeDraftLocation(getDefinition(),selected));changed();render();dialog.close();message('Lieu retiré du brouillon.')
    }catch(error){$('locationError').textContent=error.message}
  })
  return {render,create:groupId=>edit(null,groupId),edit}
}
function createDraftAbilityProgression() {
  const $=id=>document.getElementById(id)
  function tierRow(tier) {
    const row=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='Palier d’évolution';row.append(legend)
    for(const [key,title,min,max] of [['level','À partir du niveau',2,1000],['powerMin','Nouvelle puissance minimum',0,1000000],['powerMax','Nouvelle puissance maximum',0,1000000]]){
      const label=document.createElement('label'),input=document.createElement('input');label.textContent=title;input.type='number';input.min=min;input.max=max;input.step=1;input.required=true;input.dataset.tierField=key;input.value=tier[key];label.append(input);row.append(label)
    }
    const label=document.createElement('label'),select=document.createElement('select');label.textContent='Intensité visuelle à ce palier'
    for(const [value,text] of [[1,'Douce'],[2,'Normale'],[3,'Forte']]){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option)}
    select.dataset.tierField='intensity';select.value=tier.intensity;label.append(select);row.append(label)
    const remove=document.createElement('button');remove.type='button';remove.textContent='Retirer ce palier';remove.addEventListener('click',()=>row.remove());row.append(remove);$('abilityTiers').append(row)
  }
  $('addAbilityTier').addEventListener('click',()=>{
    const levels=[...$('abilityTiers').querySelectorAll('[data-tier-field=level]')].map(input=>input.valueAsNumber).filter(Number.isFinite),level=Math.max(1,...levels)+1
    if(level>1000){$('abilityError').textContent='Le niveau maximum des paliers est 1 000.';return}
    tierRow({level,powerMin:$('ability-powerMin').valueAsNumber || 0,powerMax:$('ability-powerMax').valueAsNumber || 0,intensity:Number($('abilityIntensity').value)})
  })
  $('abilityAnnouncementMode').addEventListener('change',()=>{$('abilityAnnouncementCustom').hidden=$('abilityAnnouncementMode').value!=='custom'})
  function mode(){const value=$('abilityGrowthMode').value;$('abilityAutomaticGrowth').hidden=value!=='automatic';$('abilityLegacyGrowth').hidden=value!=='legacy';for(const input of $('abilityAutomaticGrowth').querySelectorAll('input'))input.disabled=value!=='automatic';for(const input of $('abilityLegacyGrowth').querySelectorAll('input,select'))input.disabled=value!=='legacy';explain()}
  function explain(){const percent=$('abilityGrowthPercent').valueAsNumber,every=$('abilityGrowthEvery').valueAsNumber,start=$('abilityGrowthStart').valueAsNumber;$('abilityGrowthExample').textContent=Number.isFinite(percent)&&Number.isInteger(every)&&every>0&&Number.isInteger(start)?`Base au niveau ${start} ; +${percent} % au niveau ${start+every} ; +${Math.round(percent*2*10000)/10000} % au niveau ${start+2*every}. Les bonus sont calculés sur la puissance de base, sans multiplication entre eux.`:'Renseignez un pourcentage et un intervalle valides.'}
  $('abilityGrowthMode').addEventListener('change',mode)
  for(const id of ['abilityGrowthPercent','abilityGrowthEvery','abilityGrowthStart'])$(id).addEventListener('input',explain)
  return {
    open(ability){$('abilityTiers').replaceChildren();(ability?.progression || []).forEach(tierRow);$('abilityAnnouncementMode').value=ability?.announcement?.mode || 'auto';$('abilityAnnouncementText').value=ability?.announcement?.text || '';$('abilityAnnouncementCustom').hidden=$('abilityAnnouncementMode').value!=='custom';$('abilityTestLevel').value=1;
      $('abilityGrowthMode').querySelector('[value=legacy]')?.remove();if(ability?.progression?.length){const option=document.createElement('option');option.value='legacy';option.textContent='Paliers existants (conservés)';$('abilityGrowthMode').append(option)}
      $('abilityGrowthMode').value=ability?.growth?'automatic':ability?.progression?.length?'legacy':'fixed';$('abilityGrowthPercent').value=ability?.growth?.percent ?? 2;$('abilityGrowthEvery').value=ability?.growth?.every ?? 2;$('abilityGrowthStart').value=ability?.growth?.startLevel ?? 1;mode()},
    read(){const value=$('abilityGrowthMode').value;return {announcement:{mode:$('abilityAnnouncementMode').value,text:$('abilityAnnouncementText').value},...(value==='automatic'?{growth:{percent:$('abilityGrowthPercent').valueAsNumber,every:$('abilityGrowthEvery').valueAsNumber,startLevel:$('abilityGrowthStart').valueAsNumber}}:{}),...(value==='legacy'?{progression:[...$('abilityTiers').children].map(row=>Object.fromEntries([...row.querySelectorAll('[data-tier-field]')].map(input=>[input.dataset.tierField,input.type==='number'?input.valueAsNumber:Number(input.value)])))}:{})}}
  }
}
const DRAFT_SEQUENCE_LABELS={none:'Aucun effet',slash:'Entaille',projectile:'Projectile',fire:'Flammes',frost:'Givre',lightning:'Éclair',heal:'Halo de soin',shield:'Bouclier',smoke:'Brume',swarm:'Nuée',beam:'Rayon',wave:'Vague',explosion:'Explosion',mark:'Marque au sol'}
function draftSequenceModel(model,color='#d8b477') {
  const phase=(effect,duration,extra={})=>({enabled:true,effect,duration,color,size:100,direction:'forward',darken:false,shake:false,flash:false,images:[],...extra})
  const models={physical:[phase('none',600),phase('slash',700),phase('explosion',600,{shake:true})],magic:[phase('swarm',1000),phase('projectile',900),phase('wave',700)],summon:[phase('smoke',1200,{darken:true}),phase('mark',1200),phase('wave',800)],dark:[phase('smoke',1400,{darken:true}),phase('beam',1000),phase('explosion',900,{shake:true,darken:true})],healing:[phase('swarm',800),phase('heal',1200),phase('shield',800)]}
  return Object.fromEntries(Object.keys(CAMPAIGN_SEQUENCE_PHASES).map((key,i)=>[key,(models[model] || models.magic)[i]]))
}
function createDraftSequenceEditor({onPreview}) {
  const $=id=>document.getElementById(id)
  let generation=0,pending=0
  const controls={}
  function watch(label,action){const button=document.createElement('button');button.type='button';button.className='effect-watch';button.textContent='Voir';button.setAttribute('aria-label','Voir : '+label);button.addEventListener('click',action);return button}
  function quickPhase(fields,overrides={}){return {enabled:true,duration:1400,effect:fields.effect.value,color:fields.color.value || '#d8b477',size:Number.isInteger(fields.size.valueAsNumber)&&fields.size.valueAsNumber>=25&&fields.size.valueAsNumber<=200?fields.size.valueAsNumber:100,direction:fields.direction.value,darken:false,shake:false,flash:false,images:[],...overrides}}
  function select(label,options,value){const wrap=document.createElement('label'),input=document.createElement('select');wrap.textContent=label;for(const [key,text]of Object.entries(options)){const option=document.createElement('option');option.value=key;option.textContent=text;input.append(option)}input.value=value;wrap.append(input);return {wrap,input}}
  function imageRow(parent,item) {
    const row=document.createElement('fieldset'),legend=document.createElement('legend'),image=document.createElement('img');legend.textContent='Image de l’étape';image.src=item.image;image.alt='Élément de l’animation';image.className='sequence-editor-image'
    const motion=select('Apparition / déplacement',{fade:'Fondu',left:'Depuis la gauche',right:'Depuis la droite',rise:'Depuis le bas'},item.motion),position=select('Position',{actor:'Côté personnage',center:'Centre',target:'Côté cible'},item.position)
    row.sequenceData={image:item.image,motion:motion.input,position:position.input}
    const remove=document.createElement('button');remove.type='button';remove.textContent='Retirer cet élément';remove.addEventListener('click',()=>row.remove());row.append(legend,image,motion.wrap,position.wrap,watch('le mouvement de cette image',()=>onPreview({enabled:true,duration:1800,effect:'none',color:'#d8b477',size:100,direction:'forward',darken:false,shake:false,flash:false,images:[{image:item.image,motion:motion.input.value,position:position.input.value}]},'Mouvement de l’image')),remove);parent.append(row)
  }
  for(const [key,title]of Object.entries(CAMPAIGN_SEQUENCE_PHASES)) {
    const details=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('div');summary.textContent=title;details.append(summary,body);$('sequenceSteps').append(details)
    const fields={}
    for(const [name,label]of Object.entries({enabled:'Activer cette étape',darken:'Assombrir le décor',shake:'Tremblement à l’impact',flash:'Flash unique doux'})){
      const wrap=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.dataset.sequenceField=name;wrap.className='sequence-checkbox';wrap.append(input,document.createTextNode(label));fields[name]=input
      if(name==='enabled')body.append(wrap);else{const line=document.createElement('div');line.className='effect-control';line.append(wrap,watch(title+' — '+label,()=>onPreview(quickPhase(fields,{effect:'none',[name]:true}),label)));body.append(line)}
    }
    const effect=select('Effet',DRAFT_SEQUENCE_LABELS,'none'),direction=select('Direction',{forward:'Personnage vers cible',reverse:'Cible vers personnage'},'forward');const effectLine=document.createElement('div');effectLine.className='effect-control';effectLine.append(effect.wrap,watch(title+' — effet sélectionné',()=>onPreview(quickPhase(fields),DRAFT_SEQUENCE_LABELS[fields.effect.value])));body.append(effectLine,direction.wrap);fields.effect=effect.input;fields.direction=direction.input
    for(const [name,label,type,min,max,step]of [['duration','Durée (secondes)','number',.2,8,.1],['size','Taille de l’effet (%)','number',25,200,1],['color','Couleur','color']]){
      const wrap=document.createElement('label'),input=document.createElement('input');wrap.textContent=label;input.type=type;input.dataset.sequenceField=name;if(type==='number'){input.min=min;input.max=max;input.step=step}wrap.append(input);body.append(wrap);fields[name]=input
    }
    const imagePanel=document.createElement('details'),heading=document.createElement('summary'),list=document.createElement('div'),fileLabel=document.createElement('label'),file=document.createElement('input'),hint=document.createElement('p');heading.textContent='Images de cette étape';imagePanel.className='sequence-images';fileLabel.textContent='Ajouter une image transparente';file.type='file';file.accept='image/png,image/jpeg,image/webp';fileLabel.append(file);hint.className='hint';hint.textContent='Jusqu’à trois éléments par étape, 10 Mo par fichier. Les images sont réduites et leur transparence conservée.';imagePanel.append(heading,list,fileLabel,hint);body.append(imagePanel);fields.images=list
    file.addEventListener('change',async()=>{const imageFile=file.files[0],token=generation;file.value='';if(!imageFile)return;if(list.children.length>=3){$('abilityError').textContent='Trois images maximum par étape.';return}pending++;$('abilityError').textContent='Préparation de l’image…';try{const image=await readDraftImage(imageFile,{maxSide:1200,maxLength:600000,preserveTransparency:true});if(token===generation&&list.children.length<3){imageRow(list,{image,motion:'fade',position:'center'});$('abilityError').textContent=''}}catch(e){if(token===generation)$('abilityError').textContent=e.message || 'Image illisible'}finally{if(token===generation)pending--}})
    controls[key]=fields
  }
  function fill(sequence) {
    generation++;pending=0
    $('sequenceOrder').value=sequence.order?.join(',') || 'preparation,launch,impact'
    for(const [key,fields]of Object.entries(controls)){const phase=sequence[key];for(const [name,input]of Object.entries(fields)){if(name==='images'){input.replaceChildren();phase.images.forEach(item=>imageRow(input,item))}else if(input.type==='checkbox')input.checked=phase[name];else input.value=name==='duration'?phase.duration/1000:phase[name]}}
  }
  function kind(){for(const panel of $('sequenceSteps').querySelectorAll('.sequence-images'))panel.hidden=$('abilityKind').value!=='special'}
  $('abilityKind').addEventListener('change',kind)
  $('sequenceEnabled').addEventListener('change',()=>{$('sequenceAdvanced').hidden=!$('sequenceEnabled').checked})
  $('sequenceApplyModel').addEventListener('click',()=>{fill(draftSequenceModel($('sequenceModel').value,$('abilityColor').value));$('sequenceEnabled').checked=true;$('sequenceAdvanced').hidden=false;kind()})
  return {
    open(ability){$('sequenceEnabled').checked=!!ability?.visual.sequence;$('sequenceAdvanced').hidden=!$('sequenceEnabled').checked;fill(ability?.visual.sequence || draftSequenceModel('magic',$('abilityColor').value));kind()},
    read(){if(pending)throw Error('Attendez la fin de la préparation des images d’étapes.');if(!$('sequenceEnabled').checked)return undefined;return {...Object.fromEntries(Object.entries(controls).map(([key,fields])=>[key,Object.fromEntries(Object.entries(fields).map(([name,input])=>[name,name==='images'?($('abilityKind').value==='special'?[...input.children].map(row=>({image:row.sequenceData.image,motion:row.sequenceData.motion.value,position:row.sequenceData.position.value})):[]):input.type==='checkbox'?input.checked:input.type==='number'?(name==='duration'?Math.round(input.valueAsNumber*1000):input.valueAsNumber):input.value]))])),order:$('sequenceOrder').value.split(',')}}
  }
}
function createDraftSequencePlayer(stage,effects,onPhase) {
  let timers=[],generation=0
  function cancel(){generation++;timers.forEach(clearTimeout);timers=[];effects.replaceChildren();stage.className='ability-stage';onPhase('')}
  function later(fn,time,token){timers.push(setTimeout(()=>{if(token===generation)fn()},time))}
  function play(ability,only='all') {
    cancel();const token=generation,phases=(ability.visual.sequence.order || Object.keys(CAMPAIGN_SEQUENCE_PHASES)).map(key=>[key,ability.visual.sequence[key]]).filter(([key,phase])=>phase.enabled&&(only==='all'||key===only));let delay=0
    const show=(key,p)=>{
      effects.replaceChildren();stage.className='ability-stage';stage.style.setProperty('--ability-color',p.color);void stage.offsetWidth;stage.classList.add('composed','playing','intensity-'+ability.visual.intensity,'preset-'+p.effect);if(p.shake)stage.classList.add('sequence-shake');onPhase(CAMPAIGN_SEQUENCE_PHASES[key])
      if(p.darken){const dark=document.createElement('div');dark.className='sequence-dark';effects.append(dark)}
      if(p.flash){const flash=document.createElement('div');flash.className='sequence-flash';effects.append(flash)}
      const particles=document.createElement('div');particles.className='sequence-particles';particles.style.transform=`scale(${(p.direction==='reverse'?-1:1)*p.size/100},${p.size/100})`;effects.append(particles)
      if(p.effect!=='none')for(let i=0;i<(p.effect==='swarm'?18:p.effect==='frost'?9:1);i++){const spark=document.createElement('span');spark.className='ability-spark';spark.style.setProperty('--particle',String(i));spark.style.animationDuration=p.duration+'ms';particles.append(spark)}
      const images=p.images.length?p.images:key==='launch'&&ability.visual.image&&!ability.visual.animation?[{image:ability.visual.image,motion:'fade',position:'center'}]:[]
      for(const item of images){const image=document.createElement('img');image.src=item.image;image.alt='Élément de la spéciale';image.className='sequence-artwork motion-'+item.motion;image.style.left={actor:'5%',center:'30%',target:'55%'}[item.position];image.style.width=40*p.size/100+'%';image.style.animationDuration=p.duration+'ms';effects.append(image)}
    }
    for(const [key,phase]of phases){if(!delay)show(key,phase);else later(()=>show(key,phase),delay,token);delay+=phase.duration}
    if(!phases.length)onPhase('Aucune étape activée')
    else later(()=>{effects.replaceChildren();stage.className='ability-stage';onPhase('Animation terminée')},delay,token)
  }
  return {play,cancel}
}
// Inline, optional tutorials. Revealing a field never changes its value or runs an action.
function createDraftContextHelp(root,{id,title,steps,anchor='h2',cancelDialog=root,targetRoot=root}){
  const trigger=document.createElement('button');trigger.type='button';trigger.id=id+'Open';trigger.className='context-help-trigger';trigger.textContent='Comment faire ici ?';trigger.setAttribute('aria-controls',id);trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-label','Comment faire ici ? — '+title)
  const panel=document.createElement('aside');panel.id=id;panel.className='editor-context-help';panel.hidden=true;panel.setAttribute('aria-label','Aide : '+title);panel.innerHTML='<div class="context-help-heading"><span data-help-count></span><button type="button" data-help-close>Fermer l’aide · Échap</button></div><h3 data-help-title></h3><p data-help-text></p><div class="context-help-controls"><button type="button" data-help-show>Me montrer</button><button type="button" data-help-back>Précédent</button><button type="button" data-help-next>Suivant</button></div>'
  const heading=root.querySelector(anchor);heading.after(trigger,panel);let index=0,highlight=null,timer=null
  const $=selector=>panel.querySelector(selector)
  function clear(){clearTimeout(timer);highlight?.classList.remove('context-help-highlight');highlight=null}
  function render(){const step=steps[index];$('[data-help-count]').textContent=title+' · '+(index+1)+' / '+steps.length;$('[data-help-title]').textContent=step.title;$('[data-help-text]').textContent=step.text;$('[data-help-back]').disabled=index===0;$('[data-help-next]').textContent=index===steps.length-1?'Terminer l’aide':'Suivant'}
  function close(focus=false){const returnToTrigger=panel.contains(document.activeElement);clear();panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus&&returnToTrigger)trigger.focus()}
  trigger.addEventListener('click',()=>{index=0;panel.hidden=false;trigger.setAttribute('aria-expanded','true');render();panel.scrollIntoView({block:'start'});$('[data-help-show]').focus({preventScroll:true})})
  $('[data-help-close]').addEventListener('click',()=>close(true));$('[data-help-back]').addEventListener('click',()=>{clear();index=Math.max(0,index-1);render();panel.scrollIntoView({block:'start'})});$('[data-help-next]').addEventListener('click',()=>{if(index===steps.length-1){close(true);return}clear();index++;render();panel.scrollIntoView({block:'start'})})
  $('[data-help-show]').addEventListener('click',()=>{clear();const target=targetRoot.querySelector(steps[index].target) || (steps[index].fallback?targetRoot.querySelector(steps[index].fallback):null);if(!target)return;for(let parent=target.parentElement;parent&&parent!==targetRoot;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;target.scrollIntoView({block:'center'});target.classList.add('context-help-highlight');highlight=target;if(target.matches('input,select,textarea,button,summary'))target.focus({preventScroll:true});timer=setTimeout(clear,3500)})
  cancelDialog.addEventListener('cancel',event=>{if(event.target===cancelDialog&&!event.defaultPrevented&&!panel.hidden&&!root.hidden&&root.getClientRects().length){event.preventDefault();close(true)}});cancelDialog.addEventListener('close',()=>close());if(cancelDialog!==root)new MutationObserver(()=>{if(root.hidden)close()}).observe(root,{attributes:true,attributeFilter:['hidden']})
  return {close}
}
function setupDraftAbilityHelp(){
  const $=id=>document.getElementById(id),root=$('abilityDialog'),rules=$('abilityKind').closest('details'),advanced=document.createElement('details');advanced.id='abilityAdvancedRules';advanced.innerHTML='<summary>Options avancées : dé, statistique, recharge et effets</summary>'
  for(const id of ['abilityDice','abilityStat'])advanced.append(root.querySelector('label[for="'+id+'"]'),$(id))
  const grid=document.createElement('div');grid.className='ability-grid';for(const id of ['ability-cooldown','ability-uses'])grid.append($(id).parentElement);advanced.append(grid)
  for(const id of ['abilityEffect','abilityEffectValue','abilityEffectTurns'])advanced.append(root.querySelector('label[for="'+id+'"]'),$(id));rules.append(advanced)
  for(const hint of rules.querySelectorAll(':scope>p.hint'))if(hint.textContent.startsWith('La puissance décrit'))hint.remove()
  root.addEventListener('invalid',event=>{for(let parent=event.target.parentElement;parent&&parent!==root;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true},true)
  const example=document.createElement('p');example.id='abilityEffectExample';example.className='context-field-example';example.setAttribute('role','status');$('abilityEffectTurns').after(example)
  const charge=document.createElement('p');charge.className='context-field-example';charge.textContent='Recharge 1 : un round intermédiaire avant de réutiliser l’attaque. Utilisations 1 : une seule fois par combat. Avec 0, la capacité n’ajoute pas de limite ; une scène peut encore limiter les spéciales.';grid.after(charge)
  root.querySelector('label[for="ability-cooldown"]').textContent='Recharge (rounds ; 0 = aucune)';root.querySelector('#abilityEffect option[value="poison"]').textContent='Poison (% des PV maximum par tour)'
  const powerHint=document.createElement('p');powerHint.className='context-field-example';powerHint.textContent='Exemple : minimum 4, maximum 8. C’est la puissance de base ; le dé, les statistiques, les critiques et la défense participent ensuite au calcul en combat.';$('ability-powerMin').closest('.ability-grid').after(powerHint)
  function exampleText(){const kind=$('abilityEffect').value,value=$('abilityEffectValue').value || '…',turns=$('abilityEffectTurns').value || '…';example.textContent=kind==='damageReduction'?value+' % de dégâts en moins pendant '+turns+' tour(s) de la cible. Exemple : 25 réduit les dégâts de 25 %.':kind==='damageBoost'?value+' % de dégâts infligés en plus pendant '+turns+' tour(s) de la cible.':kind==='poison'?value+' % des PV maximum retirés par le poison à la fin de chaque tour de sa cible, pendant '+turns+' tour(s), avant les protections applicables.':kind==='stun'?'La cible passe son tour pendant '+turns+' tour(s). La valeur numérique est ignorée pour cet effet.':'Aucun effet supplémentaire. Les dégâts ou soins dépendent de la puissance de l’attaque.'}
  for(const id of ['abilityEffect','abilityEffectValue','abilityEffectTurns'])$(id).addEventListener('input',exampleText)
  $('abilityEffect').addEventListener('change',exampleText);$('abilityType').addEventListener('change',()=>{if(['effect','protection'].includes($('abilityType').value))advanced.open=true})
  const help=createDraftContextHelp(root,{id:'abilityContextHelp',title:'Les attaques',steps:[{title:'Nommez l’attaque et choisissez sa cible',text:'Commencez par un nom, un type (dégâts, soin, protection ou effet) et une cible. Le dé D6 et la Force sont déjà proposés pour une attaque simple.',target:'#abilityName'},{title:'Réglez la puissance et les effets si besoin',text:'La puissance décrit la base des dégâts ou du soin. Les effets, leur valeur et leur durée sont dans Options avancées : une réduction à 25 signifie 25 % de dégâts en moins. Ces réglages ne changent pas son apparence.',target:'#abilityEffect'},{title:'Regardez le visuel avant de l’appliquer',text:'Choisissez un effet simple puis utilisez Voir ou Tester le visuel. L’atelier permet d’importer une image et de dessiner son mouvement. Un test visuel ne retire aucun PV.',target:'#abilityPreset'},{title:'Appliquez puis conservez votre travail',text:'Appliquer la capacité ajoute vos réglages au brouillon. Enregistrez ensuite la campagne. Pour tester les vrais dégâts et effets : Voir la partie → Mobs → une rencontre → Combat.',target:'#abilityForm button[type="submit"]'}]})
  return {open(ability){help.close();advanced.open=!!ability&&(['protection','effect'].includes(ability.type)||ability.effect.kind!=='none'||ability.cooldown>0||ability.uses>0||ability.dice!==6||ability.stat!=='force');exampleText()}}
}
function setupDraftGmActionHelp(){
  const root=document.getElementById('gmActionEditor'),more=document.createElement('details');more.id='gmActionMoreSteps';more.innerHTML='<summary>Autres possibilités : images, sons, effets et actions de jeu</summary><div class="gm-action-add"></div>';const extra=more.querySelector('div');for(const button of root.querySelectorAll('[data-action-kind]'))if(!['text','npc','imageMotion'].includes(button.dataset.actionKind))extra.append(button);document.getElementById('gmActionAddSteps').append(more)
  const oldInfo=document.getElementById('gmActionSteps').previousElementSibling;if(oldInfo?.matches('p.hint')){const explanation=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Comment s’enchaînent les étapes ?';oldInfo.before(explanation);explanation.append(summary,oldInfo)}
  const hint=document.createElement('p');hint.className='context-field-example';hint.textContent='Commencez par une seule étape Texte. Vous pourrez ensuite ajouter un PNJ, une image ou une action de jeu. Un texte attend toujours votre clic ; modifier des PV ou lancer un combat demande votre confirmation.';document.getElementById('gmActionSteps').before(hint)
  const help=createDraftContextHelp(root,{id:'gmActionContextHelp',title:'Les boutons MJ',steps:[{title:'Donnez une identité à votre bouton',text:'Choisissez un nom, un emoji facultatif et son onglet de rangement. L’aperçu indique exactement où le retrouver dans le menu MJ de la partie.',target:'#gmActionName'},{title:'Ajoutez ce qui se passe, dans l’ordre',text:'Pour commencer, cliquez sur + Texte. Ajoutez ensuite vos étapes si besoin. Autres possibilités contient les sons, effets, modifications de PV et combats. Déplacez les étapes avec les flèches ; le texte reste lisible jusqu’à votre clic.',target:'#gmActionAddSteps'},{title:'Testez sans modifier votre partie d’essai',text:'Tester le bouton montre la scène et simule les effets de jeu. Vous pouvez passer un effet sans l’appliquer. Dans la vue de jeu, Déclencher agit sur l’essai local après votre confirmation.',target:'#gmActionTest'},{title:'Appliquez le bouton puis enregistrez',text:'Appliquer le bouton l’ajoute à la campagne en préparation. Enregistrez le brouillon pour le retrouver. L’atelier d’animation personnalise une étape ; il ne crée pas un bouton supplémentaire.',target:'#gmActionApply'}]})
  return {open(action){help.close();more.open=!!action?.steps.some(step=>!['text','npc','imageMotion'].includes(step.kind))},revealUsed(steps){if(steps.some(step=>!['text','npc','imageMotion'].includes(step.kind)))more.open=true}}
}
function setupDraftMapOverviewHelp(dialog){
  return createDraftContextHelp(document.getElementById('workspace-maps'),{id:'mapContextHelp',title:'Les cartes',anchor:'.prep-region-toolbar',cancelDialog:dialog,steps:[
    {title:'Rangez vos cartes par région',text:'Un onglet est un groupe de cartes : par exemple Forêt, puis Clairière et Grotte à l’intérieur. Créez autant de régions utiles à votre histoire. Vous pouvez aussi garder des cartes dans À classer.',target:'#prepAddRegion'},
    {title:'Ajoutez le premier lieu',text:'Ajouter une carte ouvre sa fiche : donnez-lui un nom et importez son décor si vous en avez un. L’image est facultative. Les héros apparaissent automatiquement ; aucun pion n’est à ajouter à la main.',target:'#prepCreateMap'},
    {title:'Préparez l’ambiance sonore',text:'Importez votre musique dans Mes sons, puis choisissez-la pour la carte. Pour plusieurs cartes avec la même ambiance, réutilisez la même entrée de bibliothèque : la lecture continue entre elles sans repartir à zéro.',target:'#mapManageAudio'},
    {title:'Essayez la carte et conservez-la',text:'Déplacez les héros sur la carte et ajustez le zoom si besoin. Voir la partie, en haut, permet de tester sans changer les fiches de départ. Enregistrez le brouillon, puis exportez une copie pour le conserver hors du navigateur.',target:'#prepZoom'}
  ]})
}
function setupDraftLocationHelp(dialog){
  return createDraftContextHelp(dialog,{id:'locationContextHelp',title:'Le décor d’un lieu',steps:[
    {title:'Nommez le lieu et choisissez sa région',text:'Le nom sert à retrouver cette carte. L’onglet de région la range avec les autres lieux de la même zone. Les régions se créent dans Espace MJ → Cartes et lieux ; À classer reste possible.',target:'#locationName'},
    {title:'Importez une image de fond si vous le souhaitez',text:'PNG, JPEG et WebP sont acceptés. Le décor est réduit sans recadrage et inclus dans le brouillon. Contrairement à une image de PNJ, sa transparence prend un fond sombre. Vous pouvez aussi créer le lieu sans image.',target:'#locationBackgroundFile'},
    {title:'Choisissez une musique de la bibliothèque',text:'Ajouter ou gérer les sons permet d’importer vos fichiers personnels. Choisissez la même entrée sur plusieurs cartes pour garder la lecture en cours. Les fichiers audio originaux restent à conserver et à réassocier sur un autre navigateur.',target:'#locationAudioSelect'},
    {title:'Regardez le résultat avant d’appliquer',text:'L’aperçu du lieu montre le décor, son nom et sa description. Les notes MJ ne s’affichent pas dans l’essai, mais sont conservées dans le fichier de campagne. Appliquer au lieu ajoute la fiche au brouillon ; enregistrez ensuite la campagne.',target:'#locationSceneOpen'}
  ]})
}
function setupDraftNpcHelp(){
  return createDraftContextHelp(document.getElementById('workspace-npcs'),{id:'npcContextHelp',title:'Les PNJ',anchor:':scope>h3',cancelDialog:document.getElementById('gmWorkspace'),steps:[
    {title:'Créez un personnage de votre histoire',text:'Un PNJ est un personnage joué par le maître du jeu. Commencez par son nom. La description sert à votre préparation : lors de son apparition, la vue de jeu montre seulement son nom et son image.',target:'#workspaceNpcName'},
    {title:'Ajoutez son image, si vous en avez une',text:'Une image en pied est pratique pour son apparition. L’import conserve un fond déjà transparent, mais ne supprime pas un fond existant. L’image est facultative : vous pouvez commencer par une fiche sans photo.',target:'#workspaceNpcImage'},
    {title:'Choisissez les cartes où le retrouver',text:'Cochez un ou plusieurs lieux pour retrouver ce PNJ dans leurs onglets. Sans carte cochée, sa fiche reste dans À classer. Les onglets du haut filtrent votre liste ; ils ne suppriment aucun personnage.',target:'#npcLocationChoices'},
    {title:'Créez la fiche, puis testez son apparition',text:'Créer ce PNJ, ou Appliquer au PNJ pendant une modification, ajoute la fiche au brouillon. Le bouton Afficher sur sa fiche permet ensuite de tester son apparition et son nom sur un décor. Enregistrez le brouillon pour conserver la fiche.',target:'#workspaceNpcAdd'}
  ]})
}
const DRAFT_ABILITY_VISUALS={none:'Aucun effet ajouté',slash:'Entaille',projectile:'Projectile magique',fire:'Flammes',frost:'Givre',lightning:'Éclair',heal:'Halo de soin',shield:'Bouclier',smoke:'Brume sombre',swarm:'Nuée de particules'}
function setDraftAbility(definition,heroId,ability,ownerKind='character') {
  if(!['character','enemy'].includes(ownerKind))throw Error('Type de propriétaire inconnu')
  const key=ownerKind==='enemy'?'bestiary':'characters',actors=definition[key] || []
  if(!actors.some(c=>c.id===heroId))throw Error('Personnage ou ennemi introuvable')
  return createCampaignDefinition({...definition,[key]:actors.map(c=>{
    if(c.id!==heroId)return c
    const list=c.abilities || []
    return {...c,abilities:list.some(a=>a.id===ability.id)?list.map(a=>a.id===ability.id?ability:a):[...list,ability]}
  })})
}
function removeDraftAbility(definition,heroId,id,ownerKind='character') {
  if(!['character','enemy'].includes(ownerKind))throw Error('Type de propriétaire inconnu')
  const key=ownerKind==='enemy'?'bestiary':'characters',actors=definition[key] || []
  if(!actors.find(c=>c.id===heroId)?.abilities?.some(a=>a.id===id))throw Error('Capacité introuvable')
  return createCampaignDefinition({...definition,[key]:actors.map(c=>c.id===heroId?{...c,abilities:c.abilities.filter(a=>a.id!==id)}:c)})
}
function createDraftAbilityPanel({animationWorkshop,getDefinition,replaceDefinition,changed,message}) {
  const $=id=>document.getElementById(id)
  const contextual=setupDraftAbilityHelp()
  const imageMotion=createDraftImageMotionPlayer($('abilityMotionLayer'))
  const progression=createDraftAbilityProgression()
  const sequenceEditor=createDraftSequenceEditor({onPreview:quickPreview})
  const sequencePlayer=createDraftSequencePlayer($('abilityStage'),$('abilityFx'),text=>{$('abilityPhaseStatus').textContent=text})
  let heroId=null,ownerKind='character',selected=null,image=null,generation=0,sequence=0,pending=0,previewTimer=null,previewAbility=null,motion=null
  const owner=()=>getDefinition()[ownerKind==='enemy'?'bestiary':'characters']?.find(c=>c.id===heroId)
  for(const [value,label] of Object.entries(DRAFT_ABILITY_VISUALS)){const option=document.createElement('option');option.value=value;option.textContent=label;$('abilityPreset').append(option)}
  function picture(){$('abilityImagePreview').hidden=!image;if(image)$('abilityImagePreview').src=image;else $('abilityImagePreview').removeAttribute('src');$('abilityImageRemove').disabled=!image}
  function motionUi(){$('abilityMotionInfo').textContent=motion?'Image animée · '+(motion.duration/1000)+' s. Choisissez « Aucun effet ajouté » pour afficher uniquement cette image.':'Aucune animation d’image ajoutée.';$('abilityMotionRemove').disabled=!motion}
  $('abilityMotionOpen').addEventListener('click',()=>animationWorkshop.open({animation:motion,image:image || '',mode:'attack',title:'Animation de l’attaque « '+($('abilityName').value.trim() || 'Nouvelle attaque')+' »',onApply:value=>{motion=value;motionUi();$('abilityMotionInfo').textContent+=' Appliquez l’attaque, puis enregistrez le brouillon.'}}))
  $('abilityMotionRemove').addEventListener('click',()=>{motion=null;motionUi()})
  function kind(){$('abilityImagePanel').hidden=$('abilityKind').value!=='special'}
  $('abilityKind').addEventListener('change',kind)
  function read() {
    if(pending)throw Error('Attendez la fin de la préparation de l’image.')
    const value={id:selected || 'ability-'+crypto.randomUUID(),kind:$('abilityKind').value,name:$('abilityName').value.trim(),description:$('abilityDescription').value,type:$('abilityType').value,dice:Number($('abilityDice').value),stat:$('abilityStat').value,target:$('abilityTarget').value,effect:{kind:$('abilityEffect').value,value:$('abilityEffectValue').valueAsNumber,turns:$('abilityEffectTurns').valueAsNumber},visual:{preset:$('abilityPreset').value,color:$('abilityColor').value,intensity:Number($('abilityIntensity').value),...($('abilityKind').value==='special'&&image?{image}:{}),...(motion?{animation:motion}:{})}}
    for(const key of ['powerMin','powerMax','cooldown','uses'])value[key]=$('ability-'+key).valueAsNumber
    const sequence=sequenceEditor.read();if(sequence)value.visual.sequence=sequence
    return createCampaignAbilities([{...value,...progression.read()}])[0]
  }
  function render() {
    const hero=owner();$('abilityOwner').textContent='Attaques de '+hero.name
    for(const type of ['normal','special']) {
      const list=$(type+'Abilities');list.replaceChildren()
      for(const ability of hero.abilities || [])if(ability.kind===type) {
        const row=document.createElement('div'),name=document.createElement('h3'),info=document.createElement('p'),editButton=document.createElement('button'),test=document.createElement('button')
        row.className='ability-card';name.textContent=ability.name;info.className='hint';info.textContent=`D${ability.dice} · ${ability.powerMin}–${ability.powerMax} · ${DRAFT_ABILITY_VISUALS[ability.visual.preset]}`
        editButton.type=test.type='button';editButton.textContent='Modifier';editButton.setAttribute('aria-label','Modifier la capacité '+ability.name);editButton.addEventListener('click',()=>edit(ability));test.textContent='Tester le visuel';test.setAttribute('aria-label','Tester le visuel '+ability.name);test.addEventListener('click',()=>preview(ability));row.append(name,info,editButton,test);list.append(row)
      }
      if(!list.children.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='Aucune capacité ajoutée.';list.append(empty)}
    }
    const legacy=getDefinition().attacks,old=[...(legacy?.heroes?.[heroId] || []),...(legacy?.heroSpecials?.[heroId]?[legacy.heroSpecials[heroId]]:[])]
    $('legacyAbilities').textContent=old.length?'Attaques du modèle conservées : '+old.map(a=>a.name).join(', ')+'. Leur conversion vers ce créateur sera traitée séparément.':''
  }
  function edit(ability,newKind='normal') {
    motion=ability?.visual.animation?copyCampaignContent(ability.visual.animation):null;motionUi();progression.open(ability)
    selected=ability?.id || null;generation++;pending=0;image=ability?.visual.image || null;picture();$('abilityImageFile').value=''
    $('abilityKind').value=ability?.kind || newKind;kind();$('abilityName').value=ability?.name || '';$('abilityDescription').value=ability?.description || '';$('abilityType').value=ability?.type || 'damage';$('abilityDice').value=ability?.dice || 6;$('abilityStat').value=ability?.stat || 'force';$('abilityTarget').value=ability?.target || 'enemy'
    for(const [key,value] of Object.entries({powerMin:4,powerMax:8,cooldown:0,uses:0}))$('ability-'+key).value=ability?.[key] ?? value
    $('abilityEffect').value=ability?.effect.kind || 'none';$('abilityEffectValue').value=ability?.effect.value ?? 0;$('abilityEffectTurns').value=ability?.effect.turns ?? 1;$('abilityPreset').value=ability?.visual.preset || 'slash';$('abilityColor').value=ability?.visual.color || '#d8b477';$('abilityIntensity').value=ability?.visual.intensity || 2;sequenceEditor.open(ability);$('abilityError').textContent='';$('abilityRemove').hidden=!ability;contextual.open(ability);$('abilityDialog').showModal();$('abilityName').focus()
  }
  function preview(ability) {
    resolveCampaignAbilityLevel(ability,$('abilityTestLevel').valueAsNumber)
    previewAbility=ability;$('abilityPreviewLevel').value=$('abilityTestLevel').value
    $('abilityPreviewTitle').textContent=ability.name;$('abilityPreviewActor').textContent=owner().name
    $('abilityPreviewTarget').textContent=ability.target==='self'?'Soi-même':['ally','allAllies'].includes(ability.target)?'Allié':'Cible'
    $('abilityPreviewScene').replaceChildren();const neutral=document.createElement('option');neutral.value='';neutral.textContent='Décor neutre';$('abilityPreviewScene').append(neutral)
    for(const place of getDefinition().locations || [])if(place.background){const option=document.createElement('option');option.value=place.id;option.textContent=place.name;$('abilityPreviewScene').append(option)}
    $('abilityPreviewScene').selectedIndex=$('abilityPreviewScene').options.length>1?1:0;setBackdrop();$('abilityPreviewPart').value='all'
    $('abilityPreview').showModal();replay();$('abilityReplay').onclick=replay;$('abilityPreviewClose').focus({preventScroll:true});$('abilityPreview').scrollTop=0
  }
  function quickPreview(phase,title){try{
    const sequence=draftSequenceModel('magic');for(const key of Object.keys(CAMPAIGN_SEQUENCE_PHASES))sequence[key].enabled=false;sequence.launch=phase
    const ability={id:'ability-effect-preview',kind:'special',name:title,description:'',type:'effect',dice:6,stat:'none',target:'enemy',powerMin:0,powerMax:0,cooldown:0,uses:0,effect:{kind:'none',value:0,turns:0},visual:{preset:'slash',color:phase.color,intensity:2,sequence},announcement:{mode:'none',text:''}}
    const previous=$('abilityTestLevel').value;$('abilityTestLevel').value=1;try{preview(createCampaignAbilities([ability])[0])}finally{$('abilityTestLevel').value=previous}
    $('abilityLevelSummary').textContent='Essai isolé de cet effet · aucun réglage modifié'
  }catch(error){$('abilityError').textContent=error.message}}
  $('abilityQuickEffect').addEventListener('click',()=>{const phase=draftSequenceModel('magic',$('abilityColor').value).launch;phase.effect=$('abilityPreset').value;quickPreview(phase,DRAFT_ABILITY_VISUALS[phase.effect])})
  function replay(){try{const level=$('abilityPreviewLevel').valueAsNumber,ability=resolveCampaignAbilityLevel(previewAbility,level),hero=owner();$('abilityPreviewError').textContent='';$('abilityAnnouncement').textContent=campaignAbilityAnnouncement(ability,hero.name);$('abilityAnnouncement').hidden=!$('abilityAnnouncement').textContent;const bonus=ability.growth?` · bonus automatique +${campaignAbilityGrowthBonus(ability.growth,level)} %`:'';$('abilityLevelSummary').textContent=`Niveau ${level} · Puissance ${ability.powerMin}–${ability.powerMax}${bonus} · intensité ${ability.visual.intensity}/3 · hors bonus de statistiques` ;play(ability)}catch(error){$('abilityPreviewError').textContent=error.message}}
  $('abilityPreviewLevel').addEventListener('change',replay)
  function setBackdrop(){const backdrop=getDefinition().locations?.find(p=>p.id===$('abilityPreviewScene').value)?.background;$('abilityPreviewBackdrop').hidden=!backdrop;if(backdrop)$('abilityPreviewBackdrop').src=backdrop;else $('abilityPreviewBackdrop').removeAttribute('src')}
  $('abilityPreviewScene').addEventListener('change',setBackdrop)
  $('abilityPreviewPart').addEventListener('change',replay)
  function play(ability) {
    clearTimeout(previewTimer);sequencePlayer.cancel();imageMotion.stop();if(ability.visual.animation)imageMotion.play(ability.visual.animation,{anchors:draftImageMotionAnchors($('abilityStage'),$('abilityPreviewActor'),$('abilityPreviewTarget'))});if(ability.visual.sequence){sequencePlayer.play(ability,$('abilityPreviewPart').value);return}
    $('abilityPhaseStatus').textContent='Animation simple';const stage=$('abilityStage'),effects=$('abilityFx');effects.replaceChildren();stage.className='ability-stage';stage.style.setProperty('--ability-color',ability.visual.color)
    void stage.offsetWidth;stage.classList.add('playing','intensity-'+ability.visual.intensity,'preset-'+ability.visual.preset)
    const count=ability.visual.preset==='swarm'?18:ability.visual.preset==='frost'?9:1
    for(let i=0;i<(ability.visual.preset==='none'?0:count);i++){const spark=document.createElement('span');spark.className='ability-spark';spark.style.setProperty('--particle',String(i));effects.append(spark)}
    if(ability.visual.image&&!ability.visual.animation){const artwork=document.createElement('img');artwork.src=ability.visual.image;artwork.alt='Illustration de la capacité';artwork.className='ability-artwork';effects.append(artwork)}
    previewTimer=setTimeout(()=>{stage.className='ability-stage';effects.replaceChildren()},2400)
  }
  $('abilityPreview').addEventListener('close',()=>{imageMotion.stop();clearTimeout(previewTimer);sequencePlayer.cancel();$('abilityFx').replaceChildren();$('abilityStage').className='ability-stage';$('abilityReplay').onclick=null;previewAbility=null;$('abilityAnnouncement').textContent='';$('abilityPreviewError').textContent=''})
  $('abilityPreviewClose').addEventListener('click',()=>$('abilityPreview').close())
  $('abilityPreview').addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented){event.preventDefault();event.stopPropagation();$('abilityPreview').close()}})
  $('abilityTest').addEventListener('click',()=>{try{preview(read())}catch(e){$('abilityError').textContent=e.message}})
  $('addNormalAbility').addEventListener('click',()=>edit(null,'normal'));$('addSpecialAbility').addEventListener('click',()=>edit(null,'special'))
  $('abilityLibraryClose').addEventListener('click',()=>$('abilityLibrary').close());$('abilityCancel').addEventListener('click',()=>$('abilityDialog').close())
  $('abilityImageFile').addEventListener('change',async()=>{
    const file=$('abilityImageFile').files[0],token=generation,request=++sequence;$('abilityImageFile').value='';if(!file)return
    pending++;$('abilityError').textContent='Préparation de l’image…'
    try{const result=await readDraftImage(file,{maxSide:1200,maxLength:600000,preserveTransparency:true});if(token===generation&&request===sequence){image=result;picture();$('abilityError').textContent=''}}catch(e){if(token===generation&&request===sequence)$('abilityError').textContent=e.message || 'Image illisible'}finally{if(token===generation)pending--}
  })
  $('abilityImageRemove').addEventListener('click',()=>{sequence++;image=null;picture()})
  $('abilityForm').addEventListener('submit',event=>{event.preventDefault();try{replaceDefinition(setDraftAbility(getDefinition(),heroId,read(),ownerKind));changed();render();$('abilityDialog').close();message('Capacité ajoutée au brouillon. Pensez à l’enregistrer.')}catch(e){$('abilityError').textContent=e.message}})
  $('abilityRemove').addEventListener('click',()=>{try{if(!selected||!window.confirm('Retirer cette capacité du brouillon ?'))return;replaceDefinition(removeDraftAbility(getDefinition(),heroId,selected,ownerKind));changed();render();$('abilityDialog').close()}catch(e){$('abilityError').textContent=e.message}})
  return {previewFor(id,abilityId,type='character',level=1,locationId){const previous={heroId,ownerKind,level:$('abilityTestLevel').value};heroId=id;ownerKind=type;try{const ability=owner()?.abilities?.find(item=>item.id===abilityId);if(!ability)throw Error('Capacité introuvable.');$('abilityTestLevel').value=level;preview(ability);if(Array.from($('abilityPreviewScene').options).some(option=>option.value===locationId)){$('abilityPreviewScene').value=locationId;setBackdrop()}$('abilityPreview').addEventListener('close',()=>{heroId=previous.heroId;ownerKind=previous.ownerKind},{once:true})}catch(error){heroId=previous.heroId;ownerKind=previous.ownerKind;throw error}finally{$('abilityTestLevel').value=previous.level}},open(id,type='character'){heroId=id;ownerKind=type;render();$('abilityLibrary').showModal()}}
}
function createDraftEnemyTemplate(template,id) {
  const templates={goblin:{name:'Gobelin',description:'Petit pillard rusé, dangereux en groupe.',portrait:'images/gobelins.png',hp:32,force:8,defense:4,variants:['weak','medium','high'],attack:'Coup de lame',power:[4,8],visual:'slash'},wolf:{name:'Loup',description:'Prédateur rapide qui cherche à isoler sa proie.',portrait:'images/loup.png',hp:68,force:12,defense:5,variants:['weak','medium','high'],attack:'Morsure',power:[6,10],visual:'slash'},bandit:{name:'Bandit',description:'Combattant opportuniste qui préfère les embuscades.',portrait:'images/bandit.png',hp:34,force:10,defense:6,variants:['weak','medium','high'],attack:'Estoc',power:[5,9],visual:'projectile'},draugr:{name:'Draugr',description:'Gardien mort-vivant lent mais tenace.',portrait:'images/draugr.png',hp:80,force:13,defense:9,variants:['weak','medium','high','boss'],attack:'Frappe funéraire',power:[7,12],visual:'smoke'},golem:{name:'Golem de pierre',description:'Créature lourde et résistante, dont les articulations sont exposées.',portrait:'images/golem.png',hp:64,force:18,defense:14,variants:['medium','high','boss','worldBoss'],attack:'Poing de pierre',power:[10,16],visual:'fire'}}
  const t=templates[template]
  const normal={id:'ability-basic',kind:'normal',name:t?.attack || 'Frappe',description:'Attaque de base personnalisable.',type:'damage',dice:6,stat:'force',target:'enemy',powerMin:t?.power[0] || 4,powerMax:t?.power[1] || 8,cooldown:0,uses:0,effect:{kind:'none',value:0,turns:1},visual:{preset:t?.visual || 'slash',color:'#d8b477',intensity:2},growth:{percent:2,every:2,startLevel:1}}
  const enemy={id,name:t?.name || 'Nouvel ennemi',description:t?.description || '',portrait:t?.portrait || 'images/draft-hero.svg',variants:t?[...t.variants]:['medium'],baseLevel:1,stats:{hp:t?.hp || 60,force:t?.force || 10,charme:2,perspi:6,chance:5,defense:t?.defense || 6},growth:{hpPercent:8,statsPercent:3,every:1},resistances:[],weaknesses:[],abilities:[normal]}
  if(template==='golem'){
    enemy.resistances=[{name:'Coups physiques',percent:25}];enemy.weaknesses=[{name:'Articulations exposées',percent:20}]
    enemy.abilities.push({...normal,id:'ability-stone-guard',kind:'special',name:'Carapace de pierre',description:'Durcit son corps pendant deux tours.',type:'protection',target:'self',powerMin:0,powerMax:0,cooldown:3,effect:{kind:'damageReduction',value:25,turns:2},visual:{preset:'shield',color:'#86b3ce',intensity:2}})
  }
  if(template==='draugr')enemy.weaknesses=[{name:'Feu',percent:20}]
  return createCampaignBestiary([enemy])[0]
}
function setDraftEnemy(definition,enemy) {
  const list=definition.bestiary || []
  return createCampaignDefinition({...definition,bestiary:list.some(item=>item.id===enemy.id)?list.map(item=>item.id===enemy.id?enemy:item):[...list,enemy]})
}
function removeDraftEnemy(definition,id){if(!definition.bestiary?.some(item=>item.id===id))throw Error('Ennemi introuvable');return createCampaignDefinition({...definition,...withoutDraftActorTokens(definition,'enemy',id),bestiary:definition.bestiary.filter(item=>item.id!==id)})}
const DRAFT_ENEMY_STATS={hp:'PV maximum',force:'Force / puissance',charme:'Charme',perspi:'Perspicacité',chance:'Chance',defense:'Défense'}
function createDraftBestiaryPanel({getDefinition,replaceDefinition,changed,message,onAbilities}) {
  const $=id=>document.getElementById(id),dialog=$('enemyDialog');let current=null,generation=0,pending=0,appearance={}
  const requests={portrait:0,fullBody:0}
  for(const [key,value]of Object.entries(DRAFT_ENEMY_VARIANTS)){
    const label=document.createElement('label'),input=document.createElement('input');label.className='sequence-checkbox';input.type='checkbox';input.value=key;input.name='enemyVariant';label.append(input,document.createTextNode(value.label));$('enemyVariants').append(label)
  }
  for(const [key,label]of Object.entries(DRAFT_ENEMY_STATS)){
    const wrap=document.createElement('label'),input=document.createElement('input');wrap.textContent=label;input.id='enemyStat-'+key;input.type='number';input.min=key==='hp'?'1':'0';input.max=1000000;input.step='any';input.required=true;wrap.append(input);$('enemyStats').append(wrap)
  }
  function traitRow(kind,item={name:'',percent:20}) {
    const list=$(kind==='resistances'?'enemyResistances':'enemyWeaknesses');if(list.children.length>=20)throw Error('20 lignes maximum par rubrique.')
    const row=document.createElement('fieldset'),legend=document.createElement('legend'),nameLabel=document.createElement('label'),name=document.createElement('input'),percentLabel=document.createElement('label'),percent=document.createElement('input'),remove=document.createElement('button')
    legend.textContent=kind==='resistances'?'Résistance':'Faiblesse';nameLabel.textContent='Type ou condition (ex. : feu)';name.value=item.name;name.maxLength=80;name.required=true;nameLabel.append(name);percentLabel.textContent=kind==='resistances'?'Dégâts subis en moins (%)':'Dégâts subis en plus (%)';percent.type='number';percent.min=0;percent.max=kind==='resistances'?100:200;percent.step='any';percent.required=true;percent.value=item.percent;percentLabel.append(percent);remove.type='button';remove.textContent='Retirer cette ligne';remove.addEventListener('click',()=>{row.remove();updatePreview()});row.append(legend,nameLabel,percentLabel,remove);list.append(row)
  }
  for(const [id,key]of [['enemyAddResistance','resistances'],['enemyAddWeakness','weaknesses']])$(id).addEventListener('click',()=>{try{traitRow(key)}catch(e){$('enemyError').textContent=e.message}})
  function images(){for(const [key,prefix]of [['portrait','enemyPortrait'],['fullBody','enemyFullBody']]){const source=appearance[key] || (key==='portrait'?current?.portrait:null);$(prefix+'Preview').hidden=!source;if(source)$(prefix+'Preview').src=source;else $(prefix+'Preview').removeAttribute('src');$(prefix+'Remove').disabled=!appearance[key]}}
  for(const [key,prefix]of [['portrait','enemyPortrait'],['fullBody','enemyFullBody']]){
    $(prefix+'File').addEventListener('change',async()=>{const file=$(prefix+'File').files[0],token=generation,request=++requests[key];$(prefix+'File').value='';if(!file)return;pending++;$('enemyError').textContent='Préparation de l’image…';try{const image=await readDraftImage(file,{maxSide:1200,maxLength:600000,preserveTransparency:true});if(token===generation&&request===requests[key]){appearance[key]=image;images();$('enemyError').textContent=''}}catch(e){if(token===generation&&request===requests[key])$('enemyError').textContent=e.message || 'Image illisible'}finally{if(token===generation)pending--}})
    $(prefix+'Remove').addEventListener('click',()=>{requests[key]++;delete appearance[key];images()})
  }
  function read(forPreview=false){
    const traits=id=>[...$(id).children].map(row=>({name:row.querySelector('input').value.trim(),percent:row.querySelector('input[type=number]').valueAsNumber}))
    return {...current,name:$('enemyName').value.trim() || (forPreview?'Ennemi':''),description:$('enemyDescription').value,variants:[...$('enemyVariants').querySelectorAll('input:checked')].map(input=>input.value),baseLevel:$('enemyBaseLevel').valueAsNumber,stats:Object.fromEntries(Object.keys(DRAFT_ENEMY_STATS).map(key=>[key,$('enemyStat-'+key).valueAsNumber])),growth:{hpPercent:$('enemyHpGrowth').valueAsNumber,statsPercent:$('enemyStatsGrowth').valueAsNumber,every:$('enemyGrowthEvery').valueAsNumber},resistances:traits('enemyResistances'),weaknesses:traits('enemyWeaknesses'),appearance:{...appearance}}
  }
  function updatePreview(){if(!current)return;try{const data=read(true),select=$('enemyTestVariant'),previous=select.value;select.replaceChildren();for(const key of data.variants){const option=document.createElement('option');option.value=key;option.textContent=DRAFT_ENEMY_VARIANTS[key].label;select.append(option)}if(data.variants.includes(previous))select.value=previous;const result=resolveDraftEnemy(data,select.value,$('enemyTestLevel').valueAsNumber);$('enemyStatsPreview').textContent=Object.entries(result.stats).map(([key,value])=>DRAFT_ENEMY_STATS[key]+' : '+value).join(' · ')}catch(e){$('enemyStatsPreview').textContent=e.message}}
  function edit(enemy){generation++;pending=0;current=copyCampaignContent(enemy);appearance={...enemy.appearance};$('enemyName').value=enemy.name;$('enemyDescription').value=enemy.description;$('enemyBaseLevel').value=enemy.baseLevel;for(const input of $('enemyVariants').querySelectorAll('input'))input.checked=enemy.variants.includes(input.value);for(const key of Object.keys(DRAFT_ENEMY_STATS))$('enemyStat-'+key).value=enemy.stats[key];$('enemyHpGrowth').value=enemy.growth.hpPercent;$('enemyStatsGrowth').value=enemy.growth.statsPercent;$('enemyGrowthEvery').value=enemy.growth.every;$('enemyTestLevel').value=enemy.baseLevel;for(const [key,id]of [['resistances','enemyResistances'],['weaknesses','enemyWeaknesses']]){$(id).replaceChildren();enemy[key].forEach(item=>traitRow(key,item))}for(const prefix of ['enemyPortrait','enemyFullBody'])$(prefix+'File').value='';images();$('enemyError').textContent='';updatePreview();dialog.showModal();$('enemyName').focus()}
  function render(){
    const list=$('bestiary');list.replaceChildren();for(const enemy of getDefinition().bestiary || []){
      const card=document.createElement('div'),name=document.createElement('h3'),image=document.createElement('img'),info=document.createElement('p'),editButton=document.createElement('button'),abilities=document.createElement('button'),copy=document.createElement('button'),remove=document.createElement('button');card.className='enemy-card';name.textContent=enemy.name;image.src=enemy.appearance?.portrait || enemy.portrait;image.alt='Portrait de '+enemy.name;image.className='enemy-thumb';info.className='hint';info.textContent=enemy.variants.map(key=>DRAFT_ENEMY_VARIANTS[key].label).join(' · ')
      for(const [button,text,action]of [[editButton,'Modifier',()=>edit(enemy)],[abilities,'Attaques et capacités',()=>onAbilities(enemy.id)],[copy,'Dupliquer',()=>{try{replaceDefinition(setDraftEnemy(getDefinition(),{...enemy,id:'enemy-'+crypto.randomUUID(),name:enemy.name.slice(0,110)+' (copie)'}));changed();render();message('Copie ajoutée au brouillon.')}catch(e){message(e.message,true)}}],[remove,'Retirer',()=>{if(!window.confirm('Retirer cet ennemi, ses capacités et ses pions de préparation du brouillon ?'))return;try{replaceDefinition(removeDraftEnemy(getDefinition(),enemy.id));changed();render();message('Ennemi retiré du brouillon.')}catch(e){message(e.message,true)}}]] ) {button.type='button';button.textContent=text;button.setAttribute('aria-label',text+' : '+enemy.name);button.addEventListener('click',action)}
      card.append(image,name,info,editButton,abilities,copy,remove);list.append(card)
    }
    if(!list.children.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='Aucun ennemi créé. Ajoutez les exemples ou créez votre propre monstre.';list.append(empty)}
    $('enemyLegacyNotice').textContent=getDefinition().enemies?`${Object.keys(getDefinition().enemies.stats).length} ennemis du modèle sont conservés séparément avec leurs règles. Ils ne sont pas remplacés par ces nouvelles fiches.`:''
  }
  $('enemyAdd').addEventListener('click',()=>edit(createDraftEnemyTemplate(null,'enemy-'+crypto.randomUUID())))
  $('enemyAddTemplate').addEventListener('click',()=>edit(createDraftEnemyTemplate($('enemyTemplate').value,'enemy-'+crypto.randomUUID())))
  $('enemyAddExamples').addEventListener('click',()=>{try{const examples=['goblin','wolf','bandit','draugr','golem'].map(key=>createDraftEnemyTemplate(key,'enemy-'+crypto.randomUUID()));replaceDefinition(createCampaignDefinition({...getDefinition(),bestiary:[...(getDefinition().bestiary || []),...examples]}));changed();render();message('Cinq monstres de départ ajoutés. Enregistrez le brouillon pour les conserver.')}catch(e){message(e.message,true)}})
  $('enemyCancel').addEventListener('click',()=>dialog.close());$('enemyForm').addEventListener('input',updatePreview);$('enemyForm').addEventListener('change',updatePreview)
  $('enemyForm').addEventListener('submit',event=>{event.preventDefault();try{if(pending)throw Error('Attendez la fin de la préparation des images.');replaceDefinition(setDraftEnemy(getDefinition(),read()));changed();render();dialog.close();message('Ennemi préparé. Enregistrez le brouillon pour le conserver.')}catch(e){$('enemyError').textContent=e.message}})
  return {render}
}
function draftTokenName(definition,token){const actor=draftStagingActor(definition,token);return token.label || actor?.name || 'Pion'}
function createDraftStagingBoard({getDefinition,onSelect,onMove,onRemove,elements={}}) {
  const board=document.getElementById(elements.board || 'prepBoard'),layer=document.getElementById(elements.layer || 'prepTokenLayer'),image=document.getElementById(elements.image || 'prepMapImage');let locationId=null,drag=null
  function select(id){for(const button of layer.querySelectorAll('button')){const active=button.dataset.tokenId===id;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active))}}
  function render(place,selectedId,displayTokens) {
    locationId=place?.id || null;drag=null;layer.replaceChildren();board.hidden=!place
    if(!place)return
    image.onload=()=>{if(locationId===place.id&&image.naturalWidth)board.style.aspectRatio=image.naturalWidth+'/'+image.naturalHeight}
    image.hidden=!place.background;if(place.background){if(image.getAttribute('src')!==place.background)image.src=place.background;if(image.complete&&image.naturalWidth)board.style.aspectRatio=image.naturalWidth+'/'+image.naturalHeight}else{image.removeAttribute('src');board.style.aspectRatio='16/9'}
    const definition=getDefinition(),tokens=displayTokens ?? definition.staging?.find(item=>item.locationId===place.id)?.tokens ?? []
    for(const token of tokens) {
      const actor=draftStagingActor(definition,token);if(!actor)continue
      const button=document.createElement('button'),caption=document.createElement('span'),art=document.createElement('img');button.type='button';button.className='prep-token';button.dataset.tokenId=token.id;button.style.left=token.x+'%';button.style.top=token.y+'%';button.setAttribute('aria-label','Pion '+draftTokenName(definition,token));button.title=draftTokenName(definition,token);caption.className='prep-token-name';caption.textContent=draftTokenName(definition,token);art.src=actor.appearance?.portrait || actor.image || actor.portrait || 'images/draft-hero.svg';art.alt='';art.draggable=false;art.addEventListener('error',()=>{art.remove();button.classList.add('no-portrait')});button.append(art,caption)
      button.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();button.focus({preventScroll:true});onSelect(token.id);select(token.id);drag={id:token.id,button,startX:event.clientX,startY:event.clientY,x:token.x,y:token.y};button.setPointerCapture(event.pointerId)})
      button.addEventListener('pointermove',event=>{if(drag?.id!==token.id)return;const rect=board.getBoundingClientRect();drag.x=Math.round(Math.min(98,Math.max(2,token.x+(event.clientX-drag.startX)*100/rect.width))*100)/100;drag.y=Math.round(Math.min(98,Math.max(2,token.y+(event.clientY-drag.startY)*100/rect.height))*100)/100;button.style.left=drag.x+'%';button.style.top=drag.y+'%'})
      button.addEventListener('pointerup',event=>{if(drag?.id!==token.id)return;const state=drag;drag=null;if(Math.abs(event.clientX-state.startX)+Math.abs(event.clientY-state.startY)>2)onMove(token.id,{x:state.x,y:state.y});else{button.style.left=token.x+'%';button.style.top=token.y+'%'}})
      button.addEventListener('pointercancel',()=>{drag=null;button.style.left=token.x+'%';button.style.top=token.y+'%'})
      button.addEventListener('click',()=>{onSelect(token.id);select(token.id)})
      button.addEventListener('keydown',event=>{const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(moves[event.key]){event.preventDefault();onSelect(token.id);const factor=event.shiftKey?5:1;onMove(token.id,{x:Math.max(2,Math.min(98,token.x+moves[event.key][0]*factor)),y:Math.max(2,Math.min(98,token.y+moves[event.key][1]*factor))});layer.querySelector('[data-token-id="'+token.id+'"]')?.focus({preventScroll:true})}else if(event.key==='Delete'&&onRemove){event.preventDefault();onRemove(token.id)}})
      layer.append(button)
    }
    select(selectedId)
  }
  return {render,select}
}
function createDraftMapNavigator({getDefinition,commit,onSelect,onCreateMap,onEditMap}) {
  const $=id=>document.getElementById(id);let regionId=null,editingId=null,currentPlace=null;const remembered=new Map()
  function render(locationId){
    const definition=getDefinition(),all=definition.locations || [],groups=[...(definition.mapGroups || [])];if(!groups.length||all.some(place=>!place.groupId))groups.push({id:'',name:groups.length?'À classer':'Cartes'})
    if(regionId===null){const prior=all.find(place=>place.id===locationId);regionId=prior?.groupId || groups[0]?.id || ''}if(!groups.some(group=>group.id===regionId))regionId=groups[0]?.id || ''
    const places=all.filter(place=>(place.groupId || '')===regionId);currentPlace=places.find(place=>place.id===locationId)||places.find(place=>place.id===remembered.get(regionId))||places[0]||null;if(currentPlace)remembered.set(regionId,currentPlace.id)
    $('prepRegions').replaceChildren();for(const [index,group]of groups.entries()){
      const button=document.createElement('button');button.type='button';button.id='prep-region-'+(group.id || 'unclassified');button.setAttribute('role','tab');button.setAttribute('aria-controls','prepRegionPanel');button.setAttribute('aria-selected',String(group.id===regionId));button.tabIndex=group.id===regionId?0:-1;button.textContent=group.name+' ('+all.filter(place=>(place.groupId || '')===group.id).length+')';button.addEventListener('click',()=>{regionId=group.id;onSelect(null)});button.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%groups.length;if(event.key==='ArrowLeft')next=(index+groups.length-1)%groups.length;if(event.key==='Home')next=0;if(event.key==='End')next=groups.length-1;if(next!==undefined){event.preventDefault();regionId=groups[next].id;onSelect(null);$('prepRegions').querySelectorAll('button')[next]?.focus()}});$('prepRegions').append(button)
    }
    $('prepRegionPanel').setAttribute('aria-labelledby','prep-region-'+(regionId || 'unclassified'));$('prepRenameRegion').disabled=!regionId;$('prepDeleteRegion').disabled=!regionId
    $('prepMapGallery').replaceChildren();for(const place of places){const button=document.createElement('button'),label=document.createElement('span');button.type='button';button.className='prep-map-card';button.setAttribute('aria-label','Afficher la carte '+place.name);button.setAttribute('aria-pressed',String(place.id===currentPlace?.id));if(place.background){const image=document.createElement('img');image.src=place.background;image.alt='';image.loading='lazy';button.append(image)}else{const placeholder=document.createElement('span');placeholder.className='prep-map-placeholder';placeholder.textContent='Carte sans image';button.append(placeholder)}label.textContent=place.name;button.append(label);button.addEventListener('click',()=>{remembered.set(regionId,place.id);onSelect(place)});$('prepMapGallery').append(button)}
    $('prepRegionEmpty').hidden=places.length>0;$('prepEditMap').disabled=!currentPlace
    return currentPlace
  }
  function edit(group){editingId=group?.id || null;$('mapGroupName').value=group?.name || '';$('mapGroupError').textContent='';$('mapGroupDialog').showModal();$('mapGroupName').focus()}
  $('prepAddRegion').addEventListener('click',()=>edit(null));$('prepRenameRegion').addEventListener('click',()=>edit(getDefinition().mapGroups?.find(group=>group.id===regionId)))
  $('mapGroupCancel').addEventListener('click',()=>$('mapGroupDialog').close())
  $('mapGroupForm').addEventListener('submit',event=>{event.preventDefault();try{const group={id:editingId || 'region-'+crypto.randomUUID(),name:$('mapGroupName').value.trim()};commit(setDraftMapGroup(getDefinition(),group));regionId=group.id;$('mapGroupDialog').close();onSelect(null)}catch(e){$('mapGroupError').textContent=e.message}})
  $('prepDeleteRegion').addEventListener('click',()=>{if(!regionId||!window.confirm('Supprimer cet onglet ? Ses cartes seront conservées dans « À classer ».'))return;commit(removeDraftMapGroup(getDefinition(),regionId));regionId=null;onSelect(null)})
  $('prepCreateMap').addEventListener('click',()=>onCreateMap(regionId || ''));$('prepEditMap').addEventListener('click',()=>{if(currentPlace)onEditMap(currentPlace)})
  return {render,reveal(id){const place=getDefinition().locations?.find(place=>place.id===id);if(place)regionId=place.groupId || ''}}
}
function createDraftNpcPanel({getDefinition,commit,status,getLocationId}) {
  const $=id=>document.getElementById(id);let filter='all',editing=null,image=null,generation=0,pending=false
  const contextual=setupDraftNpcHelp()
  const appearance=createDraftCharacterAppearance({container:document.querySelector('#npcScene .npc-scene-actor'),image:$('npcSceneImage'),name:$('npcSceneName')})
  const places=()=>getDefinition()?.locations || []
  function attempt(fn){return ()=>{try{fn()}catch(error){status(error.message,true)}}}
  function preview(){ $('workspaceNpcPreview').hidden=!image;if(image)$('workspaceNpcPreview').src=image;else $('workspaceNpcPreview').removeAttribute('src') }
  function choices(ids=[]){const list=$('npcLocationChoices');list.replaceChildren();for(const place of places()){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.value=place.id;check.checked=ids.includes(place.id);label.append(check,document.createTextNode(place.name));list.append(label)}if(!list.children.length)list.textContent='Créez des cartes pour y classer vos PNJ.'}
  function reset(npc){contextual.close();generation++;pending=false;editing=npc?.id || null;image=npc?.image || null;$('workspaceNpcName').value=npc?.name || '';$('workspaceNpcDescription').value=npc?.description || '';$('workspaceNpcImage').value='';choices(npc?.locationIds || (places().some(p=>p.id===filter)?[filter]:[]));preview();$('workspaceNpcAdd').textContent=npc?'Appliquer au PNJ':'Créer ce PNJ';$('npcCancelEdit').hidden=!npc}
  $('workspaceNpcImage').addEventListener('change',async()=>{const file=$('workspaceNpcImage').files[0];$('workspaceNpcImage').value='';if(!file)return;const token=++generation;pending=true;try{const value=await readDraftImage(file,{maxSide:1200,maxLength:600000,preserveTransparency:true});if(token===generation){image=value;preview();status('Image du PNJ prête.')}}catch(error){if(token===generation)status(error.message,true)}finally{if(token===generation)pending=false}})
  $('workspaceNpcRemoveImage').addEventListener('click',()=>{generation++;pending=false;image=null;preview()})
  $('npcCancelEdit').addEventListener('click',()=>reset())
  $('workspaceNpcAdd').addEventListener('click',attempt(()=>{if(pending)throw Error('Attendez la préparation de l’image du PNJ.');const npc={id:editing || 'npc-'+crypto.randomUUID(),name:$('workspaceNpcName').value.trim(),description:$('workspaceNpcDescription').value,locationIds:[...document.querySelectorAll('#npcLocationChoices input:checked').values()].map(el=>el.value),...(image?{image}:{})},all=getDefinition().npcs || [];commit(createCampaignDefinition({...getDefinition(),npcs:editing?all.map(item=>item.id===editing?npc:item):[...all,npc]}));reset();render()}))
  function background(){const place=places().find(item=>item.id===$('npcSceneMap').value);$('npcSceneBackground').hidden=!place?.background;if(place?.background)$('npcSceneBackground').src=place.background;else $('npcSceneBackground').removeAttribute('src')}
  function show(npc){const select=$('npcSceneMap');select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Sans décor';select.append(blank);for(const place of places()){const option=document.createElement('option');option.value=place.id;option.textContent=place.name;select.append(option)}select.value=(places().some(p=>p.id===filter)?filter:npc.locationIds?.[0]) || getLocationId() || '';background();appearance.show(npc,{force:true});$('npcScene').showModal();$('npcSceneClose').focus()}
  $('npcScene').addEventListener('cancel',event=>{event.preventDefault();$('npcScene').close()});$('npcSceneMap').addEventListener('change',background);$('npcSceneClose').addEventListener('click',()=>$('npcScene').close());$('npcScene').addEventListener('close',()=>{appearance.clear();for(const id of ['npcSceneImage','npcSceneBackground'])$(id).removeAttribute('src');$('npcSceneName').textContent=''})
  function render(){const all=getDefinition().npcs || [];if(!['all','unassigned',...places().map(p=>p.id)].includes(filter))filter='all';const tabs=$('npcMapTabs');tabs.replaceChildren();const groups=[{id:'all',name:'Tous'},{id:'unassigned',name:'À classer'},...places()];const matches=(npc,key)=>key==='all'||(key==='unassigned'?!npc.locationIds?.length:npc.locationIds?.includes(key));for(const [index,group]of groups.entries()){const tab=document.createElement('button');tab.type='button';tab.id='npc-tab-'+group.id;tab.setAttribute('role','tab');tab.setAttribute('aria-controls','workspaceNpcs');tab.setAttribute('aria-selected',String(filter===group.id));tab.tabIndex=filter===group.id?0:-1;tab.textContent=group.name+' ('+all.filter(n=>matches(n,group.id)).length+')';tab.addEventListener('click',()=>{filter=group.id;render();if(!editing)choices(places().some(p=>p.id===filter)?[filter]:[])});tab.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%groups.length;if(event.key==='ArrowLeft')next=(index+groups.length-1)%groups.length;if(event.key==='Home')next=0;if(event.key==='End')next=groups.length-1;if(next!==undefined){event.preventDefault();filter=groups[next].id;render();$('npc-tab-'+filter).focus()}});tabs.append(tab)}
    const list=$('workspaceNpcs');list.setAttribute('aria-labelledby','npc-tab-'+filter);list.replaceChildren();for(const npc of all.filter(n=>matches(n,filter))){const card=document.createElement('article'),name=document.createElement('h3'),text=document.createElement('p'),where=document.createElement('p');card.className='workspace-card npc-card';name.textContent=npc.name;text.textContent=npc.description;where.className='hint';where.textContent=(npc.locationIds || []).map(id=>places().find(p=>p.id===id)?.name).join(' · ') || 'À classer';card.append(name,where,text);if(npc.image){const img=document.createElement('img');img.src=npc.image;img.alt='';img.className='npc-card-image';card.prepend(img)}for(const [label,action]of [['Afficher',()=>show(npc)],['Modifier',()=>{reset(npc);$('npcEditor').open=true;$('workspaceNpcName').focus()}],['Retirer',()=>{if(!window.confirm('Retirer ce PNJ et ses pions de préparation ?'))return;commit(createCampaignDefinition({...getDefinition(),...withoutDraftActorTokens(getDefinition(),'npc',npc.id),npcs:all.filter(item=>item.id!==npc.id)}));if(editing===npc.id)reset();render()}]]){const button=document.createElement('button');button.type='button';button.textContent=label;button.setAttribute('aria-label',label+' le PNJ '+npc.name);button.addEventListener('click',attempt(action));card.append(button)}list.append(card)}if(!list.children.length)list.textContent='Aucun PNJ dans cet onglet.';$('workspaceAlliesInfo').textContent=getDefinition().allies?.length?getDefinition().allies.length+' alliés du modèle sont conservés pour la campagne.':'';if(!editing)choices([...document.querySelectorAll('#npcLocationChoices input:checked')].map(el=>el.value))
  }
  return {render,close(){if($('npcScene').open)$('npcScene').close();reset()}}
}
// Read-only rendering shared by simulations and local trial sessions.
function renderDraftActionState(parent,definition,state){
  parent.replaceChildren();const heroes=document.createElement('div');heroes.className='gm-rule-health-list'
  for(const actor of definition.characters){const health=state.characters[actor.id];if(!health)continue;const row=document.createElement('p');row.dataset.actorId=actor.id;row.textContent=actor.name+' : '+health.hp+' / '+health.maxHP+' PV';renderDraftActorStatuses(row,health);renderDraftRewardProgress(row,health.progress);heroes.append(row)}parent.append(heroes)
  const combat=document.createElement('p');combat.className='gm-rule-combat-state';combat.textContent=state.combat?.active?'Combat en cours · '+state.combat.enemies.length+' ennemi(s)':'Aucun combat en cours';parent.append(combat)
  if(state.combat?.active){const list=document.createElement('ul');list.className='gm-rule-enemies';for(const enemy of state.combat.enemies){const item=document.createElement('li');item.dataset.enemyId=enemy.id;item.textContent=enemy.name+' · '+DRAFT_ENEMY_VARIANTS[enemy.variant].label+' · niveau '+enemy.level+' · '+enemy.hp+' / '+enemy.maxHP+' PV';renderDraftActorStatuses(item,enemy);list.append(item)}parent.append(list)}
}
function renderDraftActorStatuses(parent,actor){if(!actor.statuses?.length)return;const list=document.createElement('ul');list.className='gm-status-list';for(const effect of actor.statuses){const item=document.createElement('li');item.textContent=effect.label+' · '+CAMPAIGN_STATUS_MODIFIERS[effect.modifier]+' '+(effect.value>0?'+':'')+effect.value+' · '+(effect.remaining===null?'jusqu’au retrait':effect.remaining+' round(s) restant(s)');list.append(item)}parent.append(list);const stats=document.createElement('small');stats.textContent=['force','charme','perspi','chance','defense'].map(key=>CAMPAIGN_STATUS_MODIFIERS[key].replace(' (points)','')+' '+actor.stats[key]).join(' · ');parent.append(stats)}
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
function renderDraftRewardFields(card,step,{getDefinition,input,select}){
  if(!step.itemName&&(!Number.isSafeInteger(step.quantity)||step.quantity<1))step.quantity=1
  const note=document.createElement('p');note.className='hint';note.textContent='Chaque personnage ciblé reçoit les quantités indiquées. Un objet est conservé comme objet narratif ; il ne modifie pas automatiquement les statistiques.';card.append(note)
  input(card,'XP par personnage','number',step.xp,value=>step.xp=value,{min:0,max:1000000,step:1});input(card,'Or par personnage','number',step.gold,value=>step.gold=value,{min:0,max:1000000,step:1})
  const quantity=document.createElement('div');quantity.hidden=!step.itemName;input(card,'Objet reçu (facultatif)','text',step.itemName,value=>{step.itemName=value;quantity.hidden=!value.trim()},{maxLength:120});input(quantity,'Quantité par personnage','number',step.quantity || 1,value=>step.quantity=value,{min:1,max:10000,step:1});card.append(quantity)
  input(card,'Message de récompense (facultatif)','textarea',step.text,value=>step.text=value,{maxLength:1000,rows:3})
  const choices=document.createElement('div');choices.className='gm-rule-character-choices';choices.hidden=step.target!=='selected';select(card,'Destinataires',{allHeroes:'Tous les héros',selected:'Personnages choisis'},step.target,value=>{step.target=value;choices.hidden=value!=='selected'});for(const actor of getDefinition().characters){const label=document.createElement('label'),check=document.createElement('input');label.className='sequence-checkbox';check.type='checkbox';check.checked=step.characterIds.includes(actor.id);check.addEventListener('change',()=>step.characterIds=[...choices.querySelectorAll('input:checked')].map(el=>el.value));check.value=actor.id;label.append(check,document.createTextNode(actor.name));choices.append(label)}card.append(choices)
  const hint=document.createElement('p');hint.className='hint';hint.textContent='Niveaux d’XP : 20 XP pour le niveau 2, 60 pour le niveau 3, 120 pour le niveau 4, comme dans la Prophétie. Les statistiques des fiches et le niveau de test du combat restent réglés séparément.';card.append(hint)
}
function renderDraftRewardProgress(parent,progress,{inventory=false}={}){
  if(!progress)return;const info=document.createElement('span');info.className='draft-reward-progress';info.textContent='Niveau '+campaignRewardLevel(progress.xp)+' · '+progress.xp+' XP · '+progress.gold+' or'+(progress.items.length?' · '+progress.items.length+' objet(s) différent(s)':'');parent.append(info)
  if(inventory&&progress.items.length){const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');summary.textContent='Objets reçus dans cet essai';details.append(summary,list);for(const item of progress.items){const row=document.createElement('li');row.textContent=item.name+' × '+item.quantity;list.append(row)}parent.append(details)}
}
// Form fields for gameplay steps. Editing is delegated to the owning composer.
function createDraftGmGameplayFields({getDefinition,getSteps,input,select,button,renderSteps}){
  function gameplayFields(card,step){
    if(step.kind==='status'){
      select(card,'Action sur l’effet',{apply:'Appliquer ou renouveler',remove:'Lever cet effet'},step.operation,value=>{step.operation=value;renderSteps()})
      if(step.operation==='remove'){
        const known=[...(getDefinition().gmActions || []).flatMap(action=>action.steps),...getSteps()].filter(item=>item.kind==='status'&&item.operation==='apply'),effects=[...new Map(known.map(item=>[item.effectId,item])).values()]
        select(card,'Effet à lever',{'':'Choisir un effet',...Object.fromEntries(effects.map(item=>[item.effectId,item.label || 'Effet sans nom']))},step.effectId,value=>{const entry=effects.find(item=>item.effectId===value);if(entry)Object.assign(step,{effectId:entry.effectId,label:entry.label,category:entry.category})})
      }else{
        input(card,'Nom de l’effet','text',step.label,value=>step.label=value,{maxLength:120});select(card,'Nature',{blessing:'Bénédiction',curse:'Malédiction'},step.category,value=>step.category=value)
        select(card,'Ce qui change',CAMPAIGN_STATUS_MODIFIERS,step.modifier,value=>step.modifier=value);input(card,'Variation (+ pour augmenter, − pour réduire)','number',step.value,value=>step.value=value,{min:-1000000,max:1000000,step:'any'})
        const duration=document.createElement('div');duration.hidden=step.duration!=='rounds';select(card,'Durée',{rounds:'Un nombre de rounds',untilRemoved:'Jusqu’à son retrait par le MJ'},step.duration,value=>{step.duration=value;duration.hidden=value!=='rounds'});input(duration,'Nombre de rounds','number',step.rounds,value=>step.rounds=value,{min:1,max:100,step:1});card.append(duration)
      }
      const choices=document.createElement('div');choices.hidden=step.target!=='selected';choices.className='gm-rule-character-choices';select(card,'Cibles',{allHeroes:'Tous les héros',selected:'Personnages choisis',allEnemies:'Tous les ennemis du combat'},step.target,value=>{step.target=value;choices.hidden=value!=='selected'});for(const actor of getDefinition().characters){const label=document.createElement('label'),check=document.createElement('input');label.className='sequence-checkbox';check.type='checkbox';check.checked=step.characterIds.includes(actor.id);check.value=actor.id;check.addEventListener('change',()=>step.characterIds=[...choices.querySelectorAll('input:checked')].map(input=>input.value));label.append(check,document.createTextNode(actor.name));choices.append(label)}card.append(choices)
      const hint=document.createElement('p');hint.className='hint';hint.textContent='Le même effet est renouvelé, sans cumul. Le lever ne soigne pas gratuitement. Les rounds de l’essai avancent avec le bouton dédié ; les bonus de dégâts sont préparés pour les futures attaques.';card.append(hint)
    }

    if(step.kind==='health'){
      select(card,'Effet sur la vie',{damage:'Retirer des PV',heal:'Rendre des PV'},step.operation,value=>step.operation=value)
      const amount=input(card,'Montant','number',step.amount,value=>step.amount=value,{min:.01,max:step.unit==='percentMax'?100:1000000,step:'any'})
      select(card,'Unité',{points:'PV fixes',percentMax:'% des PV maximum'},step.unit,value=>{step.unit=value;amount.max=value==='percentMax'?100:1000000})
      const choices=document.createElement('div');choices.className='gm-rule-character-choices';choices.hidden=step.target!=='selected'
      select(card,'Cibles',{allHeroes:'Tous les héros',selected:'Personnages choisis',allEnemies:'Tous les ennemis du combat'},step.target,value=>{step.target=value;choices.hidden=value!=='selected'})
      for(const actor of getDefinition().characters){const label=document.createElement('label'),check=document.createElement('input');label.className='sequence-checkbox';check.type='checkbox';check.value=actor.id;check.checked=step.characterIds.includes(actor.id);check.addEventListener('change',()=>{step.characterIds=[...choices.querySelectorAll('input:checked')].map(input=>input.value)});label.append(check,document.createTextNode(actor.name));choices.append(label)}card.append(choices)
      const hint=document.createElement('p');hint.className='hint';hint.textContent='Modification directe, sans défense ni critique. Les PV restent entre 0 et le maximum. Les soins peuvent relever un personnage à 0 PV.';card.append(hint)
    }
    if(step.kind==='combat'){
      select(card,'Scène de combat',{'':'Décor actuel de la carte',...Object.fromEntries((getDefinition().combatScenes || []).map(scene=>[scene.id,scene.name+' · '+CAMPAIGN_COMBAT_SCENE_KINDS[scene.kind]]))},step.sceneId || '',value=>{if(value)step.sceneId=value;else delete step.sceneId})
      const list=document.createElement('div');card.append(list)
      function rows(){list.replaceChildren();for(const [index,entry]of step.enemies.entries()){
        const row=document.createElement('fieldset'),legend=document.createElement('legend');row.className='gm-rule-enemy';legend.textContent='Groupe '+(index+1);row.append(legend)
        select(row,'Ennemi',{'':'Choisir dans le bestiaire',...Object.fromEntries((getDefinition().bestiary || []).map(enemy=>[enemy.id,enemy.name]))},entry.enemyId,value=>{const enemy=getDefinition().bestiary.find(item=>item.id===value);entry.enemyId=value;entry.variant=enemy?.variants[0] || '';entry.level=enemy?.baseLevel || 1;rows()})
        const enemy=getDefinition().bestiary?.find(item=>item.id===entry.enemyId)
        select(row,'Catégorie',Object.fromEntries((enemy?.variants || []).map(key=>[key,DRAFT_ENEMY_VARIANTS[key].label])),entry.variant,value=>entry.variant=value)
        input(row,'Niveau','number',entry.level,value=>entry.level=value,{min:enemy?.baseLevel || 1,max:1000,step:1});input(row,'Nombre','number',entry.count,value=>entry.count=value,{min:1,max:20,step:1});button(row,'Retirer ce groupe',()=>{step.enemies.splice(index,1);rows()});list.append(row)
      }}
      button(card,'Ajouter des ennemis',()=>{if(step.enemies.length>=20)throw Error('20 ennemis maximum par rencontre.');const enemy=getDefinition().bestiary?.[0];if(!enemy)throw Error('Créez d’abord un ennemi dans le Bestiaire.');step.enemies.push({enemyId:enemy.id,variant:enemy.variants[0],level:enemy.baseLevel,count:1});rows()});rows();const hint=document.createElement('p');hint.className='hint';hint.textContent='Les PV et statistiques sont calculés selon la catégorie et le niveau du bestiaire. Un combat existant ne sera pas remplacé.';card.append(hint)
    }
    const hint=document.createElement('p');hint.className='hint';hint.textContent='Cet effet attend votre confirmation. Il est simulé dans l’aperçu, et appliqué à la partie d’essai avec Déclencher.';card.append(hint)
  }
  return gameplayFields
}
function createDraftGmActionPlayer({getDefinition,audioLibrary,getLocationId,getTrialState,setTrialState}){
  const $=id=>document.getElementById(id),dialog=$('gmActionPreview'),store=createDraftAudioStore(),audio=new Audio();audio.loop=false;let action=null,index=-1,timer=null,shakeTimer=null,generation=0,soundGeneration=0,url=null,live=false,simulation=null,runId=null,pendingRule=null,externalPlace=null
  const rewardPresentation=createDraftRewardPresentation({getDefinition})
  const appearance=createDraftCharacterAppearance({container:$('gmActionActor'),image:$('gmActionActorImage'),name:$('gmActionActorName')})
  const imageMotion=createDraftImageMotionPlayer($('gmActionMotionLayer'))
  const effect=createDraftSequencePlayer($('gmActionEffectStage'),$('gmActionEffects'),()=>{})
  function stopSound(){soundGeneration++;audio.pause();audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);url=null}
  function clearScene(){appearance.clear();imageMotion.stop();stopSound();effect.cancel();clearTimeout(shakeTimer);$('gmActionScene').classList.remove('action-scene-shake');for(const id of ['gmActionActorImage','gmActionIllustration']){$(id).removeAttribute('src');$(id).hidden=true}$('gmActionActor').hidden=true;$('gmActionActorName').textContent='';$('gmActionText').hidden=true;$('gmActionText').textContent=''}
  function hideRule(){$('gmActionRulePanel').hidden=true;$('gmActionScene').hidden=false;pendingRule=null;$('gmActionNext').disabled=false}
  function cancel(){rewardPresentation.close();generation++;clearTimeout(timer);clearScene();hideRule()}
  async function playSound(step){stopSound();const token=soundGeneration;try{const track=getDefinition().audioTracks?.find(item=>item.id===step.audioId);if(!track)throw Error('Son introuvable.');let source;if(track.source==='custom'){const blob=await store.get(track.sha256);if(token!==soundGeneration)return;if(!blob)throw Error('Son absent de ce navigateur : réassociez le fichier dans « Mes sons ».');source=URL.createObjectURL(blob);url=source}else source=track.path;if(token!==soundGeneration)return;audio.volume=step.volume/100;audio.src=source;await audio.play()}catch(error){if(token===soundGeneration&&dialog.open)$('gmActionPreviewError').textContent=error.name==='NotAllowedError'?'Cliquez sur Rejouer pour autoriser le son.':error.message}}
  audio.addEventListener('error',()=>{if(dialog.open&&audio.getAttribute('src'))$('gmActionPreviewError').textContent='Impossible de lire ce son. Vous pouvez continuer l’aperçu.'})
  function background(){const place=getDefinition().locations?.find(item=>item.id===$('gmActionPreviewMap').value) || (externalPlace?.id===$('gmActionPreviewMap').value?externalPlace:null);$('gmActionBackground').hidden=!place?.background;if(place?.background)$('gmActionBackground').src=place.background;else $('gmActionBackground').removeAttribute('src')}
  function ruleState(){return live?getTrialState():simulation}
  function showRule(step){pendingRule=step;stopSound();effect.cancel();$('gmActionRulePanel').hidden=false;$('gmActionScene').hidden=true;$('gmActionRuleMode').textContent=live?'PARTIE D’ESSAI · effet de jeu réel sur cet essai':'SIMULATION · aucune modification de la partie d’essai';$('gmActionRuleSummary').textContent=step.kind==='reward'?'Récompense par destinataire : '+[step.xp?step.xp+' XP':'',step.gold?step.gold+' or':'',step.itemName?step.itemName+' × '+step.quantity:''].filter(Boolean).join(' · ')+' — '+(step.target==='allHeroes'?'tous les héros':step.characterIds.map(id=>getDefinition().characters.find(actor=>actor.id===id).name).join(', ')):step.kind==='status'?(step.operation==='remove'?'Lever ':'Appliquer ')+step.label+(step.operation==='apply'?' ('+CAMPAIGN_STATUS_MODIFIERS[step.modifier]+' '+(step.value>0?'+':'')+step.value+', '+(step.duration==='rounds'?step.rounds+' round(s)':'jusqu’au retrait')+')':'')+' — '+(step.target==='allHeroes'?'tous les héros':step.target==='allEnemies'?'ennemis du combat':step.characterIds.map(id=>getDefinition().characters.find(actor=>actor.id===id).name).join(', ')):step.kind==='combat'?'Démarrer un combat : '+step.enemies.map(entry=>{const enemy=getDefinition().bestiary.find(item=>item.id===entry.enemyId);return entry.count+' × '+enemy.name+' ('+DRAFT_ENEMY_VARIANTS[entry.variant].label+', niveau '+entry.level+')'}).join(' ; '):(step.operation==='heal'?'Rendre ':'Retirer ')+step.amount+(step.unit==='percentMax'?' % des PV maximum':' PV')+' — '+(step.target==='allHeroes'?'tous les héros':step.target==='allEnemies'?'tous les ennemis du combat':step.characterIds.map(id=>getDefinition().characters.find(actor=>actor.id===id).name).join(', '));renderDraftActionState($('gmActionRuleState'),getDefinition(),ruleState());$('gmActionRuleApply').textContent=live?'Appliquer à la partie d’essai':'Simuler cet effet';$('gmActionRuleApply').disabled=false;$('gmActionRuleSkip').disabled=false;$('gmActionRuleResult').textContent='';$('gmActionNext').disabled=true}
  $('gmActionRuleApply').addEventListener('click',()=>{if(!pendingRule)return;try{const appliedStep=pendingRule,result=applyCampaignGameplayStep(getDefinition(),ruleState(),pendingRule,runId+'-'+index);if(live)setTrialState(result.state);else simulation=result.state;renderDraftActionState($('gmActionRuleState'),getDefinition(),result.state);$('gmActionRuleResult').textContent=result.changes.map(change=>change.kind==='reward'?change.name+' : '+change.xp+' XP, '+change.gold+' or'+(change.itemName?', '+change.itemName+' × '+change.quantity:'')+' · niveau '+change.after.level:change.kind==='status'?change.name+' : '+change.label+(change.operation==='remove'?' levé.':' appliqué.') :change.kind==='combat'?'Combat démarré avec '+change.count+' ennemi(s).':change.name+' : '+change.before+' → '+change.after+' PV').join(' · ');pendingRule=null;$('gmActionRuleApply').disabled=true;$('gmActionRuleSkip').disabled=true;$('gmActionNext').disabled=false;if(appliedStep.kind==='reward'&&!result.duplicate)rewardPresentation.open(result.changes,appliedStep,live?'live':'simulation')}catch(error){$('gmActionRuleResult').textContent=error.message}})
  $('gmActionRuleSkip').addEventListener('click',()=>{pendingRule=null;$('gmActionRuleApply').disabled=true;$('gmActionRuleSkip').disabled=true;$('gmActionRuleResult').textContent='Effet ignoré. Aucune modification.';$('gmActionNext').disabled=false})
  function next(){clearTimeout(timer);if(!action)return;if(index>=action.steps.length-1){dialog.close();return}hideRule();index++;const step=action.steps[index],token=++generation;$('gmActionPreviewError').textContent='';$('gmActionPreviewStatus').textContent='Étape '+(index+1)+' / '+action.steps.length+' · '+({text:'Texte — continuez quand vous avez terminé la lecture',npc:'Apparition du PNJ',image:'Illustration',imageMotion:'Animation d’image',sound:'Son',effect:'Effet visuel',clear:'Scène effacée',health:'Modifier les PV — confirmation MJ',combat:'Déclencher un combat — confirmation MJ',reward:'Récompense — confirmation MJ',status:'Bénédiction / malédiction — confirmation MJ'}[step.kind]);$('gmActionNext').textContent=index===action.steps.length-1?(live?'Fermer la scène':'Terminer l’aperçu'):'Étape suivante'
    if(step.kind==='text'){$('gmActionText').textContent=step.text;$('gmActionText').hidden=false;$('gmActionText').scrollTop=0}
    if(step.kind==='npc'){const npc=getDefinition().npcs?.find(item=>item.id===step.npcId);appearance.show(npc,{force:true})}
    if(step.kind==='imageMotion')imageMotion.play(step.animation,{anchors:draftImageMotionAnchors($('gmActionScene'),$('gmActionActor'),$('gmActionIllustration'))})
    if(step.kind==='image'){$('gmActionIllustration').src=step.image;$('gmActionIllustration').hidden=false}
    if(step.kind==='sound')playSound(step)
    if(step.kind==='effect'){const phase={enabled:true,effect:step.effect,duration:step.duration*1000,color:step.color,size:100,direction:'forward',darken:step.darken,shake:false,flash:step.flash,images:[]},disabled={...phase,enabled:false};effect.play({visual:{intensity:step.intensity,sequence:{preparation:phase,launch:disabled,impact:disabled}}});clearTimeout(shakeTimer);$('gmActionScene').classList.remove('action-scene-shake');if(step.shake){void $('gmActionScene').offsetWidth;$('gmActionScene').classList.add('action-scene-shake');shakeTimer=setTimeout(()=>$('gmActionScene').classList.remove('action-scene-shake'),step.duration*1000)}}
    if(step.kind==='clear')clearScene()
    if(['health','combat','status','reward'].includes(step.kind))showRule(step)
    if(step.advance==='auto'&&!['text','health','combat','status','reward'].includes(step.kind)&&index<action.steps.length-1)timer=setTimeout(()=>{if(token===generation&&dialog.open)next()},step.delay*1000)
  }
  function replay(){if(live)return;cancel();simulation=createCampaignActionSession(getDefinition());runId=crypto.randomUUID();index=-1;next()}
  function open(value,only,execute=false,place){cancel();externalPlace=place || null;live=execute;simulation=createCampaignActionSession(getDefinition());runId=crypto.randomUUID();$('gmActionReplay').hidden=live;action=copyCampaignContent(value);if(only!==undefined)action.steps=[action.steps[only]];$('gmActionPreviewName').textContent=value.name || 'Essai du bouton';const select=$('gmActionPreviewMap');select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Sans décor';select.append(blank);for(const place of getDefinition().locations || []){const option=document.createElement('option');option.value=place.id;option.textContent=place.name;select.append(option)}if(externalPlace&&!Array.from(select.options).some(option=>option.value===externalPlace.id)){const option=document.createElement('option');option.value=externalPlace.id;option.textContent=externalPlace.name;select.append(option)}select.value=externalPlace?.id || value.locationIds?.[0] || getLocationId() || '';background();audioLibrary.holdForAction(true);if(!dialog.open)dialog.showModal();index=-1;next();$('gmActionNext').focus()}
  $('gmActionPreviewMap').addEventListener('change',()=>{appearance.clear();background()});$('gmActionPreviewClose').addEventListener('click',()=>dialog.close());$('gmActionNext').addEventListener('click',next);$('gmActionReplay').addEventListener('click',replay);dialog.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented){event.preventDefault();event.stopPropagation();dialog.close()}});dialog.addEventListener('close',()=>{cancel();action=null;externalPlace=null;$('gmActionBackground').removeAttribute('src');audioLibrary.holdForAction(false)});window.addEventListener('pagehide',cancel)
  return {open,previewReward(step){const result=applyCampaignGameplayStep(getDefinition(),createCampaignActionSession(getDefinition()),step,'visual-reward');rewardPresentation.open(result.changes,step,'test')},close(){if(dialog.open)dialog.close();else cancel()}}
}
// Shared artwork from the historical GM bar; editor-only markup, no game mutations.
function decorateDraftGmButton(button,{label,emoji='',image=''}={}){
  button.classList.add('draft-gm-art-button');button.replaceChildren();button.title=label
  if(image){const icon=document.createElement('img');icon.src='images/'+image;icon.alt='';icon.draggable=false;button.append(icon)}
  if(emoji){const icon=document.createElement('span');icon.className='draft-gm-art-emoji';icon.textContent=emoji+' ';icon.setAttribute('aria-hidden','true');button.append(icon)}
  const caption=document.createElement('span');caption.className='draft-gm-art-caption';caption.textContent=label;button.append(caption)
}
function createDraftGmActionPanel({animationWorkshop,getDefinition,getDraftId,commit,status,getLocationId,audioLibrary}){
  const $=id=>document.getElementById(id),dialog=$('gmActionEditor'),player=createDraftGmActionPlayer({getDefinition,audioLibrary,getLocationId,getTrialState:()=>trial.get(),setTrialState:value=>trial.set(value)}),labels={reward:'Récompense',text:'Texte',npc:'PNJ',image:'Image',sound:'Son',effect:'Effet visuel',clear:'Effacer la scène',health:'Modifier les PV',combat:'Déclencher un combat',status:'Bénédiction / malédiction',imageMotion:'Animation d’image'};let trial;let selected=null,steps=[],generation=0,pending=0
  trial=createDraftGmTrialSession({getDefinition,getDraftId,status})
  const contextual=setupDraftGmActionHelp()
  function error(text=''){$('gmActionError').textContent=text;if(text&&!dialog.open)status(text,true)}
  function attempt(fn){return ()=>{try{fn()}catch(e){error(e.message)}}}
  function defaults(kind){return {kind,advance:['effect','imageMotion'].includes(kind)?'auto':'manual',delay:2,...(kind==='text'?{text:''}:kind==='npc'?{npcId:getDefinition().npcs?.[0]?.id || ''}:kind==='sound'?{audioId:getDefinition().audioTracks?.[0]?.id || '',volume:70}:kind==='effect'?{effect:'smoke',duration:2,color:'#9c74ca',intensity:2,darken:false,shake:false,flash:false}:kind==='image'?{image:''}:kind==='reward'?{xp:20,gold:0,itemName:'',quantity:1,text:'',image:'',target:'allHeroes',characterIds:[]}:kind==='health'?{operation:'damage',amount:10,unit:'points',target:'allHeroes',characterIds:[]}:kind==='imageMotion'?{animation:null}:kind==='combat'?{enemies:[]}:kind==='status'?{operation:'apply',effectId:'effect-'+crypto.randomUUID(),label:'',category:'blessing',modifier:'defense',value:2,duration:'rounds',rounds:3,target:'allHeroes',characterIds:[]}:{})}}
  function input(parent,label,type,value,onChange,extra={}){const wrap=document.createElement('label'),el=document.createElement(type==='textarea'?'textarea':'input');wrap.textContent=label;if(type!=='textarea')el.type=type;Object.assign(el,extra);el.value=value;el.addEventListener('input',()=>onChange(type==='number'||type==='range'?el.valueAsNumber:el.value));wrap.append(el);parent.append(wrap);return el}
  function select(parent,label,options,value,onChange){const wrap=document.createElement('label'),el=document.createElement('select');wrap.textContent=label;el.setAttribute('aria-label',label);for(const [key,name]of Object.entries(options)){const option=document.createElement('option');option.value=key;option.textContent=name;el.append(option)}el.value=value;el.addEventListener('change',()=>onChange(el.value));wrap.append(el);parent.append(wrap);return el}
  function button(parent,label,fn,aria=label){const el=document.createElement('button');el.type='button';el.textContent=label;el.setAttribute('aria-label',aria);el.addEventListener('click',attempt(fn));parent.append(el);return el}
  const gameplayFields=createDraftGmGameplayFields({getDefinition,getSteps:()=>steps,input,select,button,renderSteps})
  function identity(){const name=$('gmActionName').value.trim() || 'Votre bouton',emoji=$('gmActionEmoji').value.trim(),group=$('gmActionGroup').value.trim() || 'Événements';decorateDraftGmButton($('gmActionButtonPreview'),{label:name,emoji,image:emoji?'':'elementicon.png'});$('gmActionDestination').textContent='À retrouver dans Aperçu → Menu MJ → Boutons MJ → '+group+'.';}
  for(const id of ['gmActionName','gmActionEmoji','gmActionGroup'])$(id).addEventListener('input',identity)
  for(const emoji of ['👻','✨','⚔️','📜','💀','🌫️','🔥','💚'])button($('gmActionEmojiChoices'),emoji,()=>{$('gmActionEmoji').value=emoji;identity()},'Choisir '+emoji)
  $('gmActionGroupFilter').addEventListener('change',render)
  function read(only){if(pending)throw Error('Attendez la préparation de l’image.');const action={id:selected || 'event-'+crypto.randomUUID(),emoji:$('gmActionEmoji').value.trim(),group:$('gmActionGroup').value.trim(),name:$('gmActionName').value.trim() || (only!==undefined?'Essai de l’étape':''),locationIds:[...document.querySelectorAll('#gmActionLocations input:checked')].map(el=>el.value),steps:only===undefined?steps:[steps[only]]};return createCampaignGmActions([action],getDefinition())[0]}
  function renderSteps(){contextual.revealUsed(steps);const list=$('gmActionSteps');list.replaceChildren();for(const [index,step]of steps.entries()){const card=document.createElement('fieldset'),legend=document.createElement('legend');card.className='gm-action-step';card.dataset.kind=step.kind;legend.textContent=(index+1)+'. '+labels[step.kind];card.append(legend)
    if(step.kind==='text'){input(card,'Texte affiché','textarea',step.text,value=>step.text=value,{maxLength:5000,rows:4});const hint=document.createElement('p');hint.className='hint';hint.textContent='Ce texte attend le clic du MJ. Il reste visible aux étapes suivantes, jusqu’à un autre texte ou « Effacer la scène ».';card.append(hint)}
    if(step.kind==='npc'){select(card,'Personnage à afficher',{'':'Choisir un PNJ',...Object.fromEntries((getDefinition().npcs || []).map(npc=>[npc.id,npc.name]))},step.npcId,value=>step.npcId=value);if(!getDefinition().npcs?.length){const hint=document.createElement('p');hint.textContent='Créez d’abord un PNJ dans l’onglet PNJ et alliés.';card.append(hint)}}
    if(step.kind==='imageMotion'){
      const info=document.createElement('p');info.className='hint';info.textContent=step.animation?'Image animée · '+step.animation.duration/1000+' s':'Importez une image et dessinez son mouvement dans l’atelier.';card.append(info)
      button(card,step.animation?'Modifier dans l’atelier':'Ouvrir l’atelier',()=>animationWorkshop.open({animation:step.animation,mode:'event',title:'Animation du bouton MJ « '+($('gmActionName').value.trim() || 'Nouveau bouton')+' »',onApply:value=>{if(!steps.includes(step))return;step.animation=value;step.delay=value.duration/1000;renderSteps();error('Animation ajoutée au bouton en préparation. Appliquez le bouton, puis enregistrez le brouillon.')}}))
    }
    if(step.kind==='image'||step.kind==='reward'){
const img=document.createElement('img');img.className='gm-action-image';img.alt='Image de l’étape';img.hidden=!step.image;if(step.image)img.src=step.image;const label=document.createElement('label'),file=document.createElement('input');label.textContent='Votre image (PNG, JPEG ou WebP)';file.type='file';file.accept='image/png,image/jpeg,image/webp';file.addEventListener('change',async()=>{const chosen=file.files[0];file.value='';if(!chosen)return;const token=generation,request=(step.request || 0)+1;step.request=request;pending++;error('Préparation de l’image…');try{const data=await readDraftImage(chosen,{maxSide:1200,maxLength:600000,preserveTransparency:true});if(token===generation&&steps.includes(step)&&step.request===request){step.image=data;img.src=data;img.hidden=false;error()}}catch(e){if(token===generation&&steps.includes(step)&&step.request===request)error(e.message)}finally{if(token===generation)pending--}});label.append(file);card.append(label,img);button(card,'Retirer l’image',()=>{step.request=(step.request || 0)+1;step.image='';img.removeAttribute('src');img.hidden=true})}
    if(step.kind==='sound'){const sound=select(card,'Son de la campagne',{},step.audioId,value=>step.audioId=value);audioLibrary.fillSelect(sound,step.audioId);button(card,'Mes sons / importer un fichier',()=>audioLibrary.openForAction(id=>{if(dialog.open&&steps.includes(step)){step.audioId=id;audioLibrary.fillSelect(sound,id)}}));input(card,'Volume (%)','number',step.volume,value=>step.volume=value,{min:0,max:100,step:5})}
    if(step.kind==='effect'){select(card,'Effet',DRAFT_SEQUENCE_LABELS,step.effect,value=>step.effect=value);input(card,'Couleur','color',step.color,value=>step.color=value);select(card,'Intensité',{'1':'Douce','2':'Normale','3':'Forte'},String(step.intensity),value=>step.intensity=Number(value));input(card,'Durée de l’effet (secondes)','number',step.duration,value=>step.duration=value,{min:.2,max:8,step:.1});for(const [key,title]of Object.entries({darken:'Assombrir',shake:'Tremblement',flash:'Flash doux'})){const label=document.createElement('label'),check=document.createElement('input');label.className='sequence-checkbox';check.type='checkbox';check.checked=step[key];check.addEventListener('change',()=>step[key]=check.checked);label.append(check,document.createTextNode(title));card.append(label)}}
    if(step.kind==='clear'){const hint=document.createElement('p');hint.textContent='Retire le personnage, le texte, l’image et les effets ; arrête le son de la scène.';card.append(hint)}
    if(step.kind==='reward'){renderDraftRewardFields(card,step,{getDefinition,input,select});button(card,'Tester uniquement le visuel',()=>player.previewReward(read(index).steps[0]))}
    if(['health','combat','status'].includes(step.kind))gameplayFields(card,step)
    if(!['text','health','combat','status','reward'].includes(step.kind)){const delayWrap=document.createElement('div');delayWrap.hidden=step.advance!=='auto';select(card,'Passer à la suite',{'manual':'Au clic du MJ','auto':'Après un délai'},step.advance,value=>{step.advance=value;delayWrap.hidden=value!=='auto'});input(delayWrap,'Attendre (secondes)','number',step.delay,value=>step.delay=value,{min:.2,max:30,step:.1});card.append(delayWrap)}
    const controls=document.createElement('div');controls.className='gm-action-add';button(controls,'Voir cette étape',()=>player.open(read(index)));button(controls,'↑',()=>{[steps[index-1],steps[index]]=[steps[index],steps[index-1]];renderSteps()},'Monter l’étape '+(index+1)).disabled=index===0;button(controls,'↓',()=>{[steps[index+1],steps[index]]=[steps[index],steps[index+1]];renderSteps()},'Descendre l’étape '+(index+1)).disabled=index===steps.length-1;button(controls,'Retirer',()=>{steps.splice(index,1);renderSteps()},'Retirer l’étape '+(index+1));card.append(controls);list.append(card)
  }if(!steps.length)list.textContent='Commencez par un modèle ou ajoutez votre premier élément ci-dessous.'}
  function edit(action){contextual.open(action);generation++;pending=0;selected=action?.id || null;steps=copyCampaignContent(action?.steps || []);$('gmActionEditorTitle').textContent=action?'Modifier le bouton MJ':'Créer un bouton MJ';$('gmActionName').value=action?.name || '';$('gmActionEmoji').value=action?.emoji || '';$('gmActionGroup').value=action?.group || '';const groups=$('gmActionGroups');groups.replaceChildren();for(const name of new Set(['Événements',...(getDefinition().gmActions || []).map(item=>item.group || 'Événements')])){const option=document.createElement('option');option.value=name;groups.append(option)}identity();const locations=$('gmActionLocations');locations.replaceChildren();for(const place of getDefinition().locations || []){const label=document.createElement('label'),check=document.createElement('input');label.className='sequence-checkbox';check.type='checkbox';check.value=place.id;check.checked=action?.locationIds.includes(place.id) || false;label.append(check,document.createTextNode(place.name));locations.append(label)}error();renderSteps();dialog.showModal();$('gmActionName').focus()}
  for(const button of document.querySelectorAll('[data-action-kind]'))button.addEventListener('click',attempt(()=>{if(steps.length>=30)throw Error('30 étapes maximum par bouton.');steps.push(defaults(button.dataset.actionKind));renderSteps()}))
  for(const button of document.querySelectorAll('[data-action-model]'))button.addEventListener('click',()=>{if(steps.length&&!window.confirm('Remplacer les étapes en préparation par ce modèle ?'))return;const npc={...defaults('npc'),advance:'auto',delay:.6},text={...defaults('text'),text:'Bienvenue. J’ai quelque chose à vous révéler…'};if(['blessing','curse'].includes(button.dataset.actionModel)){steps=[{...defaults('status'),label:button.dataset.actionModel==='blessing'?'Protection bienveillante':'Marque du parjure',category:button.dataset.actionModel,modifier:button.dataset.actionModel==='blessing'?'defense':'maxHP',value:button.dataset.actionModel==='blessing'?2:-15,duration:button.dataset.actionModel==='blessing'?'rounds':'untilRemoved'}];renderSteps();return}steps=button.dataset.actionModel==='announcement'?[{...text,text:'Un nouvel événement commence…'}]:button.dataset.actionModel==='dialogue'?[npc,text]:[{...defaults('effect'),darken:true,delay:1},npc,text];renderSteps()})
  $('gmActionNew').addEventListener('click',()=>edit());$('gmActionCancel').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;pending=0;steps=[];selected=null});$('gmActionTest').addEventListener('click',attempt(()=>player.open(read())));$('gmActionApply').addEventListener('click',attempt(()=>{const action=read(),all=getDefinition().gmActions || [];commit(createCampaignDefinition({...getDefinition(),gmActions:selected?all.map(item=>item.id===selected?action:item):[...all,action]}));dialog.close();render();status('Bouton '+(action.emoji? action.emoji+' ':'')+action.name+' disponible dans Aperçu → Menu MJ → Boutons MJ → '+(action.group || 'Événements')+'. Enregistrez le brouillon.')}));$('gmActionFilter').addEventListener('change',render)
  function render(){trial.render();const filter=$('gmActionFilter'),previous=filter.value;filter.replaceChildren();for(const [id,name]of [['all','Tous les boutons'],['unassigned','À classer'],...(getDefinition().locations || []).map(place=>[place.id,place.name])]){const option=document.createElement('option');option.value=id;option.textContent=name;filter.append(option)}filter.value=[...filter.options].some(o=>o.value===previous)?previous:'all';const groupFilter=$('gmActionGroupFilter'),oldGroup=groupFilter.value;groupFilter.replaceChildren();for(const name of ['Tous les onglets',...new Set((getDefinition().gmActions || []).map(item=>item.group || 'Événements'))]){const option=document.createElement('option');option.value=name;option.textContent=name;groupFilter.append(option)}groupFilter.value=[...groupFilter.options].some(item=>item.value===oldGroup)?oldGroup:'Tous les onglets';const list=$('gmActionList');list.replaceChildren();for(const action of getDefinition().gmActions || []){if(groupFilter.value!=='Tous les onglets'&&(action.group || 'Événements')!==groupFilter.value)continue;if(filter.value==='unassigned'?action.locationIds.length:filter.value!=='all'&&!action.locationIds.includes(filter.value))continue;const card=document.createElement('article'),title=document.createElement('h3'),summary=document.createElement('p'),where=document.createElement('p');card.className='workspace-card gm-action-card';title.textContent=(action.emoji? action.emoji+' ':'')+action.name;summary.textContent=action.steps.map(step=>labels[step.kind]).join(' → ');where.className='hint';where.textContent='Menu MJ → Boutons MJ → '+(action.group || 'Événements')+' · '+(action.locationIds.map(id=>getDefinition().locations?.find(place=>place.id===id)?.name).join(' · ') || 'Toutes les cartes');card.append(title,summary,where);button(card,'Tester',()=>player.open(action),'Tester le bouton '+action.name);button(card,'Déclencher en partie d’essai',()=>player.open(action,undefined,true),'Déclencher le bouton '+action.name);button(card,'Modifier',()=>edit(action),'Modifier le bouton '+action.name);button(card,'Dupliquer',()=>{commit(createCampaignDefinition({...getDefinition(),gmActions:[...getDefinition().gmActions,{...copyCampaignContent(action),id:'event-'+crypto.randomUUID(),name:(action.name+' — copie').slice(0,120)}]}));render()},'Dupliquer le bouton '+action.name);button(card,'Retirer',()=>{if(!window.confirm('Retirer ce bouton de la campagne ?'))return;commit(createCampaignDefinition({...getDefinition(),gmActions:getDefinition().gmActions.filter(item=>item.id!==action.id)}));render()},'Retirer le bouton '+action.name);list.append(card)}if(!list.children.length)list.textContent='Aucun bouton ici. Créez votre première scène.'}
  return {render,getState:()=>trial.get(),setState:value=>trial.set(value),subscribe:listener=>trial.subscribe(listener),play(action,place){player.open(action,undefined,true,place)},close(){player.close();if(dialog.open)dialog.close()}}
}
function createDraftTrialCombatPanel({getDefinition,getState,setState,getBoard,onChange,status}){
  const stage=document.createElement('div'),effects=document.createElement('div'),motionLayer=document.createElement('div'),announcement=document.createElement('p');stage.id='playCombatStage';stage.className='ability-stage';effects.id='playCombatFx';motionLayer.className='draft-motion-layer';announcement.id='playCombatAnnouncement';stage.append(effects,motionLayer,announcement);getBoard().append(stage)
  const motion=createDraftImageMotionPlayer(motionLayer),sequence=createDraftSequencePlayer(stage,effects,()=>{});let timer=null,busy=false
  const feedback=createDraftCombatFeedback({dialog:document.getElementById('campaignPlayPreview'),getBoard,actorNode})
  const effectLabels={shield:'Bouclier',poison:'Poison',stun:'Étourdissement',damageBoost:'Dégâts augmentés',damageReduction:'Dégâts réduits'}
  function text(parent,tag,value,className){const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;parent.append(node);return node}
  function button(parent,label,action){const node=document.createElement('button');node.type='button';node.textContent=label;node.addEventListener('click',()=>{try{action()}catch(error){status(error.message,true)}});parent.append(node);return node}
  function cancel(){feedback.cancel();clearTimeout(timer);timer=null;motion.stop();sequence.cancel();announcement.textContent='';busy=false}
  function actorNode(id){return [...getBoard().querySelectorAll('[data-token-id],[data-enemy-id]')].find(node=>node.dataset.enemyId===id||node.dataset.tokenId==='hero-'+id||node.dataset.actorId===id)}
  function play(event,impacts=[]){
    if(!event&&!impacts.length)return;cancel();busy=true;onChange({animating:true});const ability=event?.ability
    let effectDuration=0
    const plan=feedback.play(event,impacts,()=>{if(!ability)return;const phase={enabled:true,effect:ability.visual.preset,duration:1100,color:ability.visual.color,size:100,direction:actorNode(event.sourceId)?.dataset.enemyId?'reverse':'forward',darken:false,shake:false,flash:false,images:[]},composed=ability.visual.sequence || {order:['launch'],launch:phase};sequence.play({...ability,visual:{...ability.visual,sequence:composed}});if(ability.visual.animation)motion.play(ability.visual.animation,{anchors:draftImageMotionAnchors(stage,actorNode(event.sourceId),actorNode(event.targetIds[0]))})})
    if(ability){announcement.textContent=campaignAbilityAnnouncement(ability,event.name)+(event.failed?' · Échec critique':event.critical?' · Critique !':'');const composed=ability.visual.sequence;effectDuration=event.failed?0:Math.max(ability.visual.animation?.duration || 0,composed?(composed.order || Object.keys(CAMPAIGN_SEQUENCE_PHASES)).reduce((sum,key)=>sum+(composed[key]?.enabled?composed[key].duration:0),0):1100)}
    const duration=window.matchMedia('(prefers-reduced-motion: reduce)').matches?plan.duration:Math.max(plan.duration,plan.impactDelay+effectDuration+100)
    timer=setTimeout(()=>{cancel();onChange({finished:true})},duration);onChange()
  }
  function command(source,ability,targetId,skip=false){const before=getState(),result=performCampaignTrialTurn(getDefinition(),before,{actorId:source.id,turn:before.combat.play.turn,abilityId:ability?.id,targetId,skip});busy=true;setState(result.state);if(result.event||result.impacts?.length)play(result.event,result.impacts);else{busy=false;onChange({finished:true})}}
  function renderParticipants(parent,definition,state){
    parent.replaceChildren();const fighters=campaignTrialFighters(definition,state),current=campaignTrialCurrent(definition,state),roster=text(parent,'details','','trial-roster');text(roster,'summary','Participants · Points de vie');const list=text(roster,'div','','trial-fighters');list.setAttribute('aria-label','Participants et points de vie')
    for(const fighter of fighters){const row=text(list,'div','','trial-fighter'+(fighter.id===current?.id?' trial-fighter-current':'')+(fighter.actor.hp<=0?' trial-fighter-ko':''));row.dataset.fighterId=fighter.id;row.dataset.side=fighter.side;const base=fighter.side==='heroes'?definition.characters.find(actor=>actor.id===fighter.refId):definition.bestiary?.find(actor=>actor.id===fighter.refId),portrait=base?.appearance?.portrait || base?.portrait || 'images/draft-hero.svg',image=document.createElement('img');image.src=portrait;image.alt='';image.addEventListener('error',()=>{image.src='images/draft-hero.svg'},{once:true});row.append(image);text(row,'strong',fighter.name);text(row,'span',fighter.actor.hp+' / '+fighter.actor.maxHP+' PV');const bar=text(row,'div','','trial-hp-track'),fill=text(bar,'div','','trial-hp-fill'),pct=Math.max(0,Math.min(100,fighter.actor.hp/fighter.actor.maxHP*100));fill.style.width=pct+'%';fill.dataset.health=pct>50?'healthy':pct>25?'wounded':'critical';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','PV de '+fighter.name);bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',fighter.actor.maxHP);bar.setAttribute('aria-valuenow',fighter.actor.hp)}
    if(!fighters.length)text(parent,'p','Aucune rencontre préparée.','hint')
  }
  function render(parent){
    const definition=getDefinition(),state=getState(),combat=state.combat;renderParticipants(parent,definition,state)
    if(!combat){text(parent,'p','Préparez une rencontre dans Mobs ou déclenchez un bouton MJ de combat.');return}
    if(!combat.play){const label=document.createElement('label'),level=document.createElement('input');label.textContent='Niveau de test des héros';level.type='number';level.min=1;level.max=1000;level.value=1;level.id='playCombatHeroLevel';label.append(level);parent.append(label);text(parent,'p','Ce niveau fait évoluer leurs attaques ; les statistiques restent celles de leurs fiches.');button(parent,'Jouer ce combat',()=>setState(startCampaignTrialCombat(definition,getState(),{heroLevel:level.valueAsNumber,rules:definition.combatScenes?.find(scene=>scene.id===getState().combat.sceneId)?.rules || {initiative:'dice',specialOnce:true,criticalMultiplier:2}})));return}
    const fighters=campaignTrialFighters(definition,state),source=campaignTrialCurrent(definition,state);if(combat.play.rolls)text(parent,'p','Initiatives : '+combat.play.order.map(id=>{const f=fighters.find(f=>f.id===id),r=combat.play.rolls[id];return (f?.name || id)+' '+r.natural+' + '+r.bonus+' = '+r.total}).join(' · ')).className='trial-initiative-order'
    text(parent,'h4',combat.play.outcome?({victory:'Victoire',defeat:'Défaite',draw:'Match nul'}[combat.play.outcome]):'Round '+state.round+' · Tour de '+source?.name).id='playCombatTurn'
    for(const fighter of fighters){const list=(fighter.actor.combatEffects || []).map(e=>effectLabels[e.kind]+' '+e.value+(e.kind==='poison'?' % PV max':e.kind==='damageBoost'||e.kind==='damageReduction'?' %':'')+' · '+e.remaining+' tour(s)').join(' ; ');if(list)text(parent,'p',fighter.name+' : '+list).className='trial-combat-effects'}
    if(source){
      const identity=text(parent,'div','','trial-actor-heading'),base=source.side==='heroes'?definition.characters.find(actor=>actor.id===source.refId):definition.bestiary?.find(actor=>actor.id===source.refId),portrait=document.createElement('img');portrait.src=base?.appearance?.portrait || base?.portrait || 'images/draft-hero.svg';portrait.alt='';portrait.addEventListener('error',()=>{portrait.src='images/draft-hero.svg'},{once:true});identity.append(portrait);text(identity,'h4',source.name);text(identity,'p',(source.side==='heroes'?'Héros':'Ennemi')+' · Niveau '+source.level+' · '+source.actor.hp+' / '+source.actor.maxHP+' PV')
      text(parent,'p','Choisissez une attaque et sa cible. Vous pilotez aussi les ennemis. Un personnage à 0 PV ne joue plus.').className='hint'
      let previousKind=null;for(const original of [...source.abilities].sort((a,b)=>a.kind.localeCompare(b.kind))){const ability=resolveCampaignAbilityLevel(original,source.level),card=document.createElement('article');card.className='play-preview-card trial-action-card trial-action-'+ability.kind;if(previousKind!==ability.kind){text(parent,'h4',ability.kind==='special'?'Attaques spéciales':'Attaques normales');previousKind=ability.kind}card.dataset.combatAbility=ability.id;parent.append(card);text(card,'h4',ability.name).className='trial-attack-name';text(card,'p',ability.description || '');if(ability.effect.kind!=='none')text(card,'p',effectLabels[ability.effect.kind]+' : '+(ability.effect.kind==='stun'?'action neutralisée':ability.effect.value+(ability.effect.kind==='poison'?' % des PV max':' %'))+' · '+ability.effect.turns+' tour(s) de la cible.').className='trial-ability-effect';const usage=combat.play.usage[source.id]?.[ability.id],limit=ability.kind==='special'&&combat.play.rules?.specialOnce?1:ability.uses;text(card,'p',({damage:'Dégâts',heal:'Soin',protection:'Protection',effect:'Effet'}[ability.type])+' · D'+ability.dice+' · puissance '+ability.powerMin+'–'+ability.powerMax+' · '+(limit?Math.max(0,limit-(usage?.used || 0))+' utilisation(s) restante(s)':'utilisations illimitées')).className='hint'
        const targets=campaignTrialTargets(definition,state,source,ability),select=document.createElement('select'),multiple=['allAllies','allEnemies'].includes(ability.target);select.setAttribute('aria-label','Cible de '+ability.name)
        if(multiple){const option=document.createElement('option');option.textContent='Toutes les cibles autorisées ('+targets.length+')';select.append(option)}else for(const target of targets){const option=document.createElement('option');option.value=target.id;option.textContent=target.name+' · '+target.actor.hp+' / '+target.actor.maxHP+' PV';select.append(option)}select.disabled=multiple||ability.target==='self';card.append(select)
        const reason=campaignTrialUnavailable(state,source,ability),launch=button(card,'Lancer '+ability.name,()=>command(source,ability,select.value));launch.disabled=busy||!!reason||!targets.length;if(reason)text(card,'p',reason).className='hint'
      }
      if(!source.abilities.length)text(parent,'p','Ce participant n’a pas encore d’attaque : préparez ses capacités dans l’éditeur, ou passez son tour.')
      const skip=button(parent,'Passer le tour de '+source.name,()=>command(source,null,null,true));skip.disabled=busy
      if(busy)text(parent,'p','Animation en cours…').setAttribute('role','status')
    }
    const rules=document.createElement('details');text(rules,'summary','Comment les résultats sont calculés');text(rules,'p','Puissance entre le minimum et le maximum selon le dé, +1 par tranche de 5 dans la statistique choisie. Le 1 naturel échoue ; le maximum est critique (multiplicateur de la scène). La chance ajoute une face critique par tranche de 20, avec un plafond de 25 % des faces. La défense réduit les dégâts : défense / (100 + défense), au maximum 60 %. Les bonus et réductions de dégâts s’appliquent ensuite, puis les boucliers. Le poison utilise le pourcentage de PV maximum indiqué ; il agit à la fin du tour de sa cible. Les effets durent les tours de leur cible, les bénédictions les rounds complets. Un délai de 1 impose un round intermédiaire sans réutilisation. Les résistances narratives du bestiaire ne sont pas automatiques : utilisez une protection ou un effet MJ. Aucun soin ne relève un participant à 0 PV.');parent.append(rules)
  }
  return {render,cancel,isBusy:()=>busy}
}
// Draft-only histories: the original artwork, fed by the local trial session.
function createDraftCombatHistory({dialog,getDefinition,getState}){
  const root=document.createElement('aside');root.id='playCombatHistories';root.hidden=true;root.setAttribute('aria-label','Historiques du combat');root.innerHTML='<button type="button" id="playCombatHistoryClose">Fermer les historiques · Échap</button><details id="playCombatStates" open><summary>États du combat</summary><div class="trial-history-content"></div></details><details id="playAttackHistory" open><summary>Historique des attaques</summary><ol id="playCombatLog" class="trial-history-content"></ol></details><details id="playDiceHistory" open><summary>Historique des dés</summary><ol id="playCombatDiceLog" class="trial-history-content"></ol></details>';dialog.querySelector('.play-preview-content').append(root)
  const toggle=document.createElement('button');toggle.type='button';toggle.id='playCombatHistoryToggle';toggle.textContent='Historiques';toggle.setAttribute('aria-controls',root.id);toggle.setAttribute('aria-expanded','false');toggle.hidden=true;dialog.querySelector('#playPreviewDrawerClose').before(toggle)
  let visible=false,shown=false,signature=null,encounter=null
  const mobile=()=>window.matchMedia('(max-width:1000px)').matches
  function text(parent,tag,value,className){const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;parent.append(node);return node}
  function display(){root.hidden=!visible||!shown;toggle.hidden=!visible;toggle.setAttribute('aria-expanded',String(!root.hidden));dialog.classList.toggle('trial-history-open',!root.hidden)}
  function close(focus=false){shown=false;display();if(focus)toggle.focus({preventScroll:true})}
  toggle.addEventListener('click',()=>{shown=!shown;display();if(shown)root.querySelector('summary').focus({preventScroll:true})});root.querySelector('#playCombatHistoryClose').addEventListener('click',()=>close(true))
  dialog.addEventListener('cancel',event=>{if(event.target===dialog&&!event.defaultPrevented&&!root.hidden&&(mobile()||root.contains(document.activeElement))){event.preventDefault();close(true)}})
  dialog.addEventListener('close',()=>{visible=false;shown=false;signature=null;encounter=null;display();for(const node of root.querySelectorAll('.trial-history-content'))node.replaceChildren()})
  function render(active){
    const state=getState(),definition=getDefinition(),play=state.combat?.play,next=!!active&&!!play;if(next&&encounter!==state.combat.enemies[0]?.id){encounter=state.combat.enemies[0]?.id;shown=!mobile()}visible=next;display();if(!next)return
    const key=JSON.stringify([state.combat.enemies[0]?.id,state.round,play.turn,play.log,campaignTrialFighters(definition,state).map(f=>[f.id,f.actor.hp,f.actor.combatEffects,f.actor.statuses])]);if(key===signature)return;signature=key
    const opened=new Set([...root.querySelectorAll('[data-history-key][open]')].map(node=>node.dataset.historyKey)),scrolls=[...root.querySelectorAll(':scope>details,.trial-history-content')].map(node=>node.scrollTop)
    const states=root.querySelector('#playCombatStates>div');states.replaceChildren();const source=campaignTrialCurrent(definition,state);if(source)text(states,'p','Round '+state.round+' · '+source.name+' joue maintenant','trial-state-active')
    const labels={shield:'Bouclier',poison:'Poison',stun:'Étourdissement',damageBoost:'Dégâts augmentés',damageReduction:'Dégâts réduits'};let count=0
    for(const fighter of campaignTrialFighters(definition,state)){
      for(const effect of fighter.actor.combatEffects || []){count++;const row=text(states,'div','', 'trial-state-item');text(row,'strong',fighter.name+' — '+labels[effect.kind]);text(row,'p',(effect.kind==='stun'?'Action neutralisée':effect.value+(effect.kind==='shield'?' PV':effect.kind==='poison'?' % des PV max':' %'))+' · '+effect.remaining+' tour(s) restant(s)')}
      if(fighter.actor.statuses?.length){count+=fighter.actor.statuses.length;const row=text(states,'div','', 'trial-state-item');text(row,'strong',fighter.name);renderDraftActorStatuses(row,fighter.actor)}
    }if(!count)text(states,'p','Aucun effet actif.','trial-history-empty')
    const dice=root.querySelector('#playCombatDiceLog'),log=root.querySelector('#playCombatLog');dice.replaceChildren();log.replaceChildren();const groups=new Map()
    for(const entry of play.log){const id=entry.kind==='setup'?'setup':entry.round+':'+entry.turn;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(entry)}
    for(const [id,entries]of [...groups].reverse()){
      const attack=entries.find(entry=>entry.roll?.kind==='attack'),others=entries.filter(entry=>entry.roll?.kind!=='initiative');if(!others.length)continue
      const li=document.createElement('li');log.append(li)
      if(attack){const row=document.createElement('details');row.dataset.historyKey=id;row.open=opened.has(id);row.className='trial-attack-entry '+(attack.roll.failed?'trial-roll-fail':attack.roll.critical?'trial-roll-critical':attack.roll.type==='heal'?'trial-attack-heal':attack.roll.side==='enemies'?'trial-attack-enemy':'trial-attack-hero');li.append(row);text(row,'summary','R'+attack.round+' · '+attack.roll.name+' — '+attack.roll.ability+(attack.roll.failed?' · Échec critique':attack.roll.critical?' · Critique !':''));for(const entry of others)text(row,'p',entry.text)}else for(const entry of others)text(li,'p','R'+entry.round+' · '+entry.text)
    }
    for(const entry of [...play.log].reverse())if(entry.roll){const r=entry.roll,row=text(dice,'li','',r.failed?'trial-roll-fail':r.critical?'trial-roll-critical':'');text(row,'strong',r.name+' · '+(r.kind==='initiative'?'Initiative':r.ability));text(row,'p',r.kind==='initiative'?'D12 : '+r.natural+' + '+r.bonus+' = '+r.total:'D'+r.dice+' : '+r.natural+(r.bonus?' · bonus de puissance ('+(DRAFT_CHARACTER_STATS[r.stat] || r.stat)+') +'+r.bonus:'')+(r.failed?' · Échec critique':r.critical?' · Critique ×'+r.multiplier:''));text(row,'small','Round '+entry.round)}
    if(!dice.children.length)text(dice,'li','Aucun jet pour le moment.','trial-history-empty');if(!log.children.length)text(log,'li','Aucune attaque pour le moment.','trial-history-empty')
    ;[...root.querySelectorAll(':scope>details,.trial-history-content')].forEach((node,index)=>node.scrollTop=scrolls[index])
  }
  return {render,close}
}
// A reversible game view over the current draft and its existing local trial session.
function createDraftCampaignPlayView({getDefinition,getDraftId,getLocationId,audioLibrary,scenePresentation,battlePresentation,getState,setState,subscribe,playAction,onPreviewAbility}){
  const $=id=>document.getElementById(id),dialog=$('campaignPlayPreview'),views=new Map()
  let activeDraft=null,view=null,panel=null,selectedHero=null,actionGroup=null,restorePlace=null,workspaceWasOpen=false,audioObserver=null,resizeObserver=null,underlyingDialogs=new Set()
  const mapTransition=createDraftMapTransition(dialog)
  dialog.querySelector('.play-preview-content').append($('playPreviewNpc'))
  const npcAppearance=createDraftCharacterAppearance({container:$('playPreviewNpc'),image:$('playPreviewNpcImage'),name:$('playPreviewNpcName')})
  const artwork={heroes:['Héros','ficheicone.png'],maps:['Cartes','mapicon.png'],npcs:['PNJ','pnjicon.png'],enemies:['Mobs','mobicon.png'],actions:['Boutons MJ','elementicon.png'],combat:['Combat','mobicon.png']}
  for(const control of dialog.querySelectorAll('[data-play-panel]')){const [label,image]=artwork[control.dataset.playPanel];control.setAttribute('aria-label',label);decorateDraftGmButton(control,{label,image})}
  const combatHelpRoot=document.createElement('section');combatHelpRoot.id='playCombatHelpRoot';combatHelpRoot.hidden=true;combatHelpRoot.innerHTML='<h3>Votre premier combat</h3>';$('playPreviewDrawerContent').before(combatHelpRoot)
  const combatHelp=createDraftContextHelp(combatHelpRoot,{id:'playCombatContextHelp',title:'Le premier combat',anchor:'h3',cancelDialog:dialog,targetRoot:dialog,steps:[
    {title:'Préparez une rencontre dans Mobs',text:'Choisissez la scène, puis la catégorie, le niveau et le nombre d’ennemis. La scène règle le décor, la musique et l’introduction ; elle ne rend pas les ennemis plus forts. Rencontrer demande votre confirmation. Ce guide ne lance rien.',target:'[data-play-panel="enemies"]'},
    {title:'Lancez les initiatives dans Combat',text:'Après les écrans d’introduction, ouvrez Combat et choisissez le niveau de test des héros. Jouer ce combat calcule l’ordre des tours selon les règles de la scène : D12 avec bonus, ou perspicacité. Le niveau de test fait évoluer les attaques, sans remplacer les statistiques des fiches.',target:'[data-play-panel="combat"]'},
    {title:'Choisissez une attaque et une cible',text:'Le tour indique qui agit. Vous pilotez les héros et les ennemis. Choisissez une cible puis Lancer ; les PV et effets sont calculés. Les attaques indisponibles indiquent leur limite. Passer le tour permet de continuer sans attaquer.',target:'#playCombatTurn',fallback:'#playPreviewDrawerContent'},
    {title:'Lisez le résultat et revenez à la carte',text:'Historiques ouvre les dés, les attaques détaillées et les effets actifs. À la victoire ou la défaite, fermez l’écran de résultat pour revenir à la carte. Terminer interrompt le combat ; Réinitialiser remet tout l’essai à zéro après confirmation. Ces essais ne modifient ni le brouillon enregistré ni une partie en cours.',target:'#playCombatHistoryToggle'}
  ]})
  const combatHistory=createDraftCombatHistory({dialog,getDefinition,getState})
  const definition=()=>getDefinition(),places=()=>[
    ...(definition().locations || []),
    ...Object.entries(definition().world?.names || {}).map(([image,name])=>({id:'legacy:'+image,name:name || image,background:'images/'+image,description:'',legacy:true,legacyMusic:definition().world?.music?.[image]}))
  ]
  const mapPlace=()=>places().find(item=>item.id===view?.locationId),scene=()=>!getState().combat?.returned&&definition().combatScenes?.find(item=>item.id===getState().combat?.sceneId),place=()=>{const current=mapPlace(),chosen=scene();return chosen?{id:current?.id || 'combat-scene-'+chosen.id,name:chosen.name,background:chosen.background || current?.background,audioId:chosen.audioId}:current}
  let sceneSoundKey=null
  function syncScene(){const chosen=scene(),combat=getState().combat,key=chosen?combat.enemies[0]?.id+'|'+chosen.id:'map:'+view.locationId;if(sceneSoundKey!==key){sceneSoundKey=key;audioLibrary.viewPlace(place())}if(!dialog.open||!combat||combat.returned||document.getElementById('gmActionPreview').open||battlePresentation.isOpen()||combatPanel.isBusy())return;const run=combat.enemies[0]?.id;view.openings ||= [];view.outcomes ||= [];if(!view.openings.includes(run)){clearNpc();view.openings.push(run);battlePresentation.open('start',chosen,()=>{if(!dialog.open||getState().combat?.enemies[0]?.id!==run)return;if(chosen&&(chosen.introduction||chosen.portrait))scenePresentation.open(chosen,{place:mapPlace(),restoreOnClose:false});else if(!chosen){const enemy=getState().combat.enemies[0],base=definition().bestiary?.find(item=>item.id===enemy.enemyId);scenePresentation.open({name:enemy.name,kind:enemy.variant==='worldBoss'?'worldBoss':enemy.variant==='boss'?'boss':'normal',portrait:base?.appearance?.fullBody || base?.portrait,audioId:mapPlace()?.audioId || '',introduction:''},{place:mapPlace(),restoreOnClose:false})}setPanel('combat')});return}if(combat.play?.outcome&&!view.outcomes.includes(run)){view.outcomes.push(run);battlePresentation.open(combat.play.outcome==='victory'?'victory':'defeat',chosen,()=>{if(dialog.open&&getState().combat?.enemies[0]?.id===run){setState({...getState(),combat:{...getState().combat,returned:true}});setPanel(null)}})}}
  function status(text,error=false){$('playPreviewStatus').textContent=text;$('playPreviewStatus').classList.toggle('workspace-error',error)}
  function button(parent,label,run){const element=document.createElement('button');element.type='button';element.textContent=label;element.addEventListener('click',()=>{try{run()}catch(error){status(error.message,true)}});parent.append(element);return element}
  function text(parent,tag,value,className){const element=document.createElement(tag);element.textContent=value;if(className)element.className=className;parent.append(element);return element}
  function heroTokens(){if(!place())return [];const positions=view.positions[view.locationId] || {};return draftMapHeroTokens(definition(),view.locationId).map(token=>({...token,...positions[token.id]}))}
  const board=createDraftStagingBoard({getDefinition:definition,elements:{board:'playPreviewBoard',layer:'playPreviewTokens',image:'playPreviewMapImage'},onSelect:id=>{selectedHero=heroTokens().find(token=>token.id===id)?.refId || null;board.select(id)},onMove:(id,patch)=>{view.positions[view.locationId] ||= {};view.positions[view.locationId][id]=patch;renderBoard()}})
  const combatPanel=createDraftTrialCombatPanel({getDefinition:definition,getState,setState,getBoard:()=>$('playPreviewBoard'),onChange:({animating=false,finished=false}={})=>{if(animating&&window.matchMedia('(max-width:700px)').matches)setPanel(null);else if(finished&&dialog.open)setPanel('combat');else renderPanel();if(finished)syncScene();if(animating||finished)$('playPreviewDrawer').scrollTop=0},status})
  const turnPresentation=createDraftCombatTurnPresentation({dialog,getDefinition:definition,getState,getBoard:()=>$('playPreviewBoard'),isBusy:()=>combatPanel.isBusy(),isBlocked:()=>mapTransition.isActive()||[...document.querySelectorAll('dialog:modal')].some(other=>other!==dialog&&!underlyingDialogs.has(other))})
  function renderMapChoices(){const select=$('playPreviewMap');select.replaceChildren();const groups=new Map();for(const item of places()){
    const name=item.legacy?'Cartes du modèle':definition().mapGroups?.find(group=>group.id===item.groupId)?.name || 'À classer'
    if(!groups.has(name)){const group=document.createElement('optgroup');group.label=name;groups.set(name,group);select.append(group)}
    const option=document.createElement('option');option.value=item.id;option.textContent=item.name;groups.get(name).append(option)
  }if(!select.options.length){const option=document.createElement('option');option.textContent='Aucune carte préparée';option.value='';select.append(option)}select.value=view.locationId || '';select.disabled=!places().length}
  function clearNpc(){if(view)delete view.npcs[view.locationId];npcAppearance.clear()}
  function renderNpc(force=false){const key=view.npcs[view.locationId],ally=key?.startsWith('ally:'),figure=ally?definition().allies?.find(actor=>actor.id===key.slice(5)):definition().npcs?.find(actor=>actor.id===key);npcAppearance.show(figure?{...figure,...(ally?{image:figure.image.startsWith('images/')?figure.image:'images/'+figure.image}:{})}:null,{key,ally,force})}
  function fitBoard(){if(!dialog.open)return;const frame=dialog.getBoundingClientRect(),dockSpace=Math.ceil(frame.bottom-dialog.querySelector('.play-preview-nav').getBoundingClientRect().top+8),health=$('playPreviewHealth').getBoundingClientRect();dialog.style.setProperty('--trial-dock-space',dockSpace+'px');dialog.style.setProperty('--trial-figure-bottom',Math.max(dockSpace,health.height?Math.ceil(frame.bottom-health.top+8):dockSpace)+'px');if(!place())return;const viewport=$('playPreviewBoard').parentElement,image=$('playPreviewMapImage'),ratio=!image.hidden&&image.naturalWidth?image.naturalWidth/image.naturalHeight:16/9,width=Math.max(1,Math.min(viewport.clientWidth-2,(viewport.clientHeight-2)*ratio));$('playPreviewBoard').style.width=width+'px';$('playPreviewBoard').style.height=width/ratio+'px'}
  function renderBoard(){board.render(place(),heroTokens().find(token=>token.refId===selectedHero)?.id || null,heroTokens());for(const token of heroTokens()){const node=Array.from($('playPreviewTokens').querySelectorAll('[data-token-id]')).find(node=>node.dataset.tokenId===token.id);if(node)node.dataset.actorId=token.refId}const trial=getState();if((trial.combat?.active||trial.combat?.play)&&!trial.combat.returned&&place())for(const [index,enemy]of trial.combat.enemies.entries()){
    const base=definition().bestiary?.find(item=>item.id===enemy.enemyId),token=button($('playPreviewTokens'),'',()=>setPanel('combat'));token.className='prep-token play-preview-enemy'+(enemy.hp<=0?' play-preview-ko':'');const position=view.positions[view.locationId]?.[enemy.id] || {x:57+(index%4)*11,y:15+Math.floor(index/4)*16};token.style.left=position.x+'%';token.style.top=position.y+'%';wireEnemy(token,enemy.id,position);token.setAttribute('aria-label',enemy.name+' · '+enemy.hp+' PV');token.dataset.enemyId=enemy.id
    const img=document.createElement('img');img.src=base?.appearance?.portrait || base?.portrait || 'images/draft-hero.svg';img.alt='';img.draggable=false;img.addEventListener('error',()=>{img.remove();token.classList.add('no-portrait')});token.append(img);text(token,'span',enemy.name+' · '+enemy.hp+' PV','prep-token-name')
  }renderNpc();fitBoard();turnPresentation.sync()}
  function renderHealth(){const parent=$('playPreviewHealth');parent.replaceChildren();const trial=getState();for(const actor of definition().characters){const health=trial.characters[actor.id];if(!health)continue;const element=button(parent,actor.name+' · '+health.hp+' / '+health.maxHP+' PV',()=>{selectedHero=actor.id;setPanel('heroes');Array.from($('playPreviewDrawerContent').children).find(card=>card.dataset.actorId===actor.id)?.scrollIntoView({block:'nearest'})});element.dataset.actorId=actor.id;if(health.hp===0)element.classList.add('play-preview-ko')}}
  function renderHeroes(parent){const trial=getState();for(const actor of definition().characters){const health=trial.characters[actor.id],card=document.createElement('article');card.className='play-preview-card';card.dataset.actorId=actor.id;if(selectedHero===actor.id)card.classList.add('selected');parent.append(card);text(card,'h4',actor.name)
    const portrait=actor.appearance?.fullBody || actor.appearance?.portrait || actor.portrait;if(portrait){const image=document.createElement('img');image.className='play-preview-portrait';image.src=portrait;image.alt=actor.name;card.append(image)}text(card,'p',[actor.race,actor.class,actor.alignment].filter(Boolean).join(' · '))
    text(card,'p',health.hp+' / '+health.maxHP+' PV');renderDraftRewardProgress(card,health.progress,{inventory:true});text(card,'p',Object.entries(DRAFT_CHARACTER_STATS).filter(([key])=>key!=='hp').map(([key,label])=>label+' : '+(health.stats?.[key] ?? actor.stats?.[key] ?? '—')).join(' · '),'hint');renderDraftActorStatuses(card,health)
    for(const item of actor.customInfo || [])text(card,'p',item.label+' : '+item.value)
    for(const ability of actor.abilities || []){const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=ability.name;details.append(summary);text(details,'p',ability.description || '');text(details,'p','D'+ability.dice+' · puissance '+ability.powerMin+'–'+ability.powerMax,'hint');button(details,'Voir l’animation de '+ability.name,()=>onPreviewAbility(actor.id,ability.id,'character',1,view.locationId));card.append(details)}
  }}
  function relevant(item){return !item.locationIds?.length || item.locationIds.includes(view.locationId)}
  function renderNpcs(parent){text(parent,'p','PNJ associés à cette carte et PNJ sans lieu défini.','hint');const list=(definition().npcs || []).filter(relevant);for(const npc of list){const card=document.createElement('article');card.className='play-preview-card';parent.append(card);text(card,'h4',npc.name);button(card,'Afficher '+npc.name,()=>{if(!place()){status('Ajoutez une carte pour y afficher un PNJ.');return}view.npcs[view.locationId]=npc.id;renderNpc(true);setPanel(null)})}if(!list.length)text(parent,'p','Aucun PNJ préparé pour cette carte.');if(definition().allies?.length){text(parent,'h4','Alliés de la campagne');text(parent,'p','Aperçu de leur apparition : afficher un allié ne déclenche aucun pouvoir.','hint');for(const ally of definition().allies){const card=document.createElement('article');card.className='play-preview-card';parent.append(card);text(card,'h4',ally.name);button(card,'Afficher l’allié '+ally.name,()=>{if(!place()){status('Ajoutez une carte pour y afficher un allié.');return}view.npcs[view.locationId]='ally:'+ally.id;renderNpc(true);setPanel(null)})}}}
  function renderMaps(parent){text(parent,'p','Choisissez une carte pour y déplacer la scène.','hint');const groups=new Map();for(const item of places()){const name=item.legacy?'Cartes du modèle':definition().mapGroups?.find(group=>group.id===item.groupId)?.name || 'À classer';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(item)}for(const [name,locations]of groups){text(parent,'h4',name);for(const location of locations){const control=button(parent,location.name,()=>{changeMap(location.id);setPanel(null)});control.setAttribute('aria-pressed',String(location.id===view.locationId))}}}
  function renderEnemies(parent){const label=document.createElement('label'),select=document.createElement('select');label.textContent='Scène de combat';select.id='playPreviewCombatScene';for(const [id,name]of [['','Décor actuel de la carte'],...(definition().combatScenes || []).map(item=>[item.id,item.name+' · '+CAMPAIGN_COMBAT_SCENE_KINDS[item.kind]])]){const option=document.createElement('option');option.value=id;option.textContent=name;select.append(option)}select.value=view.encounterSceneId || '';select.addEventListener('change',()=>view.encounterSceneId=select.value);label.append(select);parent.append(label);text(parent,'p','Lancez une rencontre d’essai, puis déplacez ses pions sur la carte. Le combat démarre après votre confirmation.','hint');for(const enemy of definition().bestiary || []){const card=document.createElement('article');card.className='play-preview-card';parent.append(card);text(card,'h4',enemy.name);let variant=enemy.variants[0],level=enemy.baseLevel,count=1;const choose=document.createElement('select');choose.setAttribute('aria-label','Catégorie de '+enemy.name);for(const value of enemy.variants){const option=document.createElement('option');option.value=value;option.textContent=DRAFT_ENEMY_VARIANTS[value]?.label || value;choose.append(option)}choose.addEventListener('change',()=>variant=choose.value);card.append(choose);for(const [label,min,max,initial,update]of [['Niveau',enemy.baseLevel,1000,enemy.baseLevel,value=>level=value],['Nombre',1,20,1,value=>count=value]]){const wrap=document.createElement('label'),input=document.createElement('input');wrap.textContent=label;input.type='number';input.min=min;input.max=max;input.value=initial;input.addEventListener('input',()=>update(input.valueAsNumber));wrap.append(input);card.append(wrap)}button(card,'Rencontrer '+enemy.name,()=>playAction(createCampaignGmActions([{id:'event-preview-encounter',name:'Rencontre : '+enemy.name,locationIds:[],steps:[{kind:'combat',advance:'manual',delay:2,...(view.encounterSceneId?{sceneId:view.encounterSceneId}:{}),enemies:[{enemyId:enemy.id,variant,level,count}]}]}],definition())[0],place()))}if(!definition().bestiary?.length)text(parent,'p','Ajoutez des ennemis au bestiaire dans l’éditeur.')}
  function renderActions(parent){text(parent,'p','Vos boutons MJ, rangés par onglet. Les effets de jeu attendent votre confirmation.','hint');const list=(definition().gmActions || []).filter(relevant),groups=[...new Set(list.map(action=>action.group || 'Événements'))];if(!groups.includes(actionGroup))actionGroup=groups[0];const tabs=document.createElement('div');tabs.className='play-action-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Onglets des boutons MJ');parent.append(tabs);for(const group of groups){const control=button(tabs,group,()=>{actionGroup=group;renderPanel()});control.setAttribute('aria-pressed',String(group===actionGroup))}const grid=document.createElement('div');grid.className='play-action-art-grid';parent.append(grid);for(const action of list.filter(action=>(action.group || 'Événements')===actionGroup)){const control=button(grid,(action.emoji?action.emoji+' ':'')+action.name,()=>playAction(action,place()));control.classList.add('play-action-trigger');decorateDraftGmButton(control,{label:action.name,emoji:action.emoji || '',image:action.emoji?'':'elementicon.png'});control.setAttribute('aria-label','Déclencher '+action.name)}if(!list.length)text(parent,'p','Aucun bouton préparé pour cette carte.')}
  function renderCombat(parent){const chosen=scene();if(chosen)button(parent,'Revoir l’introduction',()=>scenePresentation.open(chosen,{place:mapPlace(),restoreOnClose:false}));combatPanel.render(parent);if(getState().combat?.active)button(parent,'Terminer le combat',()=>{combatPanel.cancel();$('gmActionTrialEnd').click()});button(parent,'Réinitialiser cet essai',()=>{combatPanel.cancel();$('gmActionTrialReset').click()})}
  function renderPanel(){turnPresentation.sync();dialog.classList.toggle('trial-combat-visible',panel==='combat');combatHistory.render(panel==='combat');$('playPreviewDrawer').dataset.combat=String(panel==='combat');$('playPreviewDrawer').dataset.side=campaignTrialCurrent(definition(),getState())?.side || 'heroes';if(!panel)return;const parent=$('playPreviewDrawerContent');parent.replaceChildren();$('playPreviewDrawerTitle').textContent={maps:'Cartes de la campagne',enemies:'Mobs et rencontres',heroes:'Héros de la campagne',npcs:'Personnages de la scène',actions:'Actions MJ',combat:'Combat'}[panel];({maps:renderMaps,enemies:renderEnemies,heroes:renderHeroes,npcs:renderNpcs,actions:renderActions,combat:renderCombat}[panel])(parent)}
  function setPanel(key){if(key&&key!=='maps')mapTransition.finish();if(key!==panel)combatHelp.close();combatHelpRoot.hidden=!['enemies','combat'].includes(key);panel=key;$('playPreviewDrawer').hidden=!key;for(const button of document.querySelectorAll('[data-play-panel]'))button.setAttribute('aria-expanded',String(button.dataset.playPanel===key));renderPanel();requestAnimationFrame(fitBoard)}
  function renderLive(){if(!dialog.open||getDraftId()!==activeDraft)return;renderBoard();renderHealth();renderPanel();$('playPreviewEmpty').hidden=!!place();$('playPreviewMapName').textContent=place()?.name || 'Votre campagne prend forme';syncScene()}
  function audioUi(){$('playPreviewSound').textContent=audioLibrary.isEnabled()?'Couper l’ambiance':'Écouter l’ambiance';$('playPreviewSound').setAttribute('aria-pressed',String(audioLibrary.isEnabled()));status($('mapSoundState').textContent)}
  function applyMap(id){combatPanel.cancel();selectedHero=null;view.locationId=id;$('playPreviewMap').value=id;const current=place();$('playPreviewMapName').textContent=current?.name || 'Votre campagne prend forme';$('playPreviewDescription').textContent=current?.description || definition().description || '';$('playPreviewEmpty').hidden=!!current;renderBoard();renderHealth();renderPanel();sceneSoundKey=null;syncScene();audioUi()}
  function changeMap(id,{animate=true}={}){if(!animate){mapTransition.cancel();applyMap(id);return}const target=places().find(item=>item.id===id);if(!target)return;mapTransition.cancel();$('playPreviewMap').value=id;if(id===view.locationId)return;clearNpc();delete view.npcs[id];mapTransition.run({name:target.name,commit:()=>{if(dialog.open&&getDraftId()===activeDraft)applyMap(id)}})}
  function open(){if(dialog.open||!getDraftId())return;activeDraft=getDraftId();view=views.get(activeDraft) || {locationId:null,positions:{},npcs:{}};views.set(activeDraft,view);if(!places().some(item=>item.id===view.locationId))view.locationId=places().find(item=>item.id===getLocationId())?.id || places()[0]?.id || null
    restorePlace=definition().locations?.find(item=>item.id===getLocationId()) || null;workspaceWasOpen=$('gmWorkspace').open;selectedHero=null;setPanel(null);$('playPreviewTitle').textContent=definition().title;renderMapChoices();underlyingDialogs=new Set(document.querySelectorAll('dialog:modal'));dialog.showModal();$('campaignPlayPreview').querySelector('.play-preview-nav').scrollLeft=0;audioLibrary.setWorkspaceOpen(true);changeMap(view.locationId,{animate:false});resizeObserver=new ResizeObserver(fitBoard);resizeObserver.observe($('playPreviewBoard').parentElement);resizeObserver.observe(dialog.querySelector('.play-preview-nav'));resizeObserver.observe($('playPreviewHealth'));audioObserver=new MutationObserver(audioUi);audioObserver.observe($('mapSoundState'),{childList:true,subtree:true,characterData:true});status('Déplacez vos héros sur la carte. Les commandes sont dans le menu MJ en bas.');$('playPreviewReturn').focus({preventScroll:true})
  }
  $('openCampaignPlay').addEventListener('click',open);$('openCampaignPlayHome').addEventListener('click',open);$('playPreviewReturn').addEventListener('click',()=>dialog.close());$('playPreviewDrawerClose').addEventListener('click',()=>setPanel(null));for(const button of document.querySelectorAll('[data-play-panel]'))button.addEventListener('click',()=>setPanel(panel===button.dataset.playPanel?null:button.dataset.playPanel));$('playPreviewMap').addEventListener('change',()=>changeMap($('playPreviewMap').value));$('playPreviewSound').addEventListener('click',()=>{audioLibrary.toggle();audioUi()});$('playPreviewNpcClose').addEventListener('click',()=>clearNpc())
  $('playPreviewBoard').addEventListener('click',event=>{if(event.target.closest('button')||!selectedHero)return;const token=heroTokens().find(item=>item.refId===selectedHero);if(!token)return;const rect=$('playPreviewBoard').getBoundingClientRect();view.positions[view.locationId] ||= {};view.positions[view.locationId][token.id]={x:Math.max(2,Math.min(98,(event.clientX-rect.left)*100/rect.width)),y:Math.max(2,Math.min(98,(event.clientY-rect.top)*100/rect.height))};renderBoard()})
  $('playPreviewTokens').addEventListener('dblclick',event=>{if(event.target.closest('[data-token-id]'))setPanel('heroes')})
  function wireEnemy(token,id,position){let drag=null,moved=false;token.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();moved=false;drag={x:event.clientX,y:event.clientY};token.setPointerCapture(event.pointerId)});token.addEventListener('pointermove',event=>{if(!drag)return;const rect=$('playPreviewBoard').getBoundingClientRect(),dx=event.clientX-drag.x,dy=event.clientY-drag.y;moved ||= Math.abs(dx)+Math.abs(dy)>3;token.style.left=Math.max(2,Math.min(98,position.x+dx*100/rect.width))+'%';token.style.top=Math.max(2,Math.min(98,position.y+dy*100/rect.height))+'%'});token.addEventListener('pointerup',()=>{if(!drag)return;drag=null;if(moved){view.positions[view.locationId] ||= {};view.positions[view.locationId][id]={x:parseFloat(token.style.left),y:parseFloat(token.style.top)}}});token.addEventListener('pointercancel',()=>{drag=null;token.style.left=position.x+'%';token.style.top=position.y+'%'});token.addEventListener('click',event=>{if(moved){event.stopImmediatePropagation();setPanel(null)}} ,true);token.addEventListener('keydown',event=>{const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!delta)return;event.preventDefault();view.positions[view.locationId] ||= {};view.positions[view.locationId][id]={x:Math.max(2,Math.min(98,parseFloat(token.style.left)+delta[0])),y:Math.max(2,Math.min(98,parseFloat(token.style.top)+delta[1]))};renderBoard();Array.from($('playPreviewTokens').querySelectorAll('[data-enemy-id]')).find(node=>node.dataset.enemyId===id)?.focus({preventScroll:true})})}
  $('playPreviewMapImage').addEventListener('load',fitBoard)
  $('playPreviewMapImage').addEventListener('error',()=>{if(dialog.open)status('Le fond de cette carte ne peut pas être affiché. Les pions restent disponibles.',true)})
  dialog.addEventListener('cancel',event=>{if(event.target!==dialog||event.defaultPrevented)return;if(panel){event.preventDefault();setPanel(null)}else if(view?.npcs[view.locationId]){event.preventDefault();clearNpc()}})
  // Handle one local layer per key, including after several skipped transitions.
  document.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented||!dialog.open||[...document.querySelectorAll('dialog:modal')].some(other=>other!==dialog&&!underlyingDialogs.has(other)))return;event.preventDefault();event.stopPropagation();const cancel=new Event('cancel',{cancelable:true});dialog.dispatchEvent(cancel);if(!cancel.defaultPrevented)dialog.close()},true)
  dialog.addEventListener('close',()=>{npcAppearance.clear();if(view)view.npcs={};battlePresentation.close();scenePresentation.close();sceneSoundKey=null;combatPanel.cancel();audioObserver?.disconnect();audioObserver=null;resizeObserver?.disconnect();resizeObserver=null;setPanel(null);board.render(null,null,[]);$('playPreviewMapImage').removeAttribute('src');$('playPreviewNpcImage').removeAttribute('src');$('playPreviewTokens').replaceChildren();$('playPreviewDrawerContent').replaceChildren();$('playPreviewHealth').replaceChildren();audioLibrary.mapChanged(restorePlace);if(!workspaceWasOpen)audioLibrary.setWorkspaceOpen(false)})
  subscribe(renderLive)
  for(const id of ['gmActionPreview','abilityPreview'])$(id).addEventListener('close',renderLive)
  for(const id of ['playBattlePresentation','combatScenePreview'])$(id).addEventListener('close',()=>turnPresentation.sync())
  return {open}
}
// Reuses the historical combat's sounds, pulse, gold burst and red defeat treatment.
// Owns its media and timers; never calls the historical session or outcome handlers.
const DRAFT_BATTLE_TITLES={start:'⚔ PRÉPAREZ-VOUS À COMBATTRE ⚔',victory:'VICTOIRE !',defeat:'DÉFAITE'}
function createDraftBattlePresentation({getDefinition,audioLibrary}){
  const dialog=document.createElement('dialog');dialog.id='playBattlePresentation';dialog.className='draft-battle-presentation';dialog.setAttribute('aria-labelledby','playBattlePresentationTitle');dialog.innerHTML='<div class="draft-battle-burst" aria-hidden="true"></div><div id="playBattleParticles" aria-hidden="true"></div><h2 id="playBattlePresentationTitle"></h2><p id="playBattlePresentationMessage"></p><p id="playBattlePresentationError" role="status"></p><button type="button" id="playBattlePresentationClose">Continuer · Échap</button>';document.body.append(dialog)
  const $=id=>document.getElementById(id),audio=new Audio(),store=createDraftAudioStore();let url=null,generation=0,done=null
  function stop(){generation++;audio.pause();audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);url=null}
  function cleanup(){stop();$('playBattleParticles').replaceChildren();audioLibrary.holdForAction(false)}
  audio.addEventListener('error',()=>{if(dialog.open&&audio.getAttribute('src'))$('playBattlePresentationError').textContent='Ce son ne peut pas être lu. Vous pouvez continuer.'})
  async function sound(value,kind){const token=generation;if(value==='none')return;try{let src;if(!value||value==='original')src={start:'audio/combat.mp3',victory:'audio/victoire.mp3',defeat:'audio/defaite.mp3'}[kind];else{const track=getDefinition()?.audioTracks?.find(item=>item.id===value);if(!track)throw Error('Son à réassocier dans la bibliothèque.');if(track.source==='builtin')src=track.path;else{const blob=await store.get(track.sha256);if(token!==generation)return;if(!blob)throw Error('Réassociez le fichier original de ce son dans Mes sons.');src=url=URL.createObjectURL(blob)}}if(token!==generation||!dialog.open)return;audio.src=src;audio.volume=kind==='start'?.4:.45;await audio.play()}catch(error){if(token===generation&&dialog.open)$('playBattlePresentationError').textContent=error.name==='NotAllowedError'?'Le navigateur n’a pas autorisé le son. Vous pouvez continuer.':error.message}}
  $('playBattlePresentationClose').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{const callback=done;done=null;cleanup();callback?.()})
  return {open(kind,scene,onClose=()=>{}){if(dialog.open)return false;stop();done=onClose;const settings=scene?.ceremonies?.[kind];dialog.dataset.kind=kind;$('playBattlePresentationTitle').textContent=settings?.text || DRAFT_BATTLE_TITLES[kind];$('playBattlePresentationMessage').textContent=kind==='defeat'?'Vos héros tombent dans l’obscurité…':kind==='victory'?'Le combat est remporté.':'';$('playBattlePresentationError').textContent='';$('playBattlePresentationClose').textContent=kind==='start'?'Continuer · Échap':'Retour à la carte · Échap';if(kind==='victory')for(let i=0;i<25;i++){const particle=document.createElement('span');particle.style.setProperty('--i',i);$('playBattleParticles').append(particle)}dialog.showModal();audioLibrary.holdForAction(true);sound(settings?.sound || 'original',kind);$('playBattlePresentationClose').focus({preventScroll:true});return true},close(){done=null;if(dialog.open)dialog.close();else cleanup()},isOpen:()=>dialog.open}
}
function createDraftCombatScenePresentation({audioLibrary}){
  const dialog=document.createElement('dialog');dialog.id='combatScenePreview';dialog.className='combat-scene-preview';dialog.setAttribute('aria-labelledby','combatScenePreviewName');dialog.innerHTML='<img id="combatScenePreviewBackground" class="combat-scene-background" alt="" hidden><div class="combat-scene-intro"><p id="combatScenePreviewKind" class="eyebrow"></p><h2 id="combatScenePreviewName"></h2><img id="combatScenePreviewPortrait" alt="" hidden><p id="combatScenePreviewText"></p></div><footer><p id="combatScenePreviewSound" role="status"></p><button type="button" id="combatScenePreviewListen">Écouter / couper la musique</button><button type="button" id="combatScenePreviewClose">Continuer · Échap</button></footer>';document.body.append(dialog)
  const $=id=>document.getElementById(id);let restore=null,restoreAudio=true,observer=null
  const sound=()=>{$('combatScenePreviewSound').textContent=$('mapSoundState').textContent}
  $('combatScenePreviewListen').addEventListener('click',()=>{audioLibrary.toggle();sound()});$('combatScenePreviewClose').addEventListener('click',()=>dialog.close())
  dialog.addEventListener('close',()=>{observer?.disconnect();observer=null;for(const key of ['Background','Portrait'])$('combatScenePreview'+key).removeAttribute('src');$('combatScenePreviewText').textContent='';if(restoreAudio)audioLibrary.viewPlace(restore);restore=null})
  return {open(scene,{place=null,restoreOnClose=true}={}){if(dialog.open)return;restore=place;restoreAudio=restoreOnClose;$('combatScenePreviewName').textContent=scene.name;$('combatScenePreviewKind').textContent=CAMPAIGN_COMBAT_SCENE_KINDS[scene.kind];$('combatScenePreviewText').textContent=scene.introduction;for(const [key,field]of [['Background','background'],['Portrait','portrait']]){const image=$('combatScenePreview'+key);image.hidden=!scene[field];if(scene[field]||(field==='background'&&place?.background)){image.hidden=false;image.src=scene[field] || place.background;}else image.removeAttribute('src')}dialog.showModal();audioLibrary.viewPlace({id:'combat-scene-'+scene.id,name:scene.name,audioId:scene.audioId});sound();observer=new MutationObserver(sound);observer.observe($('mapSoundState'),{childList:true,subtree:true,characterData:true});$('combatScenePreviewClose').focus({preventScroll:true})},close(){if(dialog.open)dialog.close()}}
}
function createDraftCombatScenePanel({getDefinition,commit,status,audioLibrary,getPlace,presentation,battlePresentation}){
  const root=document.createElement('details');root.id='combatSceneLibrary';root.open=true;root.innerHTML='<summary>Scènes de combat : décor, musique et introduction</summary><p class="hint">Préparez un habillage réutilisable pour les combats classiques, boss ou world boss. La catégorie ne change pas leur difficulté. Choisissez ensuite la scène dans une rencontre ou un bouton MJ.</p><button type="button" id="combatSceneNew">Créer une scène de combat</button><div id="combatSceneList"></div>';document.getElementById('workspace-enemies').prepend(root)
  const dialog=document.createElement('dialog');dialog.id='combatSceneEditor';dialog.setAttribute('aria-labelledby','combatSceneEditorTitle');dialog.innerHTML='<h2 id="combatSceneEditorTitle">Scène de combat</h2><label>Nom de la scène<input id="combatSceneName" maxlength="120" placeholder="Ex. : Le trône englouti"></label><label>Base de scène<select id="combatSceneKind"><option value="normal">Combat classique</option><option value="boss">Boss</option><option value="worldBoss">World boss</option></select></label><label>Décor de combat<input id="combatSceneBackgroundFile" type="file" accept="image/png,image/jpeg,image/webp"></label><img id="combatSceneBackgroundImage" class="profile-preview" alt="Décor en préparation" hidden><button type="button" id="combatSceneBackgroundRemove">Utiliser le décor de la carte</button><label>Musique du combat<select id="combatSceneAudio"></select></label><button type="button" id="combatSceneAudioImport">Mes sons / importer une musique</button><label>Texte d’introduction (facultatif)<textarea id="combatSceneIntroduction" rows="5" maxlength="5000" placeholder="L’entrée en scène du combat…"></textarea></label><label>Personnage ou illustration de l’introduction (facultatif)<input id="combatScenePortraitFile" type="file" accept="image/png,image/jpeg,image/webp"></label><img id="combatScenePortraitImage" class="profile-preview" alt="Illustration en préparation" hidden><button type="button" id="combatScenePortraitRemove">Retirer l’illustration</button><p class="hint">Images locales de 10 Mo maximum, réduites et incluses dans le brouillon. Le texte reste affiché jusqu’à votre clic ou Échap. Les fichiers musicaux personnels restent à conserver et réassocier sur un autre navigateur.</p><p id="combatSceneError" role="alert"></p><div class="actions"><button type="button" id="combatSceneTest">Tester la scène</button><button type="button" id="combatSceneApply">Appliquer la scène</button><button type="button" id="combatSceneCancel">Annuler</button></div>';document.body.append(dialog)
  const ceremonies=document.createElement('details');ceremonies.innerHTML='<summary>Lancement, victoire et défaite · personnaliser</summary>';dialog.insertBefore(ceremonies,document.getElementById('combatSceneError'))
  for(const [key,title]of Object.entries({start:'Lancement',victory:'Victoire',defeat:'Défaite'})){const box=document.createElement('fieldset');box.innerHTML='<legend>'+title+'</legend><label>Texte<input id="sceneCeremonyText-'+key+'" maxlength="500"></label><label>Son<select id="sceneCeremonySound-'+key+'"></select></label>';const test=document.createElement('button');test.type='button';test.textContent='Tester '+title.toLowerCase();test.addEventListener('click',()=>{try{battlePresentation.open(key,read())}catch(error){document.getElementById('combatSceneError').textContent=error.message}});const add=document.createElement('button');add.type='button';add.textContent='Importer un son pour '+title.toLowerCase();add.addEventListener('click',()=>{const token=generation;audioLibrary.openForAction(id=>{if(dialog.open&&token===generation)fillSound(document.getElementById('sceneCeremonySound-'+key),id)})});box.append(test,add);ceremonies.append(box)}
  const rules=document.createElement('details');rules.innerHTML='<summary>Fonctionnement du combat</summary><label>Initiative<select id="sceneRuleInitiative"><option value="dice">D12 + perspicacité et chance</option><option value="stats">Ordre par perspicacité</option></select></label><label>Multiplicateur des critiques<input id="sceneRuleCritical" type="number" min="1" max="3" step="0.1" value="2"></label><label><input id="sceneRuleSpecial" type="checkbox" checked> Spéciales : une utilisation par combat (en plus des limites de la capacité)</label>';dialog.insertBefore(rules,document.getElementById('combatSceneError'))
  const sceneHelp=createDraftContextHelp(dialog,{id:'combatSceneContextHelp',title:'Les scènes de combat',steps:[
    {title:'Choisissez l’ambiance du combat',text:'Nommez la scène et choisissez classique, boss ou world boss pour son habillage. Cette catégorie ne change pas la puissance des ennemis : leur catégorie, niveau et nombre se choisissent au lancement de la rencontre.',target:'#combatSceneKind'},
    {title:'Ajoutez un décor et une musique',text:'Importez une image ou gardez le décor de la carte. Choisissez une musique, ou importez votre son personnel. Conservez vos fichiers musicaux : ils devront être réassociés sur un autre navigateur.',target:'#combatSceneAudio'},
    {title:'Préparez l’entrée et les résultats',text:'Le texte et l’illustration d’introduction sont facultatifs. Lancement, victoire et défaite permet de personnaliser leurs textes et leurs sons. Chaque écran attend votre clic ou Échap. Les boutons Tester montrent leur rendu sans lancer de combat.',target:'#sceneCeremonyText-start'},
    {title:'Testez puis appliquez la scène',text:'Tester la scène montre son introduction. Appliquer l’ajoute au brouillon ; enregistrez ensuite la campagne. Pour l’utiliser : Voir la partie → Mobs → Scène de combat, puis choisissez une rencontre. Fonctionnement du combat permet aussi de régler initiatives, critiques et spéciales.',target:'#combatSceneTest'}
  ]})
  function fillSound(select,value){select.replaceChildren();for(const [id,name]of [['original','Son de la Prophétie des Mouches'],['none','Sans son'],...(getDefinition().audioTracks || []).map(track=>[track.id,track.name])]){const option=document.createElement('option');option.value=id;option.textContent=name;select.append(option)}select.value=[...select.options].some(option=>option.value===value)?value:'original'}
  const $=id=>document.getElementById(id);let selected=null,data={},generation=0,pending=0,requests={}
  const guard=fn=>()=>{try{fn()}catch(error){$('combatSceneError').textContent=error.message}}
  function images(){for(const key of ['Background','Portrait']){const image=$('combatScene'+key+'Image'),value=data[key.toLowerCase()];image.hidden=!value;if(value)image.src=value;else image.removeAttribute('src')}}
  function read(){if(pending)throw Error('Attendez la préparation des images.');return createCampaignCombatScenes([{id:selected || 'scene-'+crypto.randomUUID(),name:$('combatSceneName').value.trim(),kind:$('combatSceneKind').value,audioId:$('combatSceneAudio').value,introduction:$('combatSceneIntroduction').value,ceremonies:Object.fromEntries(['start','victory','defeat'].map(key=>[key,{text:$('sceneCeremonyText-'+key).value,sound:$('sceneCeremonySound-'+key).value}])),rules:{initiative:$('sceneRuleInitiative').value,criticalMultiplier:$('sceneRuleCritical').valueAsNumber,specialOnce:$('sceneRuleSpecial').checked},...data}],getDefinition())[0]}
  function edit(scene){sceneHelp.close();generation++;pending=0;requests={};for(const key of ['start','victory','defeat']){$('sceneCeremonyText-'+key).value=scene?.ceremonies?.[key]?.text || DRAFT_BATTLE_TITLES[key];fillSound($('sceneCeremonySound-'+key),scene?.ceremonies?.[key]?.sound || 'original')}$('sceneRuleInitiative').value=scene?.rules?.initiative || 'dice';$('sceneRuleCritical').value=scene?.rules?.criticalMultiplier ?? 2;$('sceneRuleSpecial').checked=scene?.rules?.specialOnce ?? true;selected=scene?.id || null;data={...(scene?.background?{background:scene.background}:{}),...(scene?.portrait?{portrait:scene.portrait}:{})};$('combatSceneName').value=scene?.name || '';$('combatSceneKind').value=scene?.kind || 'normal';$('combatSceneIntroduction').value=scene?.introduction || '';audioLibrary.fillSelect($('combatSceneAudio'),scene?.audioId || '');$('combatSceneError').textContent='';images();dialog.showModal();$('combatSceneName').focus()}
  for(const key of ['Background','Portrait']){
    const field=key.toLowerCase();$('combatScene'+key+'File').addEventListener('change',async()=>{const file=$('combatScene'+key+'File').files[0];$('combatScene'+key+'File').value='';if(!file)return;const token=generation,request=(requests[field] || 0)+1;requests[field]=request;pending++;$('combatSceneError').textContent='Préparation de l’image…';try{const image=await readDraftImage(file,{maxSide:1200,maxLength:600000,preserveTransparency:key==='Portrait'});if(token===generation&&requests[field]===request){data[field]=image;images();$('combatSceneError').textContent=''}}catch(error){if(token===generation)$('combatSceneError').textContent=error.message}finally{if(token===generation)pending--}})
    $('combatScene'+key+'Remove').addEventListener('click',()=>{requests[field]=(requests[field] || 0)+1;delete data[field];images()})
  }
  $('combatSceneNew').addEventListener('click',()=>edit());$('combatSceneCancel').addEventListener('click',()=>dialog.close());$('combatSceneTest').addEventListener('click',guard(()=>presentation.open(read(),{place:getPlace()})))
  $('combatSceneAudioImport').addEventListener('click',()=>{const token=generation;audioLibrary.openForAction(id=>{if(dialog.open&&token===generation)audioLibrary.fillSelect($('combatSceneAudio'),id)})})
  $('combatSceneApply').addEventListener('click',guard(()=>{const scene=read(),list=getDefinition().combatScenes || [];commit(createCampaignDefinition({...getDefinition(),combatScenes:selected?list.map(item=>item.id===selected?scene:item):[...list,scene]}));dialog.close();render();status('Scène enregistrée dans le brouillon en préparation. Choisissez-la au lancement d’une rencontre, puis enregistrez le brouillon.')}))
  dialog.addEventListener('close',()=>{generation++;pending=0;data={};images()})
  function button(parent,label,run){const control=document.createElement('button');control.type='button';control.textContent=label;control.addEventListener('click',()=>{try{run()}catch(error){status(error.message,true)}});parent.append(control)}
  function render(){const list=$('combatSceneList');list.replaceChildren();for(const scene of getDefinition().combatScenes || []){const card=document.createElement('article');card.className='workspace-card';const heading=document.createElement('h3');heading.textContent=scene.name;const info=document.createElement('p');info.textContent=CAMPAIGN_COMBAT_SCENE_KINDS[scene.kind]+' · '+(scene.background?'Décor personnalisé':'Décor de la carte')+' · '+(getDefinition().audioTracks?.find(track=>track.id===scene.audioId)?.name || 'Sans musique');card.append(heading,info);button(card,'Tester '+scene.name,()=>presentation.open(scene,{place:getPlace()}));button(card,'Modifier '+scene.name,()=>edit(scene));button(card,'Dupliquer '+scene.name,()=>{commit(createCampaignDefinition({...getDefinition(),combatScenes:[...getDefinition().combatScenes,{...scene,id:'scene-'+crypto.randomUUID(),name:(scene.name+' — copie').slice(0,120)}]}));render()});button(card,'Retirer '+scene.name,()=>{if(!window.confirm('Retirer cette scène de combat ?'))return;commit(createCampaignDefinition({...getDefinition(),combatScenes:getDefinition().combatScenes.filter(item=>item.id!==scene.id)}));render()});list.append(card)}if(!list.children.length)list.textContent='Aucune scène préparée : les combats utilisent le décor de la carte.'}
  return {render}
}
function createDraftGmWorkspace({animationWorkshop,getDraftId,getDefinition,replaceDefinition,changed,onSave,message,onCreateMap,onEditMap,audioLibrary,onPreviewAbility}) {
  const $=id=>document.getElementById(id),dialog=$('gmWorkspace');let locationId=null,selectedId=null
  const tokens=()=>locationId?draftMapHeroTokens(getDefinition(),locationId):[]
  function status(text,error=false){ $('workspaceStatus').textContent=text; $('workspaceStatus').classList.toggle('workspace-error',error) }
  function guard(fn){return (...args)=>{try{fn(...args)}catch(e){status(e.message,true)}}}
  function commit(value){replaceDefinition(value);changed();status('Campagne modifiée. Enregistrez le brouillon pour la conserver.')}
  const board=createDraftStagingBoard({getDefinition,onSelect:id=>{selectedId=id;board.select(id)},onMove:(id,patch)=>{try{const token=tokens().find(token=>token.id===id);if(!token)return;const saved=getDefinition().staging?.find(item=>item.locationId===locationId)?.tokens || [];const updated={...token,...patch};commit(setDraftBoard(getDefinition(),locationId,saved.some(item=>item.id===id)?saved.map(item=>item.id===id?updated:item):[...saved,updated]));renderMap()}catch(e){status(e.message,true)}}})
  const navigator=createDraftMapNavigator({getDefinition,commit,onSelect:place=>{locationId=place?.id || null;selectedId=null;renderMap()},onCreateMap,onEditMap})
  function renderMap(){const place=navigator.render(locationId);if(locationId!==place?.id)selectedId=null;locationId=place?.id || null;$('prepMapEmpty').hidden=!!place;$('prepMapName').textContent=place?.name || 'Choisissez une carte';board.render(place,selectedId,tokens());audioLibrary.mapChanged(place)}
  $('prepZoom').addEventListener('input',()=>{$('prepBoard').style.width=$('prepZoom').value+'%';$('prepZoomValue').textContent=$('prepZoom').value+' %'})
  $('locationDialog').addEventListener('close',()=>{if(dialog.open){navigator.reveal(locationId);renderMap()}})
  function goTab(key){$('workspaceFiles').open=false;for(const button of $('workspaceTabs').querySelectorAll('[role=tab]')){const active=button.dataset.workspaceTab===key;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1}for(const panel of $('workspaceBody').children)panel.hidden=panel.id!=='workspace-'+key;$('workspaceBody').scrollTop=0}
  const tabButtons=[...$('workspaceTabs').querySelectorAll('[role=tab]')];for(const [index,button]of tabButtons.entries()){button.addEventListener('click',()=>{render();goTab(button.dataset.workspaceTab)});button.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%tabButtons.length;if(event.key==='ArrowLeft')next=(index+tabButtons.length-1)%tabButtons.length;if(event.key==='Home')next=0;if(event.key==='End')next=tabButtons.length-1;if(next!==undefined){event.preventDefault();render();goTab(tabButtons[next].dataset.workspaceTab);tabButtons[next].focus()}})}
  $('workspaceEditPlaces').addEventListener('click',()=>{const panel=$('locationPanel');panel.open=true;panel.scrollIntoView({block:'start'});panel.querySelector('summary').focus()})
  $('workspaceClose').addEventListener('click',()=>dialog.close());$('workspaceSave').addEventListener('click',guard(()=>{onSave();status($('error').textContent || $('status').textContent,!!$('error').textContent)}))
  dialog.addEventListener('cancel',event=>{if(event.target===dialog&&$('workspaceFiles').open){event.preventDefault();$('workspaceFiles').open=false}})
  dialog.addEventListener('close',()=>{$('workspaceFiles').open=false;audioLibrary.setWorkspaceOpen(false);npcPanel.close();actionPanel.close();if(getDefinition())board.render(getDefinition().locations?.find(place=>place.id===locationId),selectedId,tokens())})
  $('workspaceNotes').addEventListener('input',()=>{replaceDefinition({...getDefinition(),preparationNotes:$('workspaceNotes').value});changed();status('Notes modifiées. Enregistrez le brouillon pour les conserver.')})
  setupDraftMapOverviewHelp(dialog)
  const npcPanel=createDraftNpcPanel({getDefinition,commit,status,getLocationId:()=>locationId})
  const actionPanel=createDraftGmActionPanel({animationWorkshop,getDefinition,getDraftId,commit,status,getLocationId:()=>locationId,audioLibrary})
  const battlePresentation=createDraftBattlePresentation({getDefinition,audioLibrary})
  const scenePresentation=createDraftCombatScenePresentation({audioLibrary})
  const scenePanel=createDraftCombatScenePanel({getDefinition,commit,status,audioLibrary,battlePresentation,getPlace:()=>getDefinition().locations?.find(place=>place.id===locationId),presentation:scenePresentation})
  const playView=createDraftCampaignPlayView({getDefinition:()=>({...getDefinition(),title:$('title').value.trim() || getDefinition().title,description:$('description').value}),getDraftId,getLocationId:()=>locationId,audioLibrary,scenePresentation,battlePresentation,getState:()=>actionPanel.getState(),setState:value=>actionPanel.setState(value),subscribe:listener=>actionPanel.subscribe(listener),playAction:(action,place)=>actionPanel.play(action,place),onPreviewAbility})
  const renderNpcs=()=>npcPanel.render()
  function render(){if(!getDefinition())return;renderMap();renderNpcs();actionPanel.render();scenePanel.render();$('workspaceNotes').value=getDefinition().preparationNotes || '';}
  function open(key='campaign'){if(!getDefinition())return;render();goTab(key);status('Mode préparation locale. Aucun joueur connecté à cette carte.');if(!dialog.open)dialog.showModal();audioLibrary.setWorkspaceOpen(true);$('workspace-tab-'+key).focus({preventScroll:true})}
  $('openGmWorkspace').addEventListener('click',()=>open())
  return {render,open,showTab:goTab,preview:()=>playView.open()}
}
function createDraftAudioLibrary({getDefinition,replaceDefinition,changed}){
  const $=id=>document.getElementById(id),dialog=$('audioLibraryDialog'),store=createDraftAudioStore();let currentMapId=null,enabled=false,workspaceOpen=false,context='location',importGeneration=0,syncGeneration=0,previewHeld=false,actionSelect=null,viewTrack=null
  const player=createDraftMapAudioPlayer({resolveSource:async track=>{if(track.source==='builtin')return {url:track.path,disposable:false};const blob=await store.get(track.sha256);if(!blob)throw Error('Fichier audio absent de ce navigateur : réassociez « '+track.fileName+' » dans la bibliothèque.');return {url:URL.createObjectURL(blob),disposable:true}}})
  const tracks=()=>getDefinition()?.audioTracks || [],mapPlace=()=>getDefinition()?.locations?.find(place=>place.id===currentMapId),currentTrack=()=>viewTrack?(viewTrack.id==='sound-view-legacy'?viewTrack:tracks().find(track=>track.id===viewTrack.id)):tracks().find(track=>track.id===mapPlace()?.audioId)
  function status(text,error=false){$('audioLibraryStatus').textContent=text;$('audioLibraryStatus').classList.toggle('workspace-error',error)}
  function fillSelect(select,value=select.value){select.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='Sans son';select.append(empty);for(const track of tracks()){const option=document.createElement('option');option.value=track.id;option.textContent=track.name;select.append(option)}select.value=tracks().some(track=>track.id===value)?value:''}
  function mapUi(){fillSelect($('mapSoundSelect'),mapPlace()?.audioId || '');$('mapSoundToggle').textContent=enabled?'Couper les ambiances':'Écouter les ambiances';$('mapSoundToggle').setAttribute('aria-pressed',String(enabled));$('mapSoundState').textContent=currentTrack()?(enabled?'Ambiance active : ':'Ambiance prête : ')+currentTrack().name:'Carte sans ambiance sonore.'}
  async function sync(){const token=++syncGeneration;mapUi();if(!workspaceOpen||dialog.open||previewHeld)return;if(!enabled){player.stop();return}try{await player.play(currentTrack());if(token===syncGeneration)mapUi()}catch(error){if(token!==syncGeneration)return;enabled=false;mapUi();$('mapSoundState').textContent=error.name==='NotAllowedError'?'Cliquez sur « Écouter les ambiances » pour autoriser le son.':error.message}}
  function commit(value){replaceDefinition(value);changed()}
  function assignMap(id){const place=mapPlace();if(!place)return;const {audioId,...rest}=place;commit(setDraftLocation(getDefinition(),{...rest,...(id?{audioId:id}:{})}));sync()}
  function refresh(){fillSelect($('locationAudioSelect'));mapUi();if(dialog.open)render()}
  function selectImported(id){refresh();if(context==='action'){actionSelect?.(id);return;}if(context==='location'&&$('locationDialog').open)$('locationAudioSelect').value=id;else if(context==='map'&&mapPlace())assignMap(id)}
  async function importFile(file,expected){const token=++importGeneration;status('Préparation du son personnalisé…');try{const result=await readDraftAudioFile(file);if(token!==importGeneration)return;if(expected&&result.sha256!==expected.sha256)throw Error('Ce fichier ne correspond pas au son attendu. Choisissez le fichier original : '+expected.fileName);await store.put(result.sha256,result.blob);if(token!==importGeneration)return;const existing=tracks().find(track=>track.source==='custom'&&track.sha256===result.sha256);let id=existing?.id;if(!id){const track={id:'sound-'+crypto.randomUUID(),name:($('audioImportName').value.trim() || file.name.replace(/\.[^.]+$/,'') || 'Son personnalisé').slice(0,120),source:'custom',sha256:result.sha256,fileName:result.fileName,mime:result.mime,bytes:result.bytes};commit(createCampaignDefinition({...getDefinition(),audioTracks:[...tracks(),track]}));id=track.id}if(expected){refresh();sync()}else selectImported(id);status(existing?'Fichier réassocié au son existant. Vous pouvez le réutiliser sur vos cartes.':context==='action'?'Son personnalisé ajouté au bouton en préparation.':context==='map'?'Son personnalisé ajouté à la carte affichée. Enregistrez le brouillon.':'Son personnalisé ajouté et sélectionné. Appliquez la fiche de la carte, puis enregistrez le brouillon.')}catch(error){if(token===importGeneration)status(error.message,true)}}
  $('audioImportFile').addEventListener('change',()=>{const file=$('audioImportFile').files[0];$('audioImportFile').value='';if(file)importFile(file)})
  $('audioAddBuiltin').addEventListener('click',()=>{try{const examples={forest:{name:'Forêt',path:'audio/foret.mp3'},tavern:{name:'Taverne',path:'audio/ambiancetaverne.mp3'},market:{name:'Marché',path:'audio/marche.mp3'}},entry=examples[$('audioBuiltinChoice').value],existing=tracks().find(track=>track.source==='builtin'&&track.path===entry.path),id=existing?.id || 'sound-'+crypto.randomUUID();if(!existing)commit(createCampaignDefinition({...getDefinition(),audioTracks:[...tracks(),{id,source:'builtin',...entry}]}));selectImported(id);status('Son de base disponible pour les cartes.')}catch(error){status(error.message,true)}})
  function render(){const list=$('audioLibraryList');list.replaceChildren();for(const track of tracks()){
    const row=document.createElement('div'),label=document.createElement('label'),name=document.createElement('input'),info=document.createElement('p'),availability=document.createElement('p'),rename=document.createElement('button'),test=document.createElement('button'),remove=document.createElement('button');row.className='audio-track-card';row.dataset.audioId=track.id;label.textContent='Nom du son';name.value=track.name;name.maxLength=120;label.append(name);info.className=availability.className='hint';info.textContent=track.source==='custom'?'Fichier personnel : '+track.fileName:'Son de base disponible sur le site';rename.type=test.type=remove.type='button';rename.textContent='Renommer';test.textContent='Écouter';test.setAttribute('aria-label','Écouter '+track.name);remove.textContent='Retirer de la bibliothèque'
    rename.addEventListener('click',()=>{try{commit(createCampaignDefinition({...getDefinition(),audioTracks:tracks().map(item=>item.id===track.id?{...item,name:name.value.trim()}:item)}));refresh();status('Nom modifié. Les cartes gardent le même son.')}catch(error){status(error.message,true)}})
    test.addEventListener('click',async()=>{try{await player.play(track);status('Écoute : '+track.name)}catch(error){status(error.message,true)}})
    remove.addEventListener('click',()=>{try{if(!window.confirm('Retirer ce son ? Les cartes qui l’utilisent passeront en « Sans son ».'))return;commit(removeDraftAudioTrack(getDefinition(),track.id));if(player.currentKey()===draftAudioTrackKey(track))player.stop();refresh();status('Son retiré de cette campagne. Le fichier original reste inchangé.')}catch(error){status(error.message,true)}})
    row.append(label,info,availability,rename,test,remove)
    if(track.source==='custom'){
      availability.textContent='Vérification du fichier local…';store.get(track.sha256).then(blob=>{if(row.isConnected)availability.textContent=blob?'Fichier disponible dans ce navigateur.':'Fichier à réassocier dans ce navigateur.'}).catch(()=>{if(row.isConnected)availability.textContent='Stockage audio indisponible.'})
      const attach=document.createElement('label'),file=document.createElement('input');attach.textContent='Réassocier le fichier original';file.type='file';file.accept='.mp3,.wav,.ogg,.m4a';file.addEventListener('change',()=>{const selected=file.files[0];file.value='';if(selected)importFile(selected,track)});attach.append(file);row.append(attach)
    }
    list.append(row)
  }if(!list.children.length)list.textContent='Aucun son ajouté. Importez vos fichiers personnels ou choisissez un son de base.'}
  function open(value='location'){context=value;status('');render();dialog.showModal()}
  $('locationManageAudio').addEventListener('click',()=>open('location'));$('mapManageAudio').addEventListener('click',()=>open('map'));$('audioLibraryClose').addEventListener('click',()=>dialog.close());$('audioStopTest').addEventListener('click',()=>{player.stop();status('Écoute arrêtée.')})
  dialog.addEventListener('close',()=>{importGeneration++;if(workspaceOpen&&enabled)sync();else player.stop()})
  $('mapSoundSelect').addEventListener('change',()=>{try{assignMap($('mapSoundSelect').value)}catch(error){$('mapSoundState').textContent=error.message}})
  $('mapSoundToggle').addEventListener('click',()=>{enabled=!enabled;sync()});$('mapSoundVolume').addEventListener('input',()=>{player.setVolume(Number($('mapSoundVolume').value)/100);$('mapSoundVolumeValue').textContent=$('mapSoundVolume').value+' %'})
  window.addEventListener('pagehide',()=>{syncGeneration++;player.stop()})
  return {fillSelect,refresh,isEnabled:()=>enabled,toggle(){enabled=!enabled;sync()},viewPlace(place){viewTrack=place?.legacyMusic?{id:'sound-view-legacy',name:place.name,source:'builtin',path:'audio/'+place.legacyMusic}:tracks().find(track=>track.id===place?.audioId) || {id:'sound-view-silent'};currentMapId=place?.id || null;sync()},openForAction(callback){actionSelect=callback;open('action')},holdForAction(value){previewHeld=value;if(value){syncGeneration++;player.pause()}else sync()},mapChanged(place){viewTrack=null;currentMapId=place?.id || null;sync()},setWorkspaceOpen(value){workspaceOpen=value;if(!value){syncGeneration++;enabled=false;player.stop();mapUi()}else sync()}}
}
function createDraftStarterAbility(){return {id:'ability-starter',name:'Coup de base',description:'Une attaque simple pour votre premier combat. Vous pouvez modifier son nom, ses dégâts et son apparence.',kind:'normal',type:'damage',dice:6,stat:'force',target:'enemy',powerMin:4,powerMax:8,cooldown:0,uses:0,effect:{kind:'none',value:0,turns:1},visual:{preset:'slash',color:'#d8b477',intensity:1},growth:{percent:2,every:2,startLevel:1}}}
// Independent starter content. No copy of a campaign or saved play session.
async function createDraftDiscoveryDemo(id){
  async function picture(path,transparent=false){return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>{image.src='';reject(Error('Le décor de démonstration ne se charge pas. Réessayez.'))},10000);image.onload=()=>{clearTimeout(timer);try{const canvas=document.createElement('canvas'),scale=Math.min(1,(transparent?380:900)/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);const value=canvas.toDataURL(transparent?'image/png':'image/jpeg',.78);if(value.length>600000)throw Error('Image de démonstration trop volumineuse.');resolve(value)}catch(error){reject(error)}};image.onerror=()=>{clearTimeout(timer);reject(Error('Image de démonstration indisponible. Réessayez.'))};image.src=path})}
  const [background,portrait]=await Promise.all([picture('images/village1.jpg'),picture('images/tavernier.png',true)])
  const foe=createDraftEnemyTemplate('wolf','enemy-demo-wolf');foe.name='Loup égaré';foe.stats={...foe.stats,hp:24,force:5,defense:2,perspi:2};foe.variants=['medium'];foe.abilities[0]={...foe.abilities[0],powerMin:3,powerMax:5}
  const hero=createDraftHero('hero-demo','Lina');hero.race='Humaine';hero.class='Aventurière';hero.abilities=[{...foe.abilities[0],id:'ability-demo-strike',name:'Coup d’épée',powerMin:8,powerMax:12,description:'Choisissez le loup comme cible pour lui infliger des dégâts.',visual:{preset:'slash',color:'#d8b477',intensity:2}},{...foe.abilities[0],id:'ability-demo-heal',name:'Second souffle',type:'heal',target:'self',powerMin:8,powerMax:12,description:'Récupérez quelques PV. Vous pouvez passer un tour si vous préférez.',visual:{preset:'heal',color:'#6ed99a',intensity:1}}]
  const manual={advance:'manual',delay:2}
  return createCampaignDefinition({schemaVersion:1,id,title:'Démonstration — Le village tranquille',description:'Découvrez les cartes, les personnages et un petit combat. Cette démonstration est une campagne indépendante que vous pouvez modifier.',characters:[hero],locations:[{id:'lieu-demo',name:'Le village',type:'city',description:'Déplacez Lina sur la place. Le menu MJ en bas permet de parler au tavernier et de tester un petit combat.',gmNotes:'',background}],npcs:[{id:'npc-demo',name:'Le tavernier',description:'Un villageois accueillant.',locationIds:['lieu-demo'],image:portrait}],bestiary:[foe],gmActions:[{id:'event-demo-welcome',name:'Bienvenue au village',emoji:'👋',group:'Découverte',locationIds:[],steps:[{kind:'npc',npcId:'npc-demo',...manual,advance:'auto',delay:.5},{kind:'text',text:'Bienvenue ! Vous pouvez déplacer votre héros sur la carte, afficher des personnages et jouer les combats depuis le menu MJ. Les textes attendent toujours votre clic.',...manual}]},{id:'event-demo-battle',name:'Un petit combat',emoji:'⚔️',group:'Découverte',locationIds:[],steps:[{kind:'combat',enemies:[{enemyId:foe.id,variant:'medium',level:1,count:1}],...manual}]}]})
}
function createDraftFirstCampaignGuide({getRecord,isDirty,getGeneration,workspace,onCreate,onDemo,message}){
  const $=id=>document.getElementById(id),memory=new Map();let progress=null,currentId=null,timer=null,highlight=null,exportedCopy=null,lastStep='',lastReady=false
  const welcome=document.createElement('section');welcome.id='discoveryWelcome';welcome.innerHTML='<h2>Votre première campagne, simplement</h2><p>Essayez une petite aventure ou laissez-vous guider pour créer la vôtre.</p><div class="discovery-choices"><button type="button" id="discoveryCreate"><strong>Créer ma première campagne</strong><span>Un guide vous accompagne, une étape à la fois.</span></button><button type="button" id="discoveryDemo"><strong>Essayer une démonstration</strong><span>Une carte, un héros et un petit combat déjà prêts.</span></button><button type="button" id="discoveryOpen"><strong>Ouvrir une campagne</strong><span>Retrouvez vos brouillons ou importez un fichier.</span></button></div>';document.querySelector('main').before(welcome)
  const guide=document.createElement('aside');guide.id='firstCampaignGuide';guide.hidden=true;guide.setAttribute('aria-labelledby','firstGuideTitle');guide.innerHTML='<div class="first-guide-heading"><span id="firstGuideCount"></span><button type="button" id="firstGuidePause">Quitter le guide</button></div><h3 id="firstGuideTitle"></h3><p id="firstGuideText"></p><p id="firstGuideReady" role="status"></p><div class="first-guide-actions"><button type="button" id="firstGuideShow">Me montrer</button><button type="button" id="firstGuideBack">Précédent</button><button type="button" id="firstGuideNext">Étape suivante</button><button type="button" id="firstGuideSkip">Passer cette étape</button><button type="button" id="firstGuideExport" hidden>Exporter une copie</button></div>';document.getElementById('workspaceBody').before(guide)
  const help=document.createElement('button');help.type='button';help.id='resumeFirstGuide';help.textContent='Aide pas à pas';document.querySelector('.workspace-header-actions').append(help)
  const storage=document.createElement('div');storage.id='draftStorageInfo';storage.innerHTML='<p id="draftStorageState" role="status"></p><details><summary>Enregistrer ou exporter : quelle différence ?</summary><p><strong>Enregistrer</strong> garde votre campagne dans ce navigateur, sur cet appareil. Effacer ses données peut supprimer vos brouillons.</p><p><strong>Exporter une copie</strong> télécharge un fichier à conserver ou à transmettre. Vos images sont incluses. Gardez vos fichiers musicaux originaux pour les réassocier sur un autre navigateur.</p></details>';document.querySelector('.workspace-footer').prepend(storage)
  const exportCopy=document.createElement('button');exportCopy.type='button';exportCopy.id='workspaceExportCopy';exportCopy.textContent='Exporter une copie';exportCopy.addEventListener('click',()=>$('export').click());$('workspaceSave').before(exportCopy)
  const demoHelp=document.createElement('details');demoHelp.id='demoPlayHelp';demoHelp.hidden=true;demoHelp.innerHTML='<summary>Votre première partie : 3 gestes</summary><ol><li>Glissez le pion de Lina pour vous déplacer.</li><li>En bas, ouvrez <strong>PNJ</strong> pour afficher le tavernier.</li><li>Ouvrez <strong>Boutons MJ → Découverte → Un petit combat</strong>. Confirmez, fermez les introductions, puis choisissez <strong>Jouer ce combat</strong> dans Combat.</li></ol><p>Vous pilotez les deux camps. La croix en haut à droite revient à l’éditeur.</p>';$('playPreviewWorld').append(demoHelp)
  const steps=[
    {title:'Donnez un nom à votre histoire',text:'Le titre permet de retrouver votre campagne. Vous pourrez le changer plus tard.',tab:'campaign',target:'title',ready:()=>!!$('title').value.trim()},
    {title:'Imaginez votre héros',text:'Vous avez déjà un héros de départ. Modifiez sa fiche ; les statistiques proposées suffisent pour commencer. La création guidée lui donne une attaque simple, modifiable dans Attaques et capacités. Les photos sont facultatives.',tab:'heroes',target:'characters',ready:d=>d.characters.length>0},
    {title:'Ajoutez votre première carte',text:'Créez un lieu et donnez-lui un nom. Vous pouvez importer son décor maintenant ou plus tard. Les héros apparaissent automatiquement sur la carte.',tab:'maps',target:'addLocation',ready:d=>!!d.locations?.length,action:()=>$('addLocation').click()},
    {title:'Rencontrez votre premier personnage',text:'Un PNJ est un personnage joué par le maître du jeu. Nommez-le, choisissez sa carte, puis cliquez sur Créer ce PNJ. Son image est facultative.',tab:'npcs',target:'workspaceNpcName',ready:d=>!!d.npcs?.length},
    {title:'Préparez un premier ennemi',text:'Partez d’un gobelin prêt à modifier. Gardez les valeurs proposées pour un premier essai, puis appliquez sa fiche. Vous pourrez personnaliser ses attaques ensuite.',tab:'enemies',target:'enemyAddTemplate',ready:d=>!!d.bestiary?.length,action:()=>{$('enemyTemplate').value='goblin';$('enemyAddTemplate').click()}},
    {title:'Essayez votre campagne',text:'Voir la partie ouvre la vue de jeu. Déplacez un héros et ouvrez les boutons MJ en bas. Pour un combat : Mobs → Rencontrer, puis Combat → Jouer ce combat. Revenez avec la croix ou Échap.',target:'openCampaignPlay',ready:()=>!!progress.tried,action:()=>workspace.preview()},
    {title:'Gardez votre travail',text:'Enregistrez pour retrouver cette campagne dans ce navigateur. Exportez aussi une copie à conserver dans votre dossier de campagne. Une action pendant l’essai ne modifie pas vos fiches de départ.',target:'workspaceSave',ready:()=>!!getRecord()?.revision&&!isDirty()||exportedCopy?.id===getRecord()?.draftId&&exportedCopy.version===getGeneration(),action:()=>$('workspaceSave').click()}
  ]
  const key=()=> 'rpg-campaign-editor:v1:guide:'+currentId
  function remember(){if(!currentId||!progress)return;memory.set(currentId,{...progress});try{localStorage.setItem(key(),JSON.stringify(progress))}catch{/* A guide never prevents editing or export. */}}
  function clearHighlight(){clearTimeout(timer);highlight?.classList.remove('guide-highlight');highlight=null}
  function show(openAction=false){const step=steps[progress.step];if(step.tab)workspace.showTab(step.tab);if(!openAction){guide.scrollIntoView({block:'start'});return}const target=$(step.target);clearHighlight();if(target){target.scrollIntoView({block:'center'});target.classList.add('guide-highlight');highlight=target;timer=setTimeout(clearHighlight,3500);if(target.matches('input,textarea,button'))target.focus({preventScroll:true})}if(openAction)step.action?.()}
  function refresh(){const record=getRecord();if(!record)return;$('draftStorageState').textContent=isDirty()?'Modifications non enregistrées — cliquez sur Enregistrer.':'Enregistré dans ce navigateur, sur cet appareil.';demoHelp.hidden=progress?.mode!=='demo';if(!progress||guide.hidden)return;const step=steps[progress.step],ready=step.ready(record.definition),stepKey=currentId+':'+progress.step;if(lastStep===stepKey&&ready&&!lastReady)requestAnimationFrame(()=>{if(!guide.hidden)guide.scrollIntoView({block:'start'})});lastStep=stepKey;lastReady=ready;$('firstGuideCount').textContent='Étape '+(progress.step+1)+' / '+steps.length;$('firstGuideTitle').textContent=step.title;$('firstGuideText').textContent=step.text;$('firstGuideReady').textContent=ready?'Cette étape est prête. Vous pouvez continuer.':'Vous pouvez faire cette étape maintenant ou la passer.';$('firstGuideNext').disabled=!ready;$('firstGuideNext').textContent=progress.step===steps.length-1?'Terminer le guide':'Étape suivante';$('firstGuideBack').disabled=progress.step===0;$('firstGuideShow').textContent=progress.step===5?'Voir la partie':progress.step===6?'Enregistrer maintenant':'Me montrer';$('firstGuideSkip').hidden=progress.step===steps.length-1;$('firstGuideExport').hidden=progress.step!==steps.length-1}
  function move(delta){progress.step=Math.max(0,Math.min(steps.length-1,progress.step+delta));remember();refresh();show()}
  function pause(){progress.paused=true;remember();guide.hidden=true;clearHighlight();$('gmWorkspace').scrollTop=0}
  function load(record){clearHighlight();currentId=record.draftId;progress=memory.get(currentId) || null;if(!progress)try{const stored=JSON.parse(localStorage.getItem(key()));if(stored&&Number.isInteger(stored.step)&&stored.step>=0&&stored.step<steps.length)progress={step:stored.step,paused:!!stored.paused,completed:!!stored.completed,tried:!!stored.tried,mode:stored.mode==='demo'?'demo':'create'}}catch{}guide.hidden=!progress||progress.paused;refresh()}
  $('discoveryCreate').addEventListener('click',onCreate);$('discoveryDemo').addEventListener('click',async()=>{const button=$('discoveryDemo');button.disabled=true;try{await onDemo()}catch(error){message(error.message,true)}finally{button.disabled=false}});$('discoveryOpen').addEventListener('click',()=>{document.querySelector('aside[aria-label="Bibliothèque"]').scrollIntoView({block:'start'});$('import').focus()})
  help.addEventListener('click',()=>{if(!getRecord())return;if(!progress||progress.completed)progress={step:0,paused:false,mode:'create'};progress.paused=false;guide.hidden=false;remember();refresh();show()});$('firstGuidePause').addEventListener('click',pause);$('firstGuideExport').addEventListener('click',()=>$('export').click());$('firstGuideShow').addEventListener('click',()=>show(true));$('firstGuideBack').addEventListener('click',()=>move(-1));$('firstGuideSkip').addEventListener('click',()=>move(1));$('firstGuideNext').addEventListener('click',()=>{if(progress.step===steps.length-1){progress.completed=true;pause();message('Votre première campagne est prête à être enrichie. Le guide reste disponible dans Aide pas à pas.')}else move(1)})
  $('campaignPlayPreview').addEventListener('close',()=>{if(progress&&currentId===getRecord()?.draftId){progress.tried=true;remember();refresh()}});$('gmWorkspace').addEventListener('close',clearHighlight)
  return {refresh,load,exported(){exportedCopy={id:getRecord()?.draftId,version:getGeneration()};refresh()},start(record,mode='create'){currentId=record.draftId;progress={step:mode==='demo'?5:0,mode,paused:false,tried:false};guide.hidden=false;demoHelp.open=mode==='demo';remember();refresh();show();if(mode==='demo')workspace.preview()}}
}
(() => {
  const $=id=>document.getElementById(id)
  let current=null, dirty=false, copyMode=false, store, onboarding,guideCreation=false,editGeneration=0
  try { store=createLocalCampaignDraftStore(window.localStorage) } catch { /* Export remains available without storage. */ }
  const message=(text,error=false)=>{ $(error?'error':'status').textContent=text; $(error?'status':'error').textContent='';if($('gmWorkspace').open){$('workspaceStatus').textContent=text;$('workspaceStatus').classList.toggle('workspace-error',error)} }
  const guard=fn=>async(...args)=>{try{await fn(...args)}catch(error){message(error.message || 'Impossible de terminer cette action.',true)}}
  const discard=()=>!dirty || window.confirm('Abandonner les modifications non enregistrées de ce brouillon ?')
  const uuid=()=>crypto.randomUUID()
  const animationWorkshop=createDraftAnimationWorkshop({getDefinition:()=>current?.definition})
  const characterPanel=createDraftCharacterPanel({getDefinition:()=>current.definition,replaceDefinition:value=>{current={...current,definition:value}},changed:()=>{mark(true);summary()},message,guard,onAbilities:id=>abilityPanel.open(id)})
  const abilityPanel=createDraftAbilityPanel({animationWorkshop,getDefinition:()=>current.definition,replaceDefinition:value=>{current={...current,definition:value}},changed:()=>{mark(true);summary()},message})
  const audioLibrary=createDraftAudioLibrary({getDefinition:()=>current?.definition,replaceDefinition:value=>{current={...current,definition:value}},changed:()=>{mark(true);summary()}})
  const locationPanel=createDraftLocationPanel({getDefinition:()=>current.definition,replaceDefinition:value=>{current={...current,definition:value}},changed:()=>{mark(true);summary()},message,audioLibrary})
  const bestiaryPanel=createDraftBestiaryPanel({getDefinition:()=>current.definition,replaceDefinition:value=>{current={...current,definition:value}},changed:()=>{mark(true);summary()},message,onAbilities:id=>abilityPanel.open(id,'enemy')})
  const workspace=createDraftGmWorkspace({animationWorkshop,onPreviewAbility:(...args)=>abilityPanel.previewFor(...args),getDraftId:()=>current?.draftId,getDefinition:()=>current?.definition,replaceDefinition:value=>{current={...current,definition:value}},changed:()=>{mark(true);summary()},onCreateMap:groupId=>locationPanel.create(groupId),onEditMap:place=>locationPanel.edit(place),onSave:()=>{if(!$('title').value.trim()){workspace.showTab('campaign');$('title').focus();throw Error('Donnez un titre à la campagne avant de l’enregistrer.');}$('editor').requestSubmit()},message,audioLibrary})
  function mark(value) { editGeneration++;dirty=value; $('state').textContent=value?'Modifications non enregistrées':'Brouillon enregistré localement — dans ce navigateur'; $('delete').disabled=!current?.revision;$('selectedCampaignState').textContent=$('state').textContent;onboarding?.refresh() }
  function definition() {return createCampaignDefinition({...current.definition,title:$('title').value.trim(),description:$('description').value})}
  function open(record) {
    current=record; $('empty').hidden=true; $('editor').hidden=false;$('selectedCampaign').hidden=false;$('selectedCampaignTitle').textContent=record.definition.title
    $('title').value=record.definition.title; $('description').value=record.definition.description || ''
    summary();characterPanel.render();locationPanel.render();bestiaryPanel.render();workspace.render()
    mark(!record.revision);onboarding?.load(record);if(!$('gmWorkspace').open)workspace.open(); message(record.revision?'Brouillon ouvert.':'Brouillon prêt. Enregistrez-le pour le retrouver.'); refresh()
  }
  function summary() {
    const d=current.definition
    $('summary').textContent=`Contenu : ${d.characters.length} personnage(s), ${d.locations?.length || 0} lieu(x) créé(s), ${d.bestiary?.length || 0} ennemi(s) créé(s), ${Object.keys(d.world?.names || {}).length} carte(s) du modèle, ${Object.keys(d.enemies?.stats || {}).length} ennemi(s) du modèle, ${d.allies?.length || 0} allié(s).`
  }
  function refresh() {
    const library=$('library'); library.replaceChildren()
    if (!store) {message('Le stockage local est indisponible. Vous pouvez créer puis exporter un brouillon.',true);return}
    try {
      const {drafts,issues}=store.list()
      if (!drafts.length) {const p=document.createElement('p');p.textContent='Aucun brouillon enregistré pour le moment.';p.className='hint';library.append(p)}
      for (const draft of drafts) {
        const button=document.createElement('button'), date=document.createElement('small')
        button.type='button';button.textContent=draft.definition.title;button.setAttribute('aria-current',String(current?.draftId===draft.draftId));date.textContent=new Date(draft.updatedAt).toLocaleString('fr-FR');button.append(date)
        button.addEventListener('click',guard(()=>{if(discard())open(store.get(draft.draftId))}));library.append(button)
      }
      if(issues.length)message(`${issues.length} brouillon(s) illisible(s), conservé(s) sans modification.`,true)
    }catch{message('Impossible de lire les brouillons locaux. Vos modifications restent exportables.',true)}
  }
  function create(copy,guided=false) {
    if(!discard())return
    guideCreation=guided;copyMode=copy; $('newTitle').value=copy?'La Prophétie des Mouches — copie':''
    $('createHeading').textContent=copy?'Copier le contenu de la Prophétie':'Une nouvelle campagne'
    $('create').showModal();$('newTitle').focus()
  }
  $('new').addEventListener('click',()=>create(false));$('copy').addEventListener('click',()=>create(true))
  $('cancel').addEventListener('click',()=>$('create').close())
  $('creation').addEventListener('submit',guard(event=>{
    event.preventDefault();const title=$('newTitle').value.trim();if(!title)throw Error('Saisissez un titre.')
    const base=copyMode?importCampaignDraft(exportCampaignDraft(ACTIVE_CAMPAIGN)):{schemaVersion:1,id:'campagne-'+uuid(),characters:[{...createDraftHero('heros','Mon premier héros'),...(guideCreation?{abilities:[createDraftStarterAbility()]}:{})}]}
    open({draftId:uuid(),revision:0,definition:createCampaignDefinition({...base,title,description:''})});$('create').close();$('title').focus();if(guideCreation)onboarding.start(current)
  }))
  $('editor').addEventListener('input',()=>mark(true))
  $('editor').addEventListener('submit',guard(event=>{
    event.preventDefault();if(!store)throw Error('Stockage indisponible : exportez votre brouillon pour le conserver.')
    let record
    try{record=store.save({...current,definition:definition()})}catch(error){if(error.name==='QuotaExceededError')throw Error('Le stockage du navigateur est plein. Exportez ce brouillon pour conserver vos modifications, puis libérez de la place.');throw error}
    open(record);message('Brouillon enregistré dans ce navigateur.')
  }))
  $('export').addEventListener('click',guard(()=>{
    const d=definition(),url=URL.createObjectURL(new Blob([exportCampaignDraft(d)],{type:'application/json'})),link=document.createElement('a')
    link.href=url;link.download=d.id+'.campagne-brouillon.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);onboarding?.exported();message('Copie proposée au téléchargement. Vérifiez votre dossier de téléchargements et gardez ce fichier avec votre campagne. Les musiques personnelles restent à conserver séparément.')
  }))
  $('delete').addEventListener('click',guard(()=>{
    if(!current?.revision || !window.confirm('Supprimer ce brouillon local et ses modifications ? Cette action ne touche aucune partie.'))return
    $('gmWorkspace').close();store.remove(current);current=null;dirty=false;$('selectedCampaign').hidden=true;$('editor').hidden=true;$('empty').hidden=false;refresh();message('Brouillon local supprimé.')
  }))
  $('import').addEventListener('click',()=>{if(discard())$('file').click()})
  $('file').addEventListener('change',guard(async()=>{
    const file=$('file').files[0];$('file').value='';if(!file)return
    if(file.size>8*1024*1024)throw Error('Fichier trop volumineux (8 Mo maximum).')
    const imported=importCampaignDraft(await file.text());if(!discard())return
    open({draftId:uuid(),revision:0,definition:imported})
  }))
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}})
  window.addEventListener('storage',event=>{if(event.key?.startsWith('rpg-campaign-editor:v1:draft:')){refresh();message('La bibliothèque a changé dans un autre onglet. Rouvrez le brouillon avant de le modifier ; exportez d’abord vos changements.')}})
  onboarding=createDraftFirstCampaignGuide({getRecord:()=>current,isDirty:()=>dirty,getGeneration:()=>editGeneration,workspace,onCreate:()=>create(false,true),onDemo:async()=>{if(!discard())return;const token=editGeneration;message('Préparation de la démonstration…');const demo=await createDraftDiscoveryDemo('demo-decouverte-'+uuid());if(token!==editGeneration)throw Error('La campagne a changé pendant la préparation. Relancez la démonstration.');open({draftId:uuid(),revision:0,definition:demo});onboarding.start(current,'demo');message('Démonstration indépendante : explorez librement. Enregistrez-la seulement si vous souhaitez en garder une copie.')},message})
  refresh()
})()
