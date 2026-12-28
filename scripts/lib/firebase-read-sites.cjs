'use strict';

const fs=require('node:fs');
const path=require('node:path');
const acorn=require('acorn');
const {createHash}=require('node:crypto');

function expressionKey(source){
  return JSON.stringify([...acorn.tokenizer(source,{ecmaVersion:'latest'})].map(token=>[token.type.label,token.value??null]));
}

function collectReadSites(root,{repository=false}={}){
  return scanReadSites(root,repository);
}

function createCliReadInventory(root){
  const app={};
  return {
    direct:()=>{app.source=null;return scanReadSites(root,false,app);},
    repository:()=>{
      try{return scanReadSites(root,true,app);}
      finally{app.source=app.reads=app.error=null;}
    }
  };
}

function scanReadSites(root,repository,app){
  const result=[];
  function inspect(source,file,lineOffset=0){
    const save=app&&file==='js/app/application.js';
    if(save&&repository&&typeof source==='string'&&app.source===source){
      if(app.error)throw new Error(app.error);
      result.push(...app.reads);
      return;
    }
    if(save&&!repository){app.reads=[];app.error=null;}
    // Acorn can skip an escaped newline in an invalid tagged-template escape.
    // Preserve its exact locations there, including diagnostic coordinates.
    const locations=!app||/\\[\r\n\u2028\u2029]/.test(source);
    const tree=acorn.parse(source,{ecmaVersion:'latest',sourceType:'module',locations});
    // Find coordinates only for matching reads when running the CLI.
    let lines=null;
    function locate(node){
      if(node.loc)return node.loc.start;
      if(!lines){
        lines=[0];
        const newline=new RegExp(acorn.lineBreak.source,'g');
        while(newline.exec(source))lines.push(newline.lastIndex);
      }
      let low=0,high=lines.length;
      while(low+1<high){
        const mid=(low+high)>>1;
        if(lines[mid]<=node.start)low=mid;
        else high=mid;
      }
      return {line:low+1,column:node.start-lines[low]};
    }
    // Only direct reads need a handler fingerprint. Hash each enclosing
    // declaration once, even when it contains several reads.
    const handlerHashes=new WeakMap();
    function hashHandler(declaration){
      if(!declaration)return '';
      if(!handlerHashes.has(declaration)){
        const key=expressionKey(source.slice(declaration.start,declaration.end));
        handlerHashes.set(declaration,createHash('sha256').update(key).digest('hex'));
      }
      return handlerHashes.get(declaration);
    }
    function visit(node,handler='<top-level>',declaration=null){
      if(!node||typeof node!=='object')return;
      if(node.type==='FunctionDeclaration'){
        handler=node.id?.name||handler;
        declaration=node;
      }
      if(!repository&&node.type==='CallExpression'&&node.callee.type==='Identifier'&&['get','onValue'].includes(node.callee.name)){
        const point=locate(node);
        result.push({file,line:point.line+lineOffset,column:point.column,handler,handlerHash:hashHandler(declaration),operation:node.callee.name,expression:source.slice(node.start,node.end)});
      }
      if((repository||save)&&node.type==='CallExpression'&&node.callee.type==='MemberExpression'&&node.callee.object.name==='client'){
        const method=node.callee.computed?node.callee.property.value:node.callee.property.name;
        if(node.callee.computed&&typeof method!=='string'){
          const error=`Dynamic client method requires review: ${file}:${locate(node).line}`;
          if(repository)throw new Error(error);
          app.error??=error;
        }
        if(['read','listen'].includes(method)){
          const point=locate(node);
          (repository?result:app.reads).push({file,line:point.line+lineOffset,column:point.column,handler,operation:method,expression:source.slice(node.start,node.end)});
        }
      }
      for(const key of Object.keys(node)){
        if(key==='loc'||key==='start'||key==='end')continue;
        const value=node[key];
        if(Array.isArray(value)){
          for(const child of value)visit(child,handler,declaration);
        }else if(value&&typeof value==='object')visit(value,handler,declaration);
      }
    }
    visit(tree);
    if(save&&!repository)app.source=source;
  }
  if(repository){
    function scan(directory){
      for(const entry of fs.readdirSync(path.join(root,directory),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
        const file=`${directory}/${entry.name}`;
        if(entry.isDirectory())scan(file);
        else if(entry.isFile()&&file.endsWith('.js'))inspect(fs.readFileSync(path.join(root,file),'utf8'),file);
      }
    }
    scan('js');return result;
  }
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)){
    const offset=html.slice(0,match.index+match[0].indexOf('>')+1).split('\n').length-1;
    inspect(match[1],'index.html',offset);
  }
  inspect(fs.readFileSync(path.join(root,'js/app/application.js'),'utf8'),'js/app/application.js');
  return result;
}

function reconcileReadSites(actual,reviewed,handlerHashes){
  const assert=require('node:assert/strict');
  assert.equal(actual.length,reviewed.length,'Direct Firebase read inventory changed; review every added/removed site');
  return actual.map((site,index)=>{
    const contract=reviewed[index];
    for(const field of ['file','handler','operation'])assert.equal(site[field],contract[field],`Read site ${index+1}: ${field} changed`);
    assert.equal(expressionKey(site.expression),expressionKey(contract.expression),`Read site ${index+1}: expression changed`);
    const reviewedHashes=handlerHashes[site.handler];
    const acceptedHashes=Array.isArray(reviewedHashes)?reviewedHashes:[reviewedHashes];
    assert.ok(acceptedHashes.includes(site.handlerHash),`Read handler ${site.handler}: path bindings or execution semantics changed`);
    return {...contract,...site};
  });
}

module.exports={createCliReadInventory,collectReadSites,expressionKey,reconcileReadSites};
