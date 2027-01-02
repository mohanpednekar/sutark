// Dedicated module worker. No C/HTTP puzzle service or JS mechanics fallback.
import {init} from './engine/index.js';

const encoder=new TextEncoder(),maxRequest=32768,maxResponse=65536;
const keys=(v,expected)=>v&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k));
let lastId=0,failed=false;
const fatal=()=>{
  if(failed)return;
  failed=true;self.postMessage({kind:'fatal'});self.close();
};
self.addEventListener('messageerror',fatal);
try{
  const response=await fetch(new URL('./engine/ClueLoopProof.wasm',import.meta.url));
  if(!response.ok)throw Error('Missing fixture WASM');
  const {exports:api}=await init({module:Promise.resolve(response),getImports:()=>({})});
  if(typeof api.clueLoopWireRequest!=='function')throw Error('Missing BridgeJS export');
  self.addEventListener('message',event=>{
    if(failed)return;
    const message=event.data;
    if(!keys(message,['kind','requestId','text'])||message.kind!=='request'||
       !Number.isSafeInteger(message.requestId)||message.requestId!==lastId+1||
       typeof message.text!=='string'||encoder.encode(message.text).length>maxRequest){
      fatal();return;
    }
    lastId=message.requestId;
    try{
      const text=api.clueLoopWireRequest(message.text);
      if(typeof text!=='string'||encoder.encode(text).length>maxResponse)throw Error('Invalid worker reply');
      self.postMessage({kind:'response',requestId:lastId,text});
    }catch{fatal();}
  });
  self.postMessage({kind:'ready'});
}catch{fatal();}
