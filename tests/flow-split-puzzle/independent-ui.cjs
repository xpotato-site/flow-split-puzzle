const assert=require('node:assert/strict');
const test=require('./portable-browser.cjs');
const root=process.argv[2]||require('node:path').resolve(__dirname,'../../dist/flow-split-puzzle');
test(root,async page=>{
 const check=page.locator('#check'), feedback=page.getByRole('status');
 const press=key=>page.keyboard.press(key);
 async function tabTo(loc){
  for(let i=0;i<36;i++){
   if(await loc.evaluate(el=>el===document.activeElement))return;
   await press('Tab');
  }
  assert.fail('unreachable from keyboard: '+await loc.evaluate(el=>el.outerHTML.slice(0,100)));
 }
 async function invoke(loc){await tabTo(loc);await press('Enter');}
 const next=page.locator('#next'), pressure=page.locator('#pressure'), total=page.locator('#total');
 const branchFlows=async()=>[await page.locator('#left-flow').innerText(),await page.locator('#right-flow').innerText()];
 const jump=async stage=>invoke(page.locator('[data-stage="'+stage+'"]'));
 async function choose(branch,value){
  const side=branch===0?'left':'right';
  const group=page.locator('input[type=radio][name="'+side+'"]');
  const rows=await group.evaluateAll(elements=>elements.map(el=>[el.value,Boolean(el.labels?.length)]));
  assert.ok(rows.every(r=>r[1]),'a native label is missing');
  const options=rows.map(r=>r[0]), index=options.indexOf(String(value));
  assert.ok(index>=0);
  const current=page.locator('input[type=radio][name="'+side+'"]:checked');
  const from=options.indexOf(await current.inputValue());
  if(from!==index){
   await tabTo(current);
   for(let i=0;i<Math.abs(index-from);i++)await press(index>from?'ArrowRight':'ArrowLeft');
  }
  assert.equal(await current.inputValue(),String(value));
 }
 assert.equal(await feedback.getAttribute('aria-live'),'polite');
 const checkBounds=await check.boundingBox();assert.ok(checkBounds.width>=44&&checkBounds.height>=44);
 assert.match(await page.locator('#condition').innerText(),/差圧.*固定|固定.*差圧/);
 assert.equal(await pressure.innerText(),'12');
 await invoke(check);
 assert.equal(await next.isVisible(),false);
 await choose(1,6);
 assert.deepEqual(await branchFlows(),['4','2']);
 await invoke(check);
 assert.equal(await next.isVisible(),true);
 await invoke(next);
 await choose(0,6);await choose(1,12);
 assert.deepEqual(await branchFlows(),['2','1']);
 assert.equal(await total.innerText(),'3');
 await invoke(check);
 assert.equal(await next.isVisible(),false);
 await choose(0,2);await choose(1,4);
 assert.equal(await total.innerText(),'9');
 await invoke(check);
 assert.equal(await next.isVisible(),true);
 await invoke(next);
 assert.match(await page.locator('#condition').innerText(),/全流量.*固定|固定.*全流量/);
 assert.match(await page.locator('#pressure-kind').innerText(),/計算|結果/);
 assert.match(await page.locator('#total-kind').innerText(),/固定/);
 const accepted=[];
 for(const [left,right,p] of [[2,4,8],[3,6,12],[6,12,24]]){
  await choose(0,left);await choose(1,right);
  assert.equal(await feedback.innerText(),'','previous result must clear during edit');
  assert.deepEqual(await branchFlows(),['4','2']);
  assert.equal(await total.innerText(),'6');assert.equal(await pressure.innerText(),String(p));
  await invoke(check);assert.match(await feedback.innerText(),/正解|達成|クリア|一致/);
  accepted.push({left,right,pressure:p});
 }
 await jump(1); assert.equal(await pressure.innerText(),'12');
 await page.reload();
 assert.equal(await page.locator('[data-stage="1"]').getAttribute('aria-current'),'step');
 return {keyboard:true,accepted,stage2RatioOnlyRejected:true};
}).catch(e=>{console.error(e.stack);process.exitCode=1;});