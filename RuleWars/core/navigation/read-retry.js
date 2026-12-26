// Mutations have their own receipt recovery. Only coalesced reads may retry.
const recoverable=new Set([502,503,504]);
export async function readWithRetry(read, isCurrent) {
 try{return await read();}
 catch(error){
  if(!recoverable.has(error.status)||!isCurrent()||!navigator.onLine)throw error;
  await new Promise(resolve=>setTimeout(resolve,240));
  if(!isCurrent()||!navigator.onLine)throw error;
  return read();
 }
}
