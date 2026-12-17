// Serializable image motion, shared by abilities and GM scenes.
function createCampaignImageAnimation(input){
  if(!input||input.version!==1||typeof input.image!=='string'||input.image.length>600000||!/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(input.image)||!Number.isSafeInteger(input.duration)||input.duration<200||input.duration>15000||!['linear','ease-in','ease-out','ease-in-out'].includes(input.easing))throw Error('Importez une image et choisissez une durée de 0,2 à 15 secondes.')
  const point=value=>{
    if(!value||!['scene','actor','target'].includes(value.anchor)||!Number.isFinite(value.x)||!Number.isFinite(value.y)||value.x<(value.anchor==='scene'?0:-100)||value.x>100||value.y<(value.anchor==='scene'?0:-100)||value.y>100||!Number.isFinite(value.scale)||value.scale<10||value.scale>400||!Number.isFinite(value.rotation)||Math.abs(value.rotation)>360||!Number.isFinite(value.opacity)||value.opacity<0||value.opacity>1)throw Error('Position, taille, rotation ou opacité de l’image invalide.')
    return {anchor:value.anchor,x:value.x,y:value.y,scale:value.scale,rotation:value.rotation,opacity:value.opacity}
  }
  return {version:1,image:input.image,duration:input.duration,easing:input.easing,from:point(input.from),to:point(input.to)}
}
function campaignImagePoint(point,anchors={}){const anchor=point.anchor==='scene'?{x:0,y:0}:anchors[point.anchor] || {x:point.anchor==='actor'?20:80,y:52};return {...point,x:anchor.x+point.x,y:anchor.y+point.y}}
function draftImageAnimationDefaults(mode='event',image=''){const point=(anchor,x,y,opacity=1)=>({anchor,x,y,scale:100,rotation:0,opacity});return {version:1,image,duration:1600,easing:'ease-in-out',from:mode==='attack'?point('actor',0,0):point('scene',50,75,0),to:mode==='attack'?point('target',0,0):point('scene',50,35)}}
