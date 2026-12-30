const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const app=readFileSync(path.join(__dirname,'../js/app/application.js'),'utf8');
function section(first,last){
  const start=app.indexOf(first),end=app.indexOf(last,start);
  assert.ok(start>=0&&end>start);
  return app.slice(start,end);
}

test('resuming a saved plain Want keeps the refreshed preview and restores the draft fields',async()=>{
  const fields=new Map();
  function control(){
    return {
      value:'',dataset:{},children:[],addEventListener(){},remove(){},setAttribute(){},
      replaceChildren(...items){this.children=items;},append(...items){this.children.push(...items);},
      closest(){return null;},querySelector(){return null;},focus(){this.focused=true;}
    };
  }
  function field(id){
    if(!fields.has(id))fields.set(id,control());
    return fields.get(id);
  }
  const row={name:'Pikachu',key:'saved'};
  let saved,draws=0,choices=0;
  const context={
    window:{addEventListener(){},PogoDomain:{publicPokemonDex:{variantStatus:()=>({genders:['f','m']})}}},
    document:{getElementById:field,createElement:control,querySelectorAll:()=>[]},
    auth:{currentUser:{uid:'one'}},cur:'Trainer',_sessionTransientGeneration:1,_modalActiveId:null,
    sessionStorage:{getItem:()=>saved,setItem:(_,value)=>{saved=value;},removeItem(){saved=null;}},
    i18nCore:{t:key=>key},costumeSpriteCatalogDomain:{resolve:()=>null},
    Option:class{constructor(text,value){this.text=text;this.value=value;this.dataset={};}},
    variantClarificationDraft:null,backgroundOwnerRuntime:null,
    combinedKey:entry=>entry.key,combinedSourceEntity:()=>null,combinedGroups:()=>[[row]],
    deferListEdit:()=>false,renderCombinedBackgroundBatch(){},renderCombinedPokemonSummary(){draws++;},
    editorBackgroundOptions(){choices++;return{active:true,choices:[]};},
    backgroundChoiceValue:choice=>choice.id,BACKGROUND_ROLLOUT:{enabled:true},
    escHtml:String,escAttr:String,
    openCombinedEditor(key){
      assert.equal(key,row.key);
      context._modalActiveId='combined-editor-modal';
      context.combinedEditor={
        entries:[row],owner:'Trainer',uid:'one',sessionGeneration:1,
        backgroundBatch:false,backgroundSelection:[],baseVersion:context.recovery.version([row])
      };
      field('combined-name').value=row.name;
      field('combined-background').value='';
      field('combined-name-field').hidden=true;
    }
  };
  const code=section('function refreshCombinedBackgroundChoices(','// The batch picker belongs')+
    section('function refreshCombinedShinyAvailability(','function renderWantContext(')+
    section('function refreshCombinedSize(','// These signed-in editor styles')+
    section('const draftRecovery=(()=>','function openModal(id,options={})');
  vm.runInNewContext(code+';globalThis.recovery=draftRecovery;',context);
  const recovery=context.recovery;
  recovery.start();
  context.openCombinedEditor(row.key);
  recovery.opened('combined-editor-modal',{useParentStep:true});
  field('combined-note').value='My paused note';
  field('combined-xxs').checked=true;
  field('combined-priority').value='M';
  field('combined-preferences').open=true;
  recovery.closing('combined-editor-modal',{preserveDraft:true});
  context._modalActiveId=null;
  context.combinedEditor=null;
  field('combined-note').value='';
  field('combined-xxs').checked=false;
  field('combined-preferences').open=false;
  const resume=field('resume-drafts').children[0].children[1];
  await resume.onclick();
  assert.equal(field('combined-note').value,'My paused note');
  assert.equal(field('combined-xxs').checked,true);
  assert.equal(field('combined-priority').value,'M');
  assert.equal(field('combined-preferences').open,true);
  assert.equal(field('combined-close').focused,true);
  const resumed={choices,draws};
  assert.ok(resumed.choices>0);
  const restored=recovery.editorState();
  recovery.restoreWantFields(restored);
  assert.equal(choices-resumed.choices,resumed.choices);
  assert.equal(draws-resumed.draws,resumed.draws+1,
    'Only the plain resume skips the final unchanged background preview');
  const fullDraws=draws-resumed.draws;
  for(const change of [{background:'selected'}, {batch:true}, {selection:['selected']}]){
    const previous=draws;
    recovery.restoreWantFields({...restored,...change},true);
    assert.equal(draws-previous,fullDraws);
  }
});
