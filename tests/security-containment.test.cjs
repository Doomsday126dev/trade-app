const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');

const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);

function between(startMarker,endMarker){
  const start=html.indexOf(startMarker),end=html.indexOf(endMarker,start+startMarker.length);
  assert.ok(start>=0&&end>start,`Unable to extract ${startMarker}`);
  return html.slice(start,end);
}

test('SEC-01 anonymous requests render through text nodes and bound listeners',()=>{
  const render=between('function renderPendingRequests()','function showFirstLogin(');
  assert.match(render,/listEl\.replaceChildren/);
  assert.match(render,/name\.textContent=username/);
  assert.match(render,/note\.textContent=/);
  assert.doesNotMatch(render,/approveRequest|createMemberNow|'admin\.approve'/);
  const queue=between('function admissionReviewCard(','function renderPendingRequests()');
  assert.match(queue,/node\.textContent=text/);
  assert.match(queue,/element\('h4',row\.username/);
  assert.match(queue,/element\('p',row\.note/);
  assert.match(queue,/control\.addEventListener\('click',handle\)/);
  assert.match(queue,/await decideMemberRequest\(uid,row,status,session\)/);
  assert.doesNotMatch(queue,/innerHTML|insertAdjacentHTML|onclick|onerror|onload/);
  assert.match(render,/deny\.addEventListener\('click',\(\)=>denyRequest\(id\)\)/);
  assert.doesNotMatch(render,/innerHTML|insertAdjacentHTML|onclick|onerror|onload/);
});

test('SEC-01 existing member recovery result keeps persisted identity values out of HTML',()=>{
  const approve=between('function showFirstLogin(','async function copyApprovedLogin(');
  const sheet=between('function pinSheet(','function pinAction(');
  assert.match(sheet,/dialog\.replaceChildren\(\).*dialog\.remove\(\)/);
  assert.match(sheet,/title\.textContent=heading/);
  assert.match(approve,/pinSheet\('member-login-dialog',i18nCore\.t\('admin\.firstLogin',\{trainer:username\}\),/);
  assert.doesNotMatch(sheet+approve,/innerHTML|insertAdjacentHTML|onclick=|onerror|onload/);
  assert.match(approve,/pinValue\.textContent='••••••'/);
  assert.match(approve,/pinValue\.textContent=pin/);
  assert.match(approve,/copy\.addEventListener\('click',\(\)=>copyApprovedLogin\(username,pin\)\)/);
  assert.doesNotMatch(approve,/copyText\(/);
});

test('SEC-03 active trainer and Admin actions do not interpolate identity data into JavaScript',()=>{
  const favorites=between('async function renderTrainerQuickLists(','function toggleTrainerFavorite(');
  const admin=between('function adminUserRows()','async function repairAccount(');
  const share=between('function publicShareAction(event)','// Body — render in same style');
  const safeTransfer=between('function renderSafeTransferTrainers()','function toggleSafeTransferTrainer(');
  assert.match(favorites,/data-trainer-action="open"/);
  assert.match(favorites,/data-trainer-action="organize"/);
  assert.match(favorites,/data-trainer-action="remove"/);
  assert.doesNotMatch(favorites,/onclick="(?:openTrainerByName|openTrainerOrganizer|openFavoriteTagsFromMenu|removeTrainerFavorite)\('/);
  assert.match(admin,/data-admin-user-action="(?:toggle-role|reset|repair)"/);
  assert.doesNotMatch(admin,/onclick="(?:toggleAdmin|openReset|repairAccount|repairLoginDirectory)\('/);
  assert.match(share,/data-share-action="(?:favorite|list)"/);
  assert.doesNotMatch(share,/onclick="(?:toggleTrainerFavorite|renderShareView)\('/);
  assert.match(safeTransfer,/data-safe-transfer-trainer=/);
  assert.match(safeTransfer,/addEventListener\('click'/);
  assert.doesNotMatch(safeTransfer,/onclick=/);
});

test('DATA-01 production has no restore action, callable restore entrypoint, or whole-root write',()=>{
  assert.equal(html.includes('id="restore-file"'),false);
  assert.equal(html.includes("openSettingsTool('restore')"),false);
  assert.doesNotMatch(html,/function\s+(?:triggerRestore|restoreData|validatedBackupPayload|seedFirebase)\b/);
  assert.doesNotMatch(html,/set\s*\(\s*ref\s*\(\s*db\s*,\s*['"]\/?['"]\s*\)/);
  assert.match(html,/const PRODUCTION_ROOT_RESTORE_ENABLED=false/);
  const exposed=between('Object.assign(window,{','// ── BOOT');
  assert.doesNotMatch(exposed,/triggerRestore|restoreData/);
});

test('DATA-01 safe backup export remains available and non-destructive',()=>{
  const markup=between('data-admin-section="maintenance"','data-admin-section="diagnostics"');
  const implementation=between('function exportData()','function renderSecurityPanel()');
  assert.match(markup,/onclick="exportData\(\)"/);
  assert.match(markup,/admin\.exportBackup/);
  assert.doesNotMatch(markup,/restore-file|restoreData|triggerRestore|admin\.restoreBackup/);
  assert.match(implementation,/new Blob\(\[JSON\.stringify\(s,null,2\)\]/);
  assert.match(implementation,/a\.download=`pogo-backup-/);
  assert.doesNotMatch(implementation,/\b(?:set|update|remove)\s*\(\s*ref\s*\(/);
});

test('SEC-03 retired Inventory and Offers handlers have no supported UI entrypoint',()=>{
  const index=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
  assert.match(html,/const LEGACY_INVENTORY_READ_ONLY=true/);
  assert.match(html,/SEC-03 dead-code backlog: remove the retired Inventory edit\/browse\/Offers/);
  assert.doesNotMatch(index,/id="tab-have"|openLegacyInventoryTool|openSettingsTool\('inventory'\)/);
  assert.doesNotMatch(index,/onclick="(?:addInventoryEntry|updateInventoryQty|removeInventoryEntry|openOfferModal|openIncomingOffersModal|submitOfferAction)/);
  assert.match(html,/if\(LEGACY_INVENTORY_READ_ONLY\)\{toast/);
});
