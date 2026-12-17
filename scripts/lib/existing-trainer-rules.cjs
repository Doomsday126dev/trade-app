'use strict';
// The linking window changes exactly three write permissions. Keep every
// existing read, identity fence, validation, index and owner check intact.
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const baseline='d6004fb40c25fea92da61f611764f4f84298ba519f153d88160e1b2488b10c5b';
function existingTrainerRules(){
  const bytes=readFileSync(path.resolve(__dirname,'../../tests/firebase/database.rules.background-current.json'));
  if(createHash('sha256').update(bytes).digest('hex')!==baseline)throw Error('Reconcile the database rules before preparing the linking window');
  const tree=JSON.parse(bytes),r=tree.rules;
  function restrict(node,condition){
    if(typeof node?.['.write']!=='string')throw Error('Unexpected write rule');
    node['.write']='('+condition+') && ('+node['.write']+')';
  }
  restrict(r.users.$username,'data.exists()');
  // Allow repair of a missing directory entry for an existing trainer.
  restrict(r.loginDirectory.$username,"!newData.exists() || root.child('users').child($username).exists()");
  // Keep existing requests on file. A moderator can still decline one.
  restrict(r.requests.$id,"data.exists() && (!newData.exists() || newData.child('status').val() !== 'approved')");
  return tree;
}
module.exports={existingTrainerRules};
if(require.main===module)process.stdout.write(JSON.stringify(existingTrainerRules(),null,2)+'\n');
