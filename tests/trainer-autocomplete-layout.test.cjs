const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');

const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(path.join(__dirname,'..'));

test('trainer suggestions are anchored to the combobox above surrounding content',()=>{
  assert.match(html,/class="[^"]*\btrainer-combobox\b[^"]*">[\s\S]*id="find-trainer-input"[\s\S]*id="find-trainer-suggestions"/);
  assert.match(html,/\.trainer-combobox\{position:relative;flex:1;min-width:0\}/);
  assert.match(html,/\.trainer-suggestions\{position:absolute;z-index:340/);
  assert.match(html,/\.trainer-search-shell\.suggestions-open\{z-index:330\}/);
  assert.match(html,/overscroll-behavior:contain/);
});

test('mobile dropdown uses visual viewport, supports upward placement, and keeps large touch targets',()=>{
  assert.match(html,/window\.visualViewport/);
  assert.match(html,/spaceBelow<176&&spaceAbove>spaceBelow/);
  assert.match(html,/box\.dataset\.placement=above\?'above':'below'/);
  assert.match(html,/trainer-suggestions\[data-placement="above"\]/);
  assert.match(html,/\.trainer-suggestion\{min-height:48px;font-size:14px\}/);
  // The selected row moves inside the menu. Scrolling the document instead
  // can move the field behind fixed navigation on a short viewport.
  const selection=html.slice(html.indexOf('function revealSelectedSuggestion'),html.indexOf('function positionSuggestionBox'));
  const reveal=require('node:vm').runInNewContext('('+selection+')');
  function moved(top){
    const menu={
      clientTop:1,clientHeight:116,scrollTop:232,getBoundingClientRect:()=>({top:100}),
      querySelector(selector){
        assert.equal(selector,'[aria-selected="true"]');
        return top==null?null:{getBoundingClientRect:()=>({top,bottom:top+58})};
      }
    };
    reveal(menu);
    return menu.scrollTop;
  }
  assert.equal(moved(-131),0,'the first match is visible after refocus');
  assert.equal(moved(217),290,'reveal the next match below the viewport');
  assert.equal(moved(120),232,'a visible result does not move');
  assert.equal(moved(null),232,'no selection');
  for(const handler of ['trainerSearchKeydown','favoriteBrowseKeydown']){
    const body=html.split('function '+handler+'(')[1].split('\n}')[0];
    assert.match(body,/revealSelectedSuggestion\(box\)/);
    assert.doesNotMatch(body,/scrollIntoView/);
  }
});

test('combobox semantics and keyboard/touch selection remain intact',()=>{
  assert.match(html,/role="combobox" aria-autocomplete="list"/);
  assert.match(html,/role="listbox"/);
  assert.match(html,/role="option"/);
  assert.match(html,/event\.key==='ArrowDown'\|\|event\.key==='ArrowUp'/);
  assert.match(html,/event\.key==='Enter'/);
  assert.match(html,/event\.key==='Escape'/);
  assert.match(html,/onclick="selectTrainerSuggestion\(\$\{index\}\)"/);
});
