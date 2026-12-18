async function addStep(page,kind){const advanced=page.locator('#gmActionMoreSteps');if(!['text','npc','imageMotion'].includes(kind)&&!await advanced.evaluate(node=>node.open))await advanced.locator('summary').click();await page.locator('[data-action-kind='+kind+']').click()}
async function abilityOptions(page){const advanced=page.locator('#abilityAdvancedRules');if(!await advanced.evaluate(node=>node.open))await advanced.locator('summary').click()}
module.exports={addStep,abilityOptions};
