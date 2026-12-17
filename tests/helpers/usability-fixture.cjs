const {install:installNormal,settled}=require('./normal-sync.cjs');
const {loadFullApp,installTrustedFixture}=require('./trusted-account.cjs');
const {installLoginTransport}=require('./login-transport.cjs');
async function fixture(page){
  const origin=new URL(page.context()._options.baseURL).origin;
  await page.context().route('**/*',route=>new URL(route.request().url()).origin===origin&&['GET','HEAD'].includes(route.request().method())?route.continue():route.abort());
  await installLoginTransport(page);await page.goto('/?isolated-usability');await installTrustedFixture(page,'ReviewTrainerA','ReviewTrainerB');
  await page.evaluate(()=>{currentAuthUid=auth.currentUser.uid;navigator.clipboard.writeText=async value=>{window.__copiedText=value;};window.confirm=()=>true;});
}
async function normalFixture(page,{installArtwork}={}){
  const origin=new URL(page.context()._options.baseURL).origin;
  await page.context().route('**/*',route=>new URL(route.request().url()).origin===origin&&['GET','HEAD'].includes(route.request().method())?route.continue():route.abort());
  await installLoginTransport(page);
  if(installArtwork)await installArtwork();
  await installNormal(page);await settled(page);
}
module.exports={fixture,normalFixture,settled,loadFullApp,installLoginTransport};
