// One actual dedicated worker, one outstanding raw request, no alternate
// transport. A protocol mismatch/timeout terminates the worker; never retry
// or hand accepted state to another engine behind the controller's back.
const encoder=new TextEncoder(),maxRequest=32768,maxResponse=65536;
const keys=(v,expected)=>v&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k));
export function createClueLoopWorkerTransport(){
  const worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
  let nextId=0,opened=false,closed=false,pending=null,resolveReady,rejectReady;
  const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  const fail=()=>{
    if(closed)return;
    closed=true;clearTimeout(startupTimer);worker.terminate();
    const error=Error('Clue Loop worker unavailable.');
    if(!opened)rejectReady(error);
    if(pending){clearTimeout(pending.timer);pending.reject(error);pending=null;}
  };
  const startupTimer=setTimeout(fail,20000);
  worker.addEventListener('error',fail);
  worker.addEventListener('messageerror',fail);
  worker.addEventListener('message',event=>{
    if(closed)return;
    const message=event.data;
    if(!opened&&keys(message,['kind'])&&message.kind==='ready'){
      opened=true;clearTimeout(startupTimer);resolveReady();return;
    }
    if(!opened||!pending||!keys(message,['kind','requestId','text'])||
       message.kind!=='response'||message.requestId!==pending.id||
       typeof message.text!=='string'||encoder.encode(message.text).length>maxResponse){
      fail();return;
    }
    const acknowledged=pending;pending=null;clearTimeout(acknowledged.timer);
    acknowledged.resolve(message.text);
  });
  return Object.freeze({
    ready,
    async request(text){
      await ready;
      if(closed||pending||typeof text!=='string'||encoder.encode(text).length>maxRequest||
         nextId>=Number.MAX_SAFE_INTEGER)throw Error('Invalid Clue Loop worker request.');
      const requestId=++nextId;
      return new Promise((resolve,reject)=>{
        pending={id:requestId,resolve,reject,timer:setTimeout(fail,15000)};
        try{worker.postMessage({kind:'request',requestId,text});}
        catch{fail();}
      });
    },
    close:fail
  });
}
