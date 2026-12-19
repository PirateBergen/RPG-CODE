const menu=require('./editor-play-menu.cjs');
async function prepare(page,{name,variant,sceneId,count,level}={}){
 await menu(page,'enemies');await page.getByRole('button',{name:'Choisir '+name,exact:true}).click();
 if(variant)await page.locator('[data-encounter-power='+variant+']').click();else await page.locator('#playMobPowerChoices button').first().click();
 if(sceneId!==undefined){if(!await page.locator('.play-encounter-settings').evaluate(node=>node.open))await page.locator('.play-encounter-settings>summary').click();await page.locator('#playEncounterScene').selectOption(sceneId)}
 const row=page.locator('[data-encounter-index="0"]');
 if(count!==undefined||level!==undefined){await row.locator('.play-encounter-advanced>summary').click();if(count!==undefined)await row.getByLabel('Nombre de mobs 1',{exact:true}).fill(String(count));if(level!==undefined){const auto=row.getByLabel('Suivre le niveau du groupe',{exact:true});if(await auto.count())await auto.uncheck();await row.getByLabel('Niveau du mob 1',{exact:true}).fill(String(level))}}
 return row;
}
async function launch(page,options){await prepare(page,options);await page.locator('#playEncounterLaunch').click()}
module.exports={prepare,launch};
