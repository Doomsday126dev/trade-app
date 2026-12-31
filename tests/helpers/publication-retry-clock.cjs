'use strict';

function retryClock(){
  let current=0,nextId=1;
  const timers=new Map();
  // A finite number of Promise turns can miss callbacks that enqueue another timer.
  // Complete the microtask queue before selecting the next deadline.
  const turn=()=>new Promise(setImmediate);
  const now=()=>current;
  const setTimeout=(fn,delay)=>{
    const id=nextId++;
    timers.set(id,{fn,due:current+Number(delay||0)});
    return id;
  };
  const clearTimeout=id=>timers.delete(id);
  async function advance(ms){
    await turn();
    const target=current+ms;
    let steps=0;
    while(true){
      const next=[...timers].filter(([,entry])=>entry.due<=target).sort((a,b)=>a[1].due-b[1].due||a[0]-b[0])[0];
      if(!next)break;
      if(++steps>1000)throw Error('timer loop');
      const [id,{fn,due}]=next;
      timers.delete(id);
      current=due;
      fn();
      await turn();
    }
    current=target;
    await turn();
  }
  return {now,advance,timers:{setTimeout,clearTimeout,Date:class extends Date{static now(){return current;}}}};
}

module.exports={retryClock};
