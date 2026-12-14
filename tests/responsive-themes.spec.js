const {test,expect}=require('@playwright/test');
const {installReviewFixture,showReviewSurface,installPublicReview}=require('./helpers/ui-review-fixture.cjs');

test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const sizes=[[320,568],[390,844],[667,375],[700,760],[701,760],[768,1024],[1440,900]];
async function checkLayout(page,surface){
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    for(const theme of ['light','dark']){
      const state=await page.evaluate(async theme=>{
        document.documentElement.dataset.theme=theme;
        const fonts=await document.fonts.load('650 16px "Apri Inter"');
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const palette=getComputedStyle(document.documentElement);
        return {
          fontLoaded:fonts.some(font=>font.status==='loaded'),
          canvas:palette.getPropertyValue('--bg').trim(),
          overflow:document.documentElement.scrollWidth>innerWidth+1
        };
      },theme);
      expect(state,surface+' '+width+' '+theme).toEqual({
        fontLoaded:true,canvas:theme==='light'?'#faf8f2':'#191b20',overflow:false
      });
    }
  }
}

test('both themes fit the main navigation, trading tools and settings at responsive breakpoints',async({page})=>{
  await installReviewFixture(page);
  for(const surface of ['my-list','trainers','favorites','events','more','settings']){
    await showReviewSurface(page,surface);
    await checkLayout(page,surface);
  }
});

test('anonymous lists use the same theme and font without loading the signed-in app',async({page})=>{
  await installPublicReview(page);
  await checkLayout(page,'public');
  expect(await page.evaluate(()=>typeof window.renderMyList)).toBe('undefined');
});
