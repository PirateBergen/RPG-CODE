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
