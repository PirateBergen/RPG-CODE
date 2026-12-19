// One Mobs dock entry, with preparation and the current fight in the same menu.
module.exports=async(page,key)=>{
 if(await page.locator('#playInitiativeScreen').isVisible())await page.locator('#playInitiativeClose').click();
 const control=page.locator('[data-play-panel='+(key==='combat'?'enemies':key)+']');
 if(await control.getAttribute('aria-expanded')!=='true')await control.click();
 if(key==='enemies'&&await page.locator('#playPreviewDrawer').getAttribute('data-combat')==='true')await page.getByRole('button',{name:'Choisir une rencontre',exact:true}).click();
 if(key==='combat'&&await page.locator('#playPreviewDrawer').getAttribute('data-combat')!=='true'&&await page.getByRole('button',{name:/^(Reprendre le combat|Revoir le dernier combat)$/}).isVisible())await page.getByRole('button',{name:/^(Reprendre le combat|Revoir le dernier combat)$/}).click();
};
