import {createClueLoopWorkerTransport} from './transport.mjs';
import {createClueLoopController} from './shared/controller.mjs';
import {mountClueLoop} from './shared/view.mjs';
import {openIndexedPracticeCAS} from './shared/indexeddb-cas.mjs';

const params=new URL(location.href).searchParams;
const level=['beginner','easy'].includes(params.get('level'))?params.get('level'):'beginner';
const slot=['one','two','race'].includes(params.get('slot'))?params.get('slot'):'one';
const identity={recipeVersion:1,difficulty:level,seed:level==='beginner'?'931':'18446744073709551615'};
const scope={product:'puzzall-clue-loop-proof',slot,occurrence:'clue-loop-proof-v1:'+level};
const status=document.getElementById('load-status'),root=document.getElementById('fixture');
const select=document.getElementById('level');select.value=level;
document.getElementById('level-form').addEventListener('submit',event=>{
  event.preventDefault();
  const next=new URL(location.href);next.searchParams.set('level',select.value);
  next.searchParams.delete('lost');location.assign(next);
});

let transport,storage;
try{
  transport=createClueLoopWorkerTransport();
  await transport.ready;
  storage=await openIndexedPracticeCAS({databaseName:'puzzall-clue-loop-proof-v1',scope,identity});
  // Deliberate test-only fault mode: after a real IndexedDB acknowledgment,
  // simulate losing it before the controller receives it. No alternate writes.
  let lose=params.has('lost');
  const controller=createClueLoopController({identity,occurrence:scope.occurrence,history:storage.history,
    request:text=>transport.request(text),commit:async args=>{
      const ack=await storage.commit(args);
      if(ack&&lose){lose=false;throw Error('Lost acknowledgment after real practice write.');}
      return ack;
    }});
  const view=mountClueLoop({root,controller});
  await view.ready;
  if(!controller.current)throw Error('Cannot open isolated practice history.');
  status.textContent='Shared WASM worker ready.';
}catch{
  transport?.close();storage?.close();
  status.textContent='Fixture unavailable. Reload authoritative progress.';
}
window.addEventListener('pagehide',()=>{transport?.close();storage?.close();},{once:true});
