const {test,expect}=require('@playwright/test');const {fixture,normalFixture}=require('./helpers/usability-fixture.cjs');
for(const width of [1440,768,390,320])test(`Members columns align and fallback count is honest at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});await fixture(page);await page.evaluate(()=>{cur=OWNER;auth={currentUser:{uid:'synthetic-owner'}};allData.users={ [OWNER]:{authUid:'synthetic-owner',authEmail:'owner@example.invalid',isOwner:true,canonicalListActivity:{schemaVersion:1,updatedAt:Date.now(),listed:67}},ExampleAdmin:{authUid:'synthetic-admin',authEmail:'admin@example.invalid',isAdmin:true},ExampleMemberWithLongName:{authUid:'synthetic-member',authEmail:'member@example.invalid'}};allData.loginDirectory={[OWNER]:{authReady:true},ExampleAdmin:{authReady:true},ExampleMemberWithLongName:{authReady:true}};allData.wishlist={ExampleAdmin:{Pikachu:'H'},ExampleMemberWithLongName:{Eevee:'M'}};allData.dynamax={ExampleAdmin:{ExtraA:'H',ExtraB:'H'}};switchTab('admin');});await page.locator('[data-admin-target="members"]').click();
 const rows=page.locator('.admin-member-row');await expect(rows).toHaveCount(3);await expect(page.locator('#admin-member-list')).not.toContainText('legacy entries');await expect(page.locator('#admin-member-list')).toContainText('Last-known Wishlist: 1');await expect(page.locator('#admin-member-list')).toContainText('Earlier update time unknown');await expect(page.locator('#admin-member-list')).not.toContainText('Earlier update Never');
 const m=await rows.evaluateAll(rows=>rows.map(r=>({status:r.querySelector('.admin-member-status').getBoundingClientRect().x,meta:r.querySelector('.admin-member-meta').getBoundingClientRect().x,role:r.querySelector('.admin-role-badge').getBoundingClientRect().right})));for(const key of ['status','meta','role'])expect(Math.max(...m.map(x=>x[key]))-Math.min(...m.map(x=>x[key]))).toBeLessThan(1);
 const heading=page.locator('[data-admin-section="members"] h2');expect((await heading.boundingBox()).y).toBeGreaterThanOrEqual(await page.locator(width<=700?'.topbar':'.tabs').evaluate(e=>e.getBoundingClientRect().bottom)-1);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

// Exercise the real More entry point and account gate. No live identities or writes.
async function openRoster(page,{extra=0,delayed=false}={}){
  await normalFixture(page);
  await page.evaluate(({extra,delayed})=>{
    managedSubscriptions.unsubscribeAll();
    cur=OWNER;currentAuthUid='review-owner';auth={currentUser:{uid:currentAuthUid}};
    const users={},directory={};
    function add(name,fields={}){
      users[name]={authUid:'uid-'+name,authEmail:authEmail(name,1),authVersion:1,joined:12,...fields};
      directory[name]={authReady:true,authVersion:1};
    }
    add(OWNER,{isOwner:true,isAdmin:true,authUid:currentAuthUid});
    add('Spruce',{isAdmin:true});
    // Older directory formats recognized by the real login form.
    directory[OWNER]=true;directory.Spruce={approved:true};
    add('Meadow',{canonicalListActivity:{schemaVersion:1,listed:42,updatedAt:100}});
    add('Crane',{authVersion:2,authEmail:authEmail('Crane',2)});
    add('Elm',{authEmail:authEmail('Elm',2)});
    users.Alpine={joined:38};
    users.River={authUid:'google-id',loginMethod:'google'};
    users.Birch={identityKind:'provider_only',legacyAccessConfigured:false};
    for(let i=0;i<extra;i++)add('LongTrainerNameForReview'+i);
    Object.assign(allData,{users,loginDirectory:directory,wishlist:{},authIndex:{},requests:{}});
    readGoogleAdmissionPolicy=async()=>({accepting:true});
    readPendingGoogleRequests=async()=>[];
    window.__rosterWrites=[];
    repairMemberAccount=async(name,options)=>{__rosterWrites.push([name,options]);return{user:users[name]};};
    writeUser=async(name,data)=>{__rosterWrites.push([name,data]);return true;};
    fbOn=false;db=delayed?{}:null;
    if(delayed){
      firebaseDataProtectionReady=true;
      managedListenerLifecycle.activateSession({uid:currentAuthUid,username:cur});
      managedLoginDirectory.succeed(managedLoginDirectory.begin(),directory);
    }
    window.__rosterFeeds=new Map();
    managedFirebaseClient={listen(path,handlers){
      __rosterFeeds.set(path,handlers);
      return{ok:true,unsubscribe:()=>__rosterFeeds.delete(path)};
    }};
  },{extra,delayed});
  await page.locator('#nav-more').click();
  await page.locator('#more-admin-link').click();
  await expect(page.locator('#tab-admin')).toBeVisible();
  await expect(page.locator(delayed?'#admin-source-state':'#admin-summary-grid [data-admin-filter="all"]')).toBeVisible();
}
const section=(page,key)=>page.locator('[data-admin-target="'+key+'"]').click();
const records=(page,scope)=>page.locator('#admin-'+scope+'-list [data-admin-name]:visible');
const reviewButton=page=>page.locator('#admin-review-summary [data-admin-filter="review"]');
const writes=page=>page.evaluate(()=>__rosterWrites);

test('owner follows a sign-in issue from matching overview totals to the correct diagnosis without a mutation',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await openRoster(page);
  await expect(page.locator('.admin-summary-value')).toHaveText(['8','2','4','1']);
  await expect(page.locator('#admin-review-summary h3 span')).toHaveText('3');
  await expect(reviewButton(page)).toBeInViewport({ratio:1});
  await reviewButton(page).focus();await page.keyboard.press('Enter');
  await expect(page.locator('#admin-maintenance-heading')).toBeFocused();
  await expect(page.locator('#admin-filter')).toHaveValue('review');
  await expect(records(page,'maintenance')).toHaveCount(3);
  const inspect=page.locator('[data-admin-user-action="inspect"][data-username="Crane"]');
  await expect(inspect).toHaveAccessibleName(/View issue.*Crane/);
  await inspect.focus();await page.evaluate(()=>renderAdmin());
  await expect(inspect).toBeFocused();await page.keyboard.press('Enter');
  const target=page.locator('[data-audit-name="Crane"]');
  await expect(target).toBeFocused();await expect(target).toBeInViewport({ratio:1});
  await expect(target).toContainText(/version mismatch/i);
  await page.evaluate(()=>renderAdmin());await expect(target).toBeFocused();
  await expect(page.locator('[data-audit-name]')).toHaveCount(3);
  await expect(page.locator('[data-audit-name="Elm"] button')).toHaveCount(0);
  await expect(page.locator('[data-audit-name="Alpine"] [data-admin-user-action="repair"]')).toHaveCount(1);
  await expect(page.locator('.login-audit-actions button')).toHaveCount(0);
  const confirmations=[];
  page.on('dialog',async dialog=>{confirmations.push(dialog.message());await dialog.dismiss();});
  await target.locator('button').click();expect(confirmations[0]).toContain('Crane');
  await section(page,'maintenance');
  await page.locator('#admin-clear').click();
  await expect(page.locator('#admin-search')).toBeFocused();
  for(const name of ['Birch','River']){
    const row=page.locator('#admin-maintenance-list [data-admin-name="'+name+'"]');
    await expect(row).toBeVisible();await expect(row.locator('button')).toHaveCount(0);
    await expect(row).not.toContainText(/Needs review|missing Auth UID/);
  }
  await expect(page.locator('#admin-maintenance-list [data-admin-name="Meadow"] [data-admin-user-action="repair"]')).toHaveCount(0);
  await section(page,'overview');
  await page.locator('[data-admin-filter="admins"]').click();
  await expect(records(page,'role')).toHaveCount(2);
  // Only editable roles need two lines on small screens. The owner has
  // no action, so keep the name and badge together in a single row.
  const editable=page.locator('#admin-role-list [data-admin-name="Spruce"]');
  const protectedRole=records(page,'role').filter({hasNot:page.locator('button')});
  await expect(protectedRole).toHaveCount(1);
  const [copy,badge,action,owner,ownerBadge]=await Promise.all([
    editable.locator('.admin-role-copy'),editable.locator('.admin-role-badge'),editable.locator('button'),
    protectedRole.locator('.admin-role-copy'),protectedRole.locator('.admin-role-badge'),
  ].map(el=>el.boundingBox()));
  expect(badge.y).toBeGreaterThanOrEqual(copy.y+copy.height);
  expect(action.x).toBeGreaterThanOrEqual(Math.max(copy.x+copy.width,badge.x+badge.width));
  expect(ownerBadge.x).toBeGreaterThanOrEqual(owner.x+owner.width);
  await expect(page.locator('#admin-role-list [data-admin-name="Spruce"] button')).toHaveAccessibleName(/Spruce/);
  await page.locator('#admin-role-list [data-admin-name="Spruce"] button').click();
  expect(confirmations).toHaveLength(2);expect(confirmations[1]).toContain('Spruce');
  expect(await writes(page)).toEqual([]);
});

test('directory repair confirms only eligible records and stops on a replaced identity',async({page})=>{
  await openRoster(page);
  await page.evaluate(()=>{
    allData.loginDirectory.Meadow.authReady=false;
    window.__rosterReplies=[];
    window.confirm=question=>{__rosterReplies.push(question);return __rosterReplies.length>1;};
    const repair=repairMemberAccount;
    repairMemberAccount=async(name,options)=>{
      const result=await repair(name,options);
      allData.users.Meadow={...allData.users.Meadow,authUid:'different-identity'};
      return result;
    };
    renderAdmin();
  });
  await section(page,'diagnostics');
  const batch=page.locator('.login-audit-actions button');
  await expect(batch).toContainText('2');
  await batch.click();expect(await writes(page)).toEqual([]);
  await batch.click();await expect(batch).toBeEnabled();
  expect(await page.evaluate(()=>__rosterReplies)).toHaveLength(2);
  expect(await writes(page)).toEqual([['Crane',{}]]);
});

test('large roster search stays local and focused, clears on exit and never changes a role',async({page})=>{
  await page.setViewportSize({width:320,height:640});await openRoster(page,{extra:180});
  await page.locator('[data-admin-filter="all"]').click();
  const search=page.locator('#admin-search');
  await expect(records(page,'member')).toHaveCount(188);
  await search.fill('  traINERnameForReview17');
  await page.evaluate(()=>renderAdmin());
  await expect(search).toBeFocused();
  await expect(records(page,'member')).toHaveCount(11);
  await expect(page.locator('#admin-results')).toHaveText('11 of 188');
  await section(page,'access');
  await expect(records(page,'role')).toHaveCount(11);
  await expect(search).toHaveAttribute('aria-controls','admin-role-list');
  await search.fill('nothing matches');
  await expect(page.locator('#admin-role-list')).toBeHidden();
  await expect(page.locator('#admin-results')).not.toHaveText('');
  await page.locator('#admin-clear').click();await expect(search).toBeFocused();
  await search.fill('Meadow');await section(page,'maintenance');
  await expect(records(page,'maintenance')).toHaveCount(1);
  await expect(search).toHaveValue('Meadow');
  await page.locator('.admin-back').click();
  await expect(page.locator('#more-admin-link')).toBeFocused();
  await page.evaluate(()=>renderAdmin()); // A late view refresh cannot repopulate a closed roster.
  await expect(search).toHaveValue('');await expect(page.locator('[data-admin-name]')).toHaveCount(0);
  await page.locator('#more-admin-link').click();
  await expect(page.locator('[data-admin-target="overview"]')).toHaveAttribute('aria-current','page');
  await page.locator('[data-admin-filter="lists"]').click();
  await expect(records(page,'member')).toHaveCount(1);await expect(records(page,'member')).toContainText('Meadow');
  expect(await page.evaluate(()=>__rosterFeeds.size)).toBe(0);
  expect(await writes(page)).toEqual([]);
});

test('delayed or failed owner feeds cannot report a clean roster or offer stale actions',async({page})=>{
  await openRoster(page,{delayed:true});
  expect(await page.evaluate(()=>__rosterFeeds.has('wishlist'))).toBe(true);
  await expect(page.locator('#admin-source-state')).toContainText(/Loading/);
  await expect(page.locator('.admin-summary-card')).toHaveCount(0);
  await section(page,'diagnostics');await expect(page.locator('#login-audit-panel')).toBeHidden();
  await page.evaluate(()=>__rosterFeeds.get('wishlist').onError(new Error('offline')));
  await expect(page.locator('#admin-source-state')).toContainText(/could not load/);
  await section(page,'maintenance');
  await expect(page.locator('#admin-search')).toBeHidden();
  await expect(page.locator('[data-admin-user-action]')).toHaveCount(0);
  await page.locator('.admin-back').click();
  await expect.poll(()=>page.evaluate(()=>__rosterFeeds.size)).toBe(0);
  expect(await writes(page)).toEqual([]);
});

test('admin filters and navigation fit translated labels at phone and tablet widths',async({page})=>{
  await openRoster(page);
  await section(page,'members');
  for(const width of [320,390,768]){
    await page.setViewportSize({width,height:width===320?640:880});
    for(const locale of ['en','es','de','ja']){
      await page.evaluate(locale=>changeInterfaceLocale(locale),locale);
      const issues=await page.locator('#admin-filters').evaluate(async filters=>{
        await document.fonts.ready;
        const input=filters.querySelector('input'),select=filters.querySelector('select');
        const icon=filters.querySelector('.app-search-icon').getBoundingClientRect();
        const issues=[],rect=el=>el.getBoundingClientRect();
        const check=(el,labels)=>{
          const style=getComputedStyle(el);
          const canvas=document.createElement('canvas').getContext('2d');
          canvas.font=[style.fontWeight,style.fontSize,style.fontFamily].join(' ');
          const available=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
          for(const label of labels)if(canvas.measureText(label).width>available+1)issues.push('clipped '+label);
          if(rect(el).height<44)issues.push(el.id+' height');
        };
        check(input,[input.placeholder]);check(select,[...select.options].map(o=>o.text));
        if(rect(input).left+parseFloat(getComputedStyle(input).paddingLeft)<icon.right+4)issues.push('icon overlaps text');
        if(Math.abs(rect(input).y-rect(select).y)>1||rect(input).right>rect(select).left)issues.push('filters misaligned');
        for(const nav of document.querySelectorAll('[data-admin-target]')){
          if(rect(nav).width<44||rect(nav).height<44)issues.push(nav.dataset.adminTarget+' target');
          if(nav.scrollWidth>nav.clientWidth+1||rect(nav).left<0||rect(nav).right>innerWidth)issues.push(nav.dataset.adminTarget+' overflow');
        }
        if(document.documentElement.scrollWidth>innerWidth)issues.push('page overflow');
        return issues;
      });
      expect.soft(issues,locale+' '+width+'px').toEqual([]);
    }
  }
});

test('loss of the public directory invalidates a previously ready Admin view',async({page})=>{
  await openRoster(page,{delayed:true});
  await page.evaluate(()=>{
    const source=allData;
    subscribePath('loginDirectory');
    for(const path of ['loginDirectory','users','wishlist','authIndex']){
      const value=source[path]||{};
      __rosterFeeds.get(path).onData(value,{exists:()=>true,val:()=>value});
    }
  });
  await expect(page.locator('#admin-source-state')).toBeHidden();
  await expect(page.locator('.admin-summary-card')).toHaveCount(4);
  await expect(page.locator('#admin-google-totals strong')).toHaveText(['0','0','8']);
  await section(page,'diagnostics');
  await expect(page.locator('[data-audit-name="Crane"]')).toBeVisible();
  await page.evaluate(()=>__rosterFeeds.get('loginDirectory').onError(new Error('interrupted')));
  await expect(page.locator('#admin-source-state')).toContainText('could not load');
  await expect(page.locator('[data-audit-name], [data-admin-user-action], [data-admin-filter]')).toHaveCount(0);
  expect(await writes(page)).toEqual([]);
});

test('the owner sees only fresh matching Google reports and can open each group without a write',async({page})=>{
  await openRoster(page);
  const totals=page.locator('#admin-google-totals strong');
  await expect(totals).toHaveText(['0','0','8']);
  const owner=await page.evaluate(()=>{
    const now=Date.now(),index=allData.authIndex;
    function add(name,linked,checkedAt=now,username=name){
      index[allData.users[name].authUid]={username,googleLink:{linked,checkedAt}};
    }
    add(OWNER,true);add('River',true);add('Spruce',false);
    add('Meadow',true,now-31*86400000);
    add('Elm',true,now,'SomeoneElse');
    add('Crane','false');
    renderAdmin();return OWNER;
  });
  await expect(totals).toHaveText(['2','1','5']);
  for(const [filter,names,label] of [
    ['google-linked',[owner,'River'],'Google linked'],
    ['google-missing',['Spruce'],'No Google link'],
    ['google-unknown',['Alpine','Birch','Crane','Elm','Meadow'],'Google link unchecked']
  ]){
    await page.locator('#admin-google-totals [data-admin-filter="'+filter+'"]').click();
    await expect(page.locator('#admin-filter')).toHaveValue(filter);
    const rows=records(page,'member');
    await expect(rows).toHaveCount(names.length);
    expect(await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.adminName).sort())).toEqual(names.sort());
    await expect(rows.locator('.admin-google-label')).toHaveText(names.map(()=>new RegExp(label)));
    await section(page,'overview');
  }
  await page.evaluate(()=>{
    allData.authIndex['uid-Spruce'].googleLink.linked=true;
    allData.authIndex['google-id'].googleLink.checkedAt=Date.now()+86400000;
    renderAdmin();
  });
  await expect(totals).toHaveText(['2','0','6']);
  expect(await writes(page)).toEqual([]);
});
