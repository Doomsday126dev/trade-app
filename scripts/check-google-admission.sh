#!/usr/bin/env bash
# Isolated Auth + RTDB demo only. No deploy config, project credentials or retained rules.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
unset FIREBASE_TOKEN GOOGLE_APPLICATION_CREDENTIALS FIREBASE_CONFIG GCLOUD_PROJECT
export CI=1 FIREBASE_CLI_DISABLE_UPDATE_CHECK=1 APRI_ADMISSION_FIXTURE=1
tmp="$(mktemp -d "/tmp/apri-join.XXXXXXXX")"
trap 'rm -f "$tmp/firebase.json" "$tmp/database.rules.json"; rmdir "$tmp"' EXIT
node - "$tmp" <<'NODE'
const fs=require('node:fs'),root=process.argv[2];
const tree=require('./scripts/lib/google-admission-rules.cjs').generate();
fs.writeFileSync(root+'/database.rules.json',JSON.stringify(tree,null,2));
fs.writeFileSync(root+'/firebase.json',JSON.stringify({
  database:{rules:'database.rules.json'},
  emulators:{auth:{host:'127.0.0.1',port:9498},database:{host:'127.0.0.1',port:9497},ui:{enabled:false},singleProjectMode:true}
}));
NODE
checks='node --test tests/firebase/google-admission-rules.test.cjs'
if [[ $# == 1 && $1 == --browser ]]; then
  checks="$checks && node --test tests/firebase/google-admission-browser.test.cjs"
elif [[ $# != 0 ]]; then
  echo 'Usage: bash scripts/check-google-admission.sh [--browser]' >&2
  exit 2
fi
firebase emulators:exec --only auth,database --project demo-apri-membership --config "$tmp/firebase.json" "$checks"
