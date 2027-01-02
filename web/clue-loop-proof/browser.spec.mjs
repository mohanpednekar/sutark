import {expect,test} from '@playwright/test';

const origin='http://127.0.0.1:4173',path='/clue-loop-proof/';
const databaseName='puzzall-clue-loop-proof-v1',product='puzzall-clue-loop-proof';
const occurrence='clue-loop-proof-v1:beginner';
const current=page=>page.locator('.pc-loop-current');
const status=page=>page.getByRole('status');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
async function ready(page){await expect(page.locator('.pc-loop')).toHaveAttribute('aria-busy','false');}
async function click(page,name){await button(page,name).tap();await ready(page);}
async function disabled(page){
  for(const name of ['Select','Exclude','Clear','Undo','Restart'])await expect(button(page,name)).toBeDisabled();
}
function restrictNetwork(context){
  const unexpected=[];
  const setup=context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===origin&&(url.pathname.startsWith(path)||url.pathname==='/favicon.ico'))return route.continue();
    unexpected.push(url.origin+url.pathname);return route.abort();
  });
  return {unexpected,setup};
}
async function open(page,suffix='',navigate=null){
  const workerEvent=page.waitForEvent('worker',{predicate:w=>new URL(w.url()).pathname===path+'worker.mjs'});
  if(navigate)await navigate();else await page.goto(path+suffix);
  const worker=await workerEvent;
  await expect(page.locator('#load-status')).toHaveText('Shared WASM worker ready.');
  await ready(page);
  // Read-only execution evidence. No worker calls are used to perform
  // player actions or inspect hidden board answers.
  expect(await worker.evaluate(()=>self instanceof DedicatedWorkerGlobalScope)).toBe(true);
  await expect.poll(()=>worker.evaluate(()=>performance.getEntriesByType('resource').some(
    r=>new URL(r.name).pathname.endsWith('/engine/ClueLoopProof.wasm')))).toBe(true);
  return worker;
}
async function observe(page,slot='one'){
  // Independent read-only verification of the actual committed record.
  return page.evaluate(({databaseName,product,slot,occurrence})=>new Promise((resolve,reject)=>{
    const request=indexedDB.open(databaseName,1);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('records','readonly');
      const get=tx.objectStore('records').get([product,slot,occurrence]);
      tx.oncomplete=()=>{db.close();resolve(get.result??null);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  }),{databaseName,product,slot,occurrence});
}

test('actual browser WASM worker: visible 320/324px controls, both bands and reload',async({browser})=>{
  for(const width of [320,324]){
    const context=await browser.newContext({baseURL:origin,viewport:{width,height:740},hasTouch:true,serviceWorkers:'block'});
    const {unexpected,setup}=restrictNetwork(context);await setup;
    try{
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await open(page);
      const initial=await current(page).textContent();
      expect(initial).toMatch(/Unmarked/);
      expect(await page.locator('.pc-loop-board').evaluate(e=>e.getBoundingClientRect().width)).toBe(width-16);
      const edge=button(page,initial);
      await expect(edge).toHaveCount(width===324?1:0);
      if(width===324){
        await edge.tap();await ready(page);
        await expect(edge).toHaveAttribute('aria-pressed','true');
        await edge.focus();await page.keyboard.press('ArrowRight');await ready(page);
        await expect(page.locator('.pc-loop-edge[aria-pressed="true"]')).not.toHaveAttribute('aria-label',initial);
        await edge.tap();await ready(page);
        expect(await page.evaluate(()=>{
          const rects=Array.from(document.querySelectorAll('.pc-loop-edge'),b=>b.getBoundingClientRect());
          return rects.length===24&&rects.every((a,i)=>a.width>=44&&a.height>=44&&rects.slice(i+1).every(b=>
            Math.min(a.right,b.right)-Math.max(a.left,b.left)<=0.05 || Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=0.05));
        })).toBe(true);
      }else{
        await click(page,'Next edge');await expect(current(page)).not.toHaveText(initial);
        await click(page,'Previous edge');await expect(current(page)).toHaveText(initial);
      }
      await button(page,'Select').focus();await page.keyboard.press('Space');await ready(page);
      await expect(current(page)).toHaveText(initial.replace('Unmarked','Selected'));
      await click(page,'Exclude');await expect(current(page)).toHaveText(initial.replace('Unmarked','Excluded'));
      await click(page,'Clear');await expect(current(page)).toHaveText(initial);
      await click(page,'Undo');await expect(current(page)).toHaveText(initial.replace('Unmarked','Excluded'));
      await open(page);await expect(current(page)).toHaveText(initial.replace('Unmarked','Excluded'));
      await click(page,'Restart');await expect(current(page)).toHaveText(initial);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      expect(await page.evaluate(()=>Array.from(document.querySelectorAll('.pc-loop-controls button')).every(b=>{
        const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44;
      }))).toBe(true);
      // Choose the other real calibrated band through the visible form.
      await page.getByLabel('Level').selectOption('easy');
      await open(page,'',()=>button(page,'Open puzzle').tap());
      await expect(page).toHaveURL(/level=easy/);
      const easy=await current(page).textContent();expect(easy).toMatch(/Unmarked/);
      await click(page,'Select');await expect(current(page)).toHaveText(easy.replace('Unmarked','Selected'));
      expect(unexpected).toEqual([]);expect(errors).toEqual([]);
    }finally{await context.close();}
  }
});

test('actual browser WASM worker and IndexedDB: normal same-origin tabs, ABA, lost ack and concurrent winner',async({browser})=>{
  const context=await browser.newContext({baseURL:origin,viewport:{width:420,height:850},hasTouch:true,serviceWorkers:'block'});
  const {unexpected,setup}=restrictNetwork(context);await setup;
  try{
    const a=await context.newPage(),b=await context.newPage(),errors=[];
    for(const page of [a,b])page.on('pageerror',e=>errors.push(e.message));
    await Promise.all([open(a),open(b)]);
    const empty=await current(a).textContent();expect(empty).toMatch(/Unmarked/);
    await expect(current(b)).toHaveText(empty);expect(await observe(a)).toBeNull();
    await click(a,'Select');
    const first=await observe(a);expect(first.revision).toBe('1');expect(JSON.parse(first.history)).toHaveLength(1);
    await click(a,'Undo');
    const second=await observe(a);expect(second.revision).toBe('2');expect(second.generation).toBe(first.generation);
    expect(JSON.parse(second.history)).toEqual([]);await expect(current(a)).toHaveText(empty);

    // Same history, stale revision. B's normal visible move cannot write.
    await click(b,'Select');await expect(status(b)).toHaveText(/progress changed elsewhere/i);
    await disabled(b);expect(await observe(b)).toEqual(second);
    await open(b);await expect(current(b)).toHaveText(empty);
    await click(b,'Select');
    const third=await observe(b);expect(third.revision).toBe('3');expect(third.generation).toBe(second.generation);
    await click(a,'Select');await expect(status(a)).toHaveText(/progress changed elsewhere/i);
    await disabled(a);expect(await observe(a)).toEqual(third);

    // Test-only lost response AFTER a real committed IndexedDB write.
    await open(b,'?lost=1');const selected=await current(b).textContent();expect(selected).toMatch(/Selected/);
    await click(b,'Exclude');await expect(status(b)).toHaveText(/Save outcome unknown/);await disabled(b);
    await expect(current(b)).toHaveText(selected);
    const fourth=await observe(b);expect(fourth.revision).toBe('4');
    expect(fourth.generation).toBe(third.generation);expect(JSON.parse(fourth.history).at(-1)[1]).toBe(1);
    await open(b);await expect(current(b)).toHaveText(/Excluded/);
    await click(b,'Undo');
    const fifth=await observe(b);expect(fifth.revision).toBe('5');expect(fifth.generation).toBe(fourth.generation);
    await expect(current(b)).toHaveText(/Selected/);

    const other=await context.newPage();await open(other,'?slot=two');
    await expect(current(other)).toHaveText(/Unmarked/);expect(await observe(other,'two')).toBeNull();
    await click(other,'Select');expect((await observe(other,'two')).revision).toBe('1');
    expect(await observe(b)).toEqual(fifth);

    const raceA=await context.newPage(),raceB=await context.newPage();
    for(const page of [raceA,raceB])page.on('pageerror',e=>errors.push(e.message));
    await Promise.all([open(raceA,'?slot=race'),open(raceB,'?slot=race')]);
    expect(await observe(raceA,'race')).toBeNull();
    await Promise.all([click(raceA,'Select'),click(raceB,'Exclude')]);
    const statuses=await Promise.all([status(raceA).textContent(),status(raceB).textContent()]);
    expect(statuses.filter(s=>/progress changed elsewhere/i.test(s))).toHaveLength(1);
    await disabled(/progress changed elsewhere/i.test(statuses[0])?raceA:raceB);
    const winner=await observe(raceA,'race');expect(winner.revision).toBe('1');
    expect(JSON.parse(winner.history)).toHaveLength(1);
    await Promise.all([open(raceA,'?slot=race'),open(raceB,'?slot=race')]);
    await expect(current(raceA)).toHaveText(JSON.parse(winner.history)[0][1]===2?/Selected/:/Excluded/);
    expect(await current(raceA).textContent()).toBe(await current(raceB).textContent());
    expect(await observe(raceB,'race')).toEqual(winner);
    expect(unexpected).toEqual([]);expect(errors).toEqual([]);
  }finally{await context.close();}
});

// Independent worker protocol check, not gameplay or a hidden player action.
test('worker raw request IDs and UTF-8 bounds fail closed',async({page})=>{
  const {unexpected,setup}=restrictNetwork(page.context());await setup;
  await open(page);
  const result=await page.evaluate(async()=>{
    async function probe(outOfOrder,oversize=false){
      const worker=new Worker(new URL('./worker.mjs',location.href),{type:'module'});
      let timer;
      const next=()=>new Promise((resolve,reject)=>{
        const listener=event=>{clearTimeout(timer);resolve(event.data);};
        worker.addEventListener('message',listener,{once:true});
        timer=setTimeout(()=>{worker.removeEventListener('message',listener);reject(Error('Worker protocol timed out'));},15000);
      });
      try{
        const ready=await next();
        const text=oversize?'é'.repeat(16385):JSON.stringify({family:'clueLoopFence',schemaVersion:1,operation:'capabilities'});
        if(oversize&&(text.length!==16385||new TextEncoder().encode(text).length!==32770))throw Error('Incorrect multibyte probe');
        const reply=next();worker.postMessage({kind:'request',requestId:outOfOrder?2:1,text});
        const first=await reply;
        if(outOfOrder||oversize)return {ready,first};
        const duplicate=next();worker.postMessage({kind:'request',requestId:1,text});
        return {ready,first,duplicate:await duplicate};
      }finally{clearTimeout(timer);worker.terminate();}
    }
    return {normal:await probe(false),wrong:await probe(true),oversize:await probe(false,true)};
  });
  expect(result.normal.ready).toEqual({kind:'ready'});
  expect(result.normal.first).toMatchObject({kind:'response',requestId:1});
  const wire=JSON.parse(result.normal.first.text);
  expect(wire).toMatchObject({family:'clueLoopFence',schemaVersion:1,maximumRequestBytes:32768});
  expect(result.normal.duplicate).toEqual({kind:'fatal'});
  expect(result.wrong).toEqual({ready:{kind:'ready'},first:{kind:'fatal'}});
  expect(result.oversize).toEqual({ready:{kind:'ready'},first:{kind:'fatal'}});
  expect(unexpected).toEqual([]);
});
