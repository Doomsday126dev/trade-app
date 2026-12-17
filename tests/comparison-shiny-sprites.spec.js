const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const {fixture}=require('./helpers/usability-fixture.cjs');

const cases=[
  ['Pikachu (Fossil)','m',false,'assets/sprites/go/pikachu-fossil-2026-default.png'],
  ['Pikachu (Fossil)','m',true,'assets/sprites/go/pikachu-fossil-2026-shiny.png'],
  ['Pikachu (Fossil)','f',false,'assets/sprites/go/pikachu-fossil-2026-female.png'],
  ['Pikachu (Fossil)','f',true,'assets/sprites/go/pikachu-fossil-2026-femaleshiny.png'],
  ["Pikachu (Professor Willow's Assistant)",'f',true,'assets/sprites/go/dittobase-25-pikachu-anniversary-2026-female-shiny.png'],
  ['Pikachu (Astronaut)','m',true,'assets/sprites/go/dittobase-25-pikachu-astronaut-shiny.png'],
  ['Pikachu (Astronaut)','f',true,null]
];

const unsupported={
  en:'Pikachu (Astronaut) won’t show an image because the saved gender doesn’t match this form.',
  de:'Pikachu (Astronaut): Kein Bild, da das gespeicherte Geschlecht nicht zu dieser Form passt.',
  es:'Pikachu (Astronaut): no se muestra la imagen porque el género guardado no corresponde a esta forma.',
  ja:'Pikachu (Astronaut)：保存済みの性別がこのすがたに対応していないため、画像を表示できません。'
};

test('comparison chips preserve exact normal, Shiny and gender art without substitutions',async({page})=>{
  await fixture(page);
  const render=locale=>page.evaluate(async({cases,locale})=>{
    if(locale!=='en')await changeInterfaceLocale(locale);
    const original=computeTradeMatchSummary;
    try{
      computeTradeMatchSummary=()=>({
        both:cases.map(([name,gender,shiny])=>({
          no:25,name,dn:name,gender,shiny,p:'H',mod:gender==='f'?'female':'male',type:'wishlist'
        })),
        onlyMine:[],onlyTheirs:[],availability:{wants:true}
      });
      const host=document.getElementById('comparison-sprite-regression')||document.createElement('section');
      host.id='comparison-sprite-regression';
      host.innerHTML=renderTradeMatchSummary('SyntheticPeer');
      document.body.append(host);
    }finally{computeTradeMatchSummary=original;}
  },{cases,locale});
  const chips=page.locator('#comparison-sprite-regression article.diff-match-chip');
  for(const [locale,label] of Object.entries(unsupported)){
    await render(locale);
    await expect(chips).toHaveCount(cases.length);
    const actual=[];
    for(let i=0;i<cases.length;i++){
      const chip=chips.nth(i),image=chip.locator('img');
      actual.push(await image.count()?await image.getAttribute('src'):null);
      if(cases[i][2]&&locale==='en')await expect(chip.locator('.diff-match-qualifiers')).toContainText('Shiny');
    }
    if(locale==='en'&&process.env.COMPARE_BASELINE){
      fs.writeFileSync(test.info().outputPath('comparison-shiny-140-observed.json'),JSON.stringify({cases,actual},null,2));
    }
    expect(actual).toEqual(cases.map(c=>c[3]));
    for(let i=0;i<cases.length;i++){
      const chip=chips.nth(i);
      if(cases[i][3]){
        expect(await chip.locator('img').evaluate(async img=>{
          img.loading='eager';await img.decode();return img.naturalWidth>32;
        })).toBe(true);
      }else{
        await expect(chip.locator('img')).toHaveCount(0);
        const placeholder=chip.locator('.pc-sprite-placeholder');
        await expect(placeholder).toHaveText('?');
        await expect(placeholder).toHaveAttribute('aria-label',label);
        await expect(placeholder).toHaveAccessibleName(label);
        await expect(placeholder).toHaveAttribute('title',label);
      }
    }
  }
});
