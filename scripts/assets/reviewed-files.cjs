'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');

// All generators must finish qualification before handing off their outputs.
// These paths come from the local compilers, never an upstream filename.
function reviewedFiles(root,outputs,{check=false,io=fs}={}){
 const base=io.realpathSync(root),seen=new Set(),pending=[];
 for(const [name,bytes] of outputs){
  const target=path.resolve(base,name);
  if(!target.startsWith(base+path.sep)||seen.has(target))throw Error('Invalid or duplicate generated file: '+name);
  seen.add(target);
  let parent=path.dirname(target);
  while(!io.existsSync(parent))parent=path.dirname(parent);
  if(io.realpathSync(parent)!==parent)throw Error('Unexpected output directory: '+name);
  const before=io.lstatSync(target,{throwIfNoEntry:false});
  if(before&&!before.isFile())throw Error('Non-regular generated file: '+name);
  const data=Buffer.from(bytes);
  if(before&&io.readFileSync(target).equals(data))continue;
  if(check)throw Error('generated-output-differs: '+name);
  pending.push({name,target,data,before});
 }
 if(!pending.length)return [];
 const id=randomUUID();
 const backups=new Set(),staged=new Set(),applied=[];
 try{
  for(const file of pending){
   const dir=path.dirname(file.target);
   io.mkdirSync(dir,{recursive:true});
   if(io.realpathSync(dir)!==dir)throw Error('Unexpected output directory: '+file.name);
   file.temp=file.target+'.'+id+'.pending';
   staged.add(file.temp);
   io.writeFileSync(file.temp,file.data,{flag:'wx',flush:true});
   if(!io.readFileSync(file.temp).equals(file.data))throw Error('Staging verification failed: '+file.name);
   if(file.before){
    file.backup=file.target+'.'+id+'.previous';
    io.linkSync(file.target,file.backup);
    backups.add(file.backup);
   }
  }
  for(const file of pending){
   const current=io.lstatSync(file.target,{throwIfNoEntry:false});
   if(current?.ino!==file.before?.ino||current?.mtimeMs!==file.before?.mtimeMs)
    throw Error('Output changed during generation: '+file.name);
   io.renameSync(file.temp,file.target);
   staged.delete(file.temp);
   applied.push(file);
  }
  return pending.map(file=>file.name);
 }catch(error){
  const failures=[];
  for(const file of applied.reverse()){
   try{
    if(file.backup){
     backups.delete(file.backup); // Leave the previous copy for recovery if rename fails.
     io.renameSync(file.backup,file.target);
    }else io.unlinkSync(file.target);
   }catch(rollback){failures.push(rollback);}
  }
  if(failures.length)throw new AggregateError([error,...failures],'Local rollback incomplete. Restore the .previous copies before retrying.');
  throw error;
 }finally{
  for(const file of [...staged,...backups])if(io.existsSync(file))io.unlinkSync(file);
 }
}

module.exports={reviewedFiles};
