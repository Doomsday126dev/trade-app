#!/usr/bin/env bash
# Local, non-publishing release gate. All writes below go to demo emulators.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
unset APRI_ADMISSION_FIXTURE FIREBASE_TOKEN GOOGLE_APPLICATION_CREDENTIALS FIREBASE_CONFIG GCLOUD_PROJECT
export CI=1 FIREBASE_CLI_DISABLE_UPDATE_CHECK=1
tmp="$(mktemp -d "/tmp/apri-link.XXXXXXXX")"
trap 'rm -f "$tmp/firebase.json" "$tmp/database.rules.json"; rmdir "$tmp"' EXIT
node scripts/lib/existing-trainer-rules.cjs > "$tmp/database.rules.json"
printf '%s\n' '{"database":{"rules":"database.rules.json"},"emulators":{"auth":{"host":"127.0.0.1","port":9498},"database":{"host":"127.0.0.1","port":9497},"ui":{"enabled":false},"singleProjectMode":true}}' > "$tmp/firebase.json"
checks='node --test tests/firebase/existing-trainer-rules.test.cjs'
if [[ $# == 1 && $1 == --browser ]]; then
  export APRI_LINKING_WINDOW=1
  checks="$checks && node --test tests/firebase/existing-trainer-browser.test.cjs && node --test --test-name-pattern='PIN to Google keeps|disconnect needs confirmation|link requested while' tests/firebase/google-admission-browser.test.cjs"
elif [[ $# != 0 ]]; then
  echo 'Usage: bash scripts/check-existing-trainers.sh [--browser]' >&2
  exit 2
fi
firebase emulators:exec --only auth,database --project demo-apri-membership --config "$tmp/firebase.json" "$checks"
