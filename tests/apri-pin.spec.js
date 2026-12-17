const {test,expect}=require('@playwright/test');
const {useGoogleReviewPage}=require('./helpers/google-review-page.cjs');
const {normalFixture}=require('./helpers/usability-fixture.cjs');

// Use synthetic inputs only. No credentials, clipboard data, or account actions leave this page.
test.use({serviceWorkers:'block'});
async function owner(page){
  await normalFixture(page);
  await page.evaluate(()=>{
    managedSubscriptions.unsubscribeAll?.();
    cur=OWNER;currentAuthUid='review-admin';auth={currentUser:{uid:currentAuthUid}};
    fbOn=false;db=null;
    allData.users={[OWNER]:{authUid:currentAuthUid,isOwner:true,isAdmin:true},River:{joined:1234}};
    allData.loginDirectory={[OWNER]:{authReady:true}};
    allData.users.Sky={authUid:'google-only',loginMethod:'google'};
    readGoogleAdmissionPolicy=async()=>({accepting:true});
    readPendingGoogleRequests=async()=>[{uid:'request-only',row:{username:'Finch',note:'Friday morning',reference:'fedcba987654',requestedAt:1700000000000,status:'pending'}}];
    allData.requests={req_123_demo:{username:'Fern',status:'pending'}};
    const calls=window.__adminActions=[];
    repairMemberAccount=async(name,{pin})=>{calls.push(['repair',name,isSixDigitPin(pin)]);return{pin};};
    provisionFreshFirebaseAuthForTrainer=async name=>{calls.push(['reset',name]);return{uid:'local-only',version:2};};
    writeUserStrict=async(name,data)=>{calls.push(['persist',name,data.authUid]);};
    window.__originalCopy=copyText;
    copyText=async text=>{calls.push(['copy',text.includes('Fern'),/\d{6}/.test(text)]);};
  });
  await page.locator('#nav-more').click();
  await page.locator('#more-admin-link').click();
  await expect(page.locator('#tab-admin')).toBeVisible();
}
const tab=(page,id)=>page.locator('[data-admin-target="'+id+'"]').click();
const control=(page,action)=>page.locator('[data-admin-section="maintenance"] [data-admin-user-action="'+action+'"][data-username="River"]');
const actions=page=>page.evaluate(()=>window.__adminActions);
const receipt=page=>page.locator('#member-login-dialog');
const promptBox=page=>page.locator('#private-pin-dialog');

test('first-use reset hides digits and clears both Cancel and Escape without provisioning',async({page})=>{
  await owner(page);
  await tab(page,'maintenance');
  const field=page.locator('#rpin-val');
  for(const dismiss of ['cancel','escape']){
    await control(page,'reset').click();
    await expect(field).toHaveAttribute('type','password');
    await expect(field).toHaveAccessibleName('New PIN');
    await expect(field).toBeFocused();
    await field.fill('314');
    if(dismiss==='cancel')await page.locator('#rpin-modal .bghost').click();
    else await page.keyboard.press('Escape');
    await expect(field).toBeHidden();
    await expect(field).toHaveValue('');
    await expect(page.locator('#rpin-target')).toBeEmpty();
  }
  expect(await actions(page)).toEqual([]);
});
test('first-use reset validates the PIN and saves once to the selected trainer',async({page})=>{
  await owner(page);await tab(page,'maintenance');await control(page,'reset').click();
  const field=page.locator('#rpin-val'),submit=page.locator('#rpin-modal .bpri');
  await field.fill('124');
  await submit.click();
  await expect(field).toBeVisible();
  expect(await actions(page)).toEqual([]);
  await field.fill('314159');
  await submit.click();
  await expect(field).toBeHidden();
  await expect(field).toHaveValue('');
  expect(await actions(page)).toEqual([['reset','River'],['persist','River','local-only']]);
});
test('existing trainers only keeps both kinds of new account approval unavailable to the owner',async({page})=>{
  await owner(page);await tab(page,'access');
  const access=page.locator('[data-admin-section="access"]');
  await expect(access).toBeVisible();
  await expect(page.locator('#nu-name,#nu-pin,#nu-admin,.new-user-form')).toHaveCount(0);
  await expect(page.locator('#reqcard-req_123_demo')).toContainText('Fern');
  await expect(page.locator('#reqcard-req_123_demo .btn-deny')).toBeVisible();
  await expect(page.locator('#reqcard-req_123_demo .btn-approve')).toHaveCount(0);
  await expect(page.locator('.join-review')).toBeHidden();
  await expect(page.locator('#join-review-list article')).toHaveCount(0);
  await expect(access.getByRole('button',{name:'Approve',exact:true})).toHaveCount(0);
  await expect(receipt(page)).toHaveCount(0);
  expect(await actions(page)).toEqual([]);
});

test('Access cannot create a PIN account or approve an unverified legacy request',async({page})=>{
  await useGoogleReviewPage(page);
  await owner(page);await tab(page,'access');
  await expect(page.locator('#nu-name,#nu-pin,#nu-admin,.new-user-form')).toHaveCount(0);
  await expect(page.locator('#reqcard-req_123_demo')).toContainText('Fern');
  await expect(page.locator('#reqcard-req_123_demo .btn-approve')).toHaveCount(0);
  await expect(page.locator('#reqcard-req_123_demo .btn-deny')).toBeVisible();
  const card=page.locator('#join-review-list article');
  await expect(card).toContainText('Finch');
  await expect(card).toContainText('fedcba987654');
  await card.getByRole('button',{name:'Approve',exact:true}).click();
  const cancel=card.getByRole('button',{name:'Cancel',exact:true});
  await expect(cancel).toBeFocused();await cancel.click();
  await expect(card.getByRole('button',{name:'Approve',exact:true})).toBeFocused();
  await tab(page,'maintenance');
  await expect(page.locator('[data-admin-section=maintenance]')).toContainText('Sky');
  await expect(page.locator('[data-admin-section=maintenance] [data-admin-user-action][data-username=Sky]')).toHaveCount(0);
  await expect(receipt(page)).toHaveCount(0);
  expect(await actions(page)).toEqual([]);
});

async function recover(page){
  await control(page,'repair').click();
  const prompt=promptBox(page);
  await expect(prompt.locator('input')).toHaveAttribute('type','password');
  await prompt.locator('button[type=submit]').click();
}

test('repair shows one-time login details only on request and clears the receipt on close',async({page})=>{
  await owner(page);await tab(page,'maintenance');await recover(page);
  const output=receipt(page);
  await expect(output).toBeVisible();
  const recorded=[['repair','River',true]];
  expect(await actions(page)).toEqual(recorded);
  await expect(output).toContainText('River');
  await expect(output).not.toContainText(/\d{6}/);
  await expect(page.locator('#toast')).not.toContainText(/\d{6}/);
  await output.getByRole('button',{name:'Show PIN'}).click();
  await expect(output).toContainText(/\d{6}/);
  await output.getByRole('button',{name:'Hide PIN'}).click();
  await expect(output).not.toContainText(/\d{6}/);
  await output.getByRole('button',{name:'Copy login details'}).click();
  await expect(output.getByRole('status')).toContainText('copied');
  expect(await actions(page)).toEqual([...recorded,['copy',false,true]]);
  await page.keyboard.press('Escape');await expect(output).toHaveCount(0);
  await expect(control(page,'repair')).toBeFocused();
});
test('a delayed Google decision stays out of the next session and cannot copy login details',async({page})=>{
  await useGoogleReviewPage(page);
  await owner(page);await tab(page,'access');
  await page.evaluate(()=>{
    decideMemberRequest=async()=>new Promise(resolve=>{window.__completeMember=resolve;});
  });
  const card=page.locator('#join-review-list article');
  await card.getByRole('button',{name:'Approve',exact:true}).click();
  await card.locator('.btn-primary').click();
  await page.waitForFunction(()=>typeof window.__completeMember==='function');
  await page.evaluate(async()=>{
    resetSessionTransientUi('identity_switch');
    window.__completeMember();await new Promise(resolve=>setTimeout(resolve,0));
  });
  await expect(card).toHaveCount(0);
  await expect(receipt(page)).toHaveCount(0);
  expect(await actions(page)).toEqual([]);
});
test('reconnect allows cancel and validates a masked input before the existing sign-in path',async({page})=>{
  await normalFixture(page);
  await page.evaluate(()=>{
    window.__adminActions=[];
    ensureFirebaseIdentity=async(name,pin)=>{window.__adminActions.push(name===cur&&isSixDigitPin(pin));};
    showSyncBanner();
  });
  const dialog=promptBox(page),input=dialog.locator('input');
  await page.locator('#sync-banner-action').click();
  await expect(input).toHaveAttribute('type','password');
  await expect(input).toHaveAttribute('autocomplete','current-password');
  await input.fill('123');await input.press('Enter');
  await expect(input).toBeFocused();
  await expect(dialog.getByRole('alert')).toContainText('6');
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
  expect(await actions(page)).toEqual([]);
  await page.locator('#sync-banner-action').click();
  await expect(input).toHaveValue('');
  await input.fill('314159');await input.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect.poll(()=>actions(page)).toEqual([true]);
});

test('a cancelled repair restores focus and cannot provision over a changed identity',async({page})=>{
  await owner(page);await tab(page,'maintenance');
  const button=control(page,'repair');
  await button.click();
  await promptBox(page).locator('input').fill('123');
  await promptBox(page).getByRole('button',{name:'Cancel'}).click();
  await expect(button).toBeFocused();
  await button.click();
  await page.evaluate(()=>{allData.users.River.authUid='now-linked';});
  await promptBox(page).locator('button[type=submit]').click();
  await expect(promptBox(page)).toHaveCount(0);
  await expect(page.locator('#toast')).toBeVisible();
  await expect(receipt(page)).toHaveCount(0);
  expect(await actions(page)).toEqual([]);
});

test('reset failure keeps the masked field for retry and ignores repeat submits in flight',async({page})=>{
  await owner(page);await tab(page,'maintenance');await control(page,'reset').click();
  await page.evaluate(()=>{
    provisionFreshFirebaseAuthForTrainer=async name=>{
      const calls=window.__adminActions;
      calls.push(['start',name]);
      if(calls.length===1)await new Promise((_,reject)=>{window.__finishReset=()=>reject(new Error('Offline'));});
      return{uid:'local-only',version:2};
    };
  });
  const field=page.locator('#rpin-val'),submit=page.locator('#rpin-modal .bpri');
  await field.fill('314159');await field.press('Enter');
  await expect(submit).toBeDisabled();
  await page.waitForFunction(()=>typeof window.__finishReset==='function');
  await page.evaluate(async()=>{await confirmReset();window.__finishReset();});
  await expect(page.locator('#rpin-message')).toContainText('could not be reset');
  await expect(field).toBeFocused();
  expect(await field.evaluate(el=>el.type==='password'&&el.value.length===6)).toBe(true);
  await submit.click();
  await expect(field).toBeHidden();
  await expect(control(page,'reset')).toBeFocused();
  expect(await actions(page)).toEqual([['start','River'],['start','River'],['persist','River','local-only']]);
});

test('copy failure offers a manual alternative, remasks and returns focus after Done',async({page})=>{
  await owner(page);await tab(page,'maintenance');
  await page.evaluate(()=>{copyText=async()=>{throw new Error('Copy unavailable');};});
  await recover(page);
  const box=receipt(page);
  await box.getByRole('button',{name:'Copy login details'}).click();
  await expect(box.getByRole('status')).toContainText('Copy failed');
  await expect(box).not.toContainText(/\d{6}/);
  await box.getByRole('button',{name:'Show PIN'}).click();
  await expect(box).toContainText(/\d{6}/);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  });
  await expect(box).not.toContainText(/\d{6}/);
  await box.getByRole('button',{name:'Done'}).click();
  await expect(box).toHaveCount(0);
  await expect(control(page,'repair')).toBeFocused();
});

test('late clipboard rejection after dismissal cannot copy a PIN through the fallback',async({page})=>{
  await owner(page);await tab(page,'maintenance');
  await page.evaluate(()=>{
    copyText=window.__originalCopy;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:()=>new Promise((_,reject)=>{window.__refuse=()=>reject(new Error('Not available'));})
    }});
    document.execCommand=()=>{window.__adminActions.push(['fallback']);return false;};
  });
  await recover(page);
  await receipt(page).getByRole('button',{name:'Copy login details'}).click();
  await page.waitForFunction(()=>typeof window.__refuse==='function');
  await page.keyboard.press('Escape');await expect(receipt(page)).toHaveCount(0);
  await page.evaluate(async()=>{window.__refuse();await new Promise(resolve=>setTimeout(resolve,0));});
  expect(await actions(page)).toEqual([['repair','River',true]]);
});

test('session cleanup clears open PIN dialogs and blocks an unfinished reset',async({page})=>{
  await owner(page);await tab(page,'maintenance');
  await page.evaluate(()=>{
    provisionFreshFirebaseAuthForTrainer=async()=>new Promise(resolve=>{window.__finishReset=()=>resolve({uid:'local-only',version:2});});
  });
  await control(page,'reset').click();
  await page.locator('#rpin-val').fill('314159');await page.locator('#rpin-modal .bpri').click();
  await page.waitForFunction(()=>typeof window.__finishReset==='function');
  await page.evaluate(async()=>{
    resetSessionTransientUi('identity_switch');
    window.__finishReset();await new Promise(resolve=>setTimeout(resolve,0));
  });
  await expect(page.locator('#rpin-val')).toHaveValue('');
  await expect(page.locator('#rpin-target')).toBeEmpty();
  await expect(page.locator('#rpin-modal')).toBeHidden();
  await expect(receipt(page)).toHaveCount(0);
  expect(await actions(page)).toEqual([]);
});

test('Update waits for sensitive reset and recovery dialogs to close',async({page})=>{
  await owner(page);await tab(page,'maintenance');
  await control(page,'reset').click();
  await page.locator('#rpin-val').fill('123');
  await page.evaluate(()=>showUpdateBanner());
  await expect(page.locator('#update-banner')).toHaveCount(0);
  await page.locator('#rpin-modal .bghost').click();
  await expect(page.locator('#update-banner')).toBeVisible();
  await expect(page.locator('#rpin-val')).toHaveValue('');
  await recover(page);
  await expect(receipt(page)).toBeVisible();
  await expect(page.locator('#update-banner')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#update-banner')).toBeVisible();
});
