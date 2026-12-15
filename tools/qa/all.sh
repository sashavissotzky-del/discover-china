#!/bin/bash
# Full QA: build, make sure the local server is up, then run every check. Usage: bash tools/qa/all.sh
cd "$(dirname "$0")/../.." || exit 1
npm run build 2>&1 | tail -1 || exit 1
curl -s -o /dev/null localhost:4321/he/ || { (nohup npx serve dist -l 4321 >/tmp/serve.log 2>&1 &); sleep 3; }
mkdir -p /tmp/shots
fail=0
for f in t10 t3 hcard allmaps wint wx grid intro rcards home raft nav bkgroups prep bkprotect bktap w360 hometrip bkdetails dbd; do
  echo "== $f"; timeout 400 node tools/qa/$f.cjs >/tmp/shots/qa_$f.log 2>&1 || { fail=1; echo "FAILED (see /tmp/shots/qa_$f.log)"; }
  tail -2 /tmp/shots/qa_$f.log
done
echo "== bookcheck"; node tools/qa/bookcheck.mjs || fail=1
echo "== links"; node tools/qa/links.mjs || fail=1
[ $fail = 0 ] && echo "ALL PASSED" || echo "SOME CHECKS FAILED"
exit $fail
