module.exports=async(page,{portrait=true}={})=>{
 await page.waitForFunction(()=>!document.getElementById('gmActionPreview').open);await page.waitForTimeout(50);
 if(await page.locator('#playBattlePresentation').evaluate(node=>node.open&&node.dataset.kind==='start')){await page.locator('#playBattlePresentationClose').click();await page.waitForFunction(()=>!document.getElementById('playBattlePresentation').open&&(document.getElementById('combatScenePreview').open||!document.getElementById('playInitiativeScreen').hidden))}
 if(portrait&&await page.locator('#combatScenePreview').evaluate(node=>node.open)){await page.locator('#combatScenePreviewClose').click();await page.waitForFunction(()=>!document.getElementById('combatScenePreview').open)}
};
