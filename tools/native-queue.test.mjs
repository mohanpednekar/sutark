import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
const root=new URL('../.github/workflows/',import.meta.url);
const workflow=name=>fs.readFileSync(new URL(name+'.yml',root),'utf8');
const direct=['testflight','native-validation','swift-review','screenshots'];
test('PR checks stay Linux-only and direct CodeQL never includes Swift',()=>{
  assert.doesNotMatch(workflow('ci'),/runs-on:.*(?:macos|xcode)/);
  const c=workflow('codeql');
  assert.match(c,/inputs\.swift-only && '\[\{"language":"swift"/);
  assert.doesNotMatch(c,/github\.event_name == 'schedule'|^  schedule:/m);
});
test('all native dispatch entrypoints have an exact Linux admission prerequisite',()=>{
  for(const name of direct){
    const w=workflow(name);
    assert.match(w,/^run-name: macq:\$\{\{ inputs\.queue_id \}\}/m);
    assert.match(w,/^  workflow_dispatch:/m);
    assert.doesNotMatch(w,/^  (pull_request|push|schedule|workflow_run):/m);
    const admissionPin=name==='native-validation'
      ? '44d97c70d265361d8777d3a5ec769bdf1d21ad29'
      : '9587ffd2899832e44c7748935378b3fcc6372eb5';
    assert.match(w,new RegExp('admission:\n    runs-on: ubuntu-latest[\\s\\S]*actions/mac-admission@'+admissionPin+'$','m'));
    assert.doesNotMatch(w,/uses: mohanpednekar\/\.github\/actions\/[^@\n]+@main/);
    assert.match(w,/attempt: \$\{\{ steps\.admit\.outputs\.attempt \}\}/);
    assert.match(w,/needs\.admission\.outputs\.attempt == format\('\{0\}', github\.run_attempt\)/);
    assert.match(w,/expected-sha: \$\{\{ inputs\.expected_sha \}\}/);
  }
  for(const [file,job] of [['testflight','preflight'],['native-validation','pin'],['swift-review','swift'],['screenshots','ios-screenshots']]){
    assert.match(workflow(file),new RegExp(job+':\\n(?:[^\\n]+\\n)?    needs: admission'));
  }
  const retired=workflow('testflight-conductor');
  assert.doesNotMatch(retired,/^  (push|schedule|workflow_run):|gh api|rerun-failed-jobs|runs-on:.*(?:macos|xcode)/m);
  assert.match(retired,/intentionally a no-op/);
});
test('fast Dev waits exact Linux checks only; candidate retains full native and Swift gates',()=>{
  const tf=workflow('testflight');
  assert.match(tf,/for workflow in ci\.yml codeql\.yml/);
  assert.match(tf,/native-tests:\n    needs: \[admission, preflight\]\n    if: .*needs\.preflight\.outputs\.ship == 'true' && !inputs\.internal_only/);
  assert.match(tf,/swift-codeql:\n[\s\S]*needs: \[admission, native-tests\][\s\S]*!inputs\.internal_only/);
  assert.match(tf,/inputs\.internal_only \|\| \(needs\.native-tests\.result == 'success' && needs\.swift-codeql\.result == 'success'\)/);
  assert.match(tf,/uses: mohanpednekar\/\.github\/\.github\/workflows\/ios-testflight\.yml@0f7d6c88359345c650ae740d55b10cb37fcf7911/);
  assert.match(tf,/pinned-sha: \$\{\{ inputs\.expected_sha \}\}/);
  assert.match(tf,/admitted-attempt: \$\{\{ needs\.admission\.outputs\.attempt \}\}/);
  assert.match(tf,/verify-watch-companion: true/);
  assert.match(tf,/tvos-scheme: PuzzallTV/);
  assert.doesNotMatch(tf,/nightly-group:|wait-for-workflows:|hand-back:/);
});
test('nightly tests the exact confirmed receipt and only promotes that version/build on success',()=>{
  const daily=workflow('native-validation');
  assert.match(daily,/pin-dev-receipt@[0-9a-f]{40}/);
  assert.match(daily,/testflight-groups@[0-9a-f]{40}/);
  assert.match(daily,/source_sha: \$\{\{ needs\.pin\.outputs\.sha \}\}/);
  assert.match(daily,/needs\.native-tests\.result == 'success' && !inputs\.capture_watch && !inputs\.watch_only/);
  assert.match(daily,/command: promote-exact[\s\S]*version: \$\{\{ needs\.pin\.outputs\.version \}\}\n          build: \$\{\{ needs\.pin\.outputs\.build \}\}/);
  assert.doesNotMatch(daily,/ios-testflight\.yml|promote-nightly/);
});
test('native suite is one reusable job, exact checkout, full iPhone and Watch tests; screenshots on demand',()=>{
  const n=workflow('native-tests');
  assert.match(n,/^  workflow_call:/m);
  assert.match(n,/if: inputs\.admitted_attempt == format\('\{0\}', github\.run_attempt\)/);
  assert.doesNotMatch(n,/^  (push|schedule|workflow_dispatch|pull_request):/m);
  assert.equal((n.match(/runs-on:.*(?:macos|xcode)/g)||[]).length,1);
  assert.match(n,/git merge-base --is-ancestor/); assert.match(n,/git checkout --detach/);
  assert.match(n,/Test iOS session persistence and visible gameplay/);
  assert.match(n,/Test tiny puzzles on Apple Watch/);
  assert.match(n,/Export native Watch screenshots on request\n        if: inputs\.capture_watch && always\(\)/);
  assert.match(n,/if: failure\(\)[\s\S]*name: native-failure-logs/);
});

test('on-demand screenshot tour bounds the runner, shuts down each simulator and saves failure logs',()=>{
  const s=workflow('screenshots');
  assert.match(s,/timeout-minutes: 180/);
  assert.match(s,/xcrun simctl shutdown "\$udid" < \/dev\/null/);
  assert.match(s,/python3 tools\/export_tour_screenshots.py[\s\S]*xcrun simctl shutdown/);
  assert.match(s,/if: failure\(\)[\s\S]*name: tour-failure-logs/);
  assert.match(s,/tail -n 80 "\$RUNNER_TEMP\/tour-\$label.log"/);
  assert.match(s,/exit \$status/);
});

test('Watch diagnostic is opt-in, centrally admitted, receipt-pinned and can never promote',()=>{
  const d=workflow('native-validation'), n=workflow('native-tests');
  const tf=workflow('testflight');
  assert.match(d,/watch_only:\n        description: [^\n]*\n        type: boolean\n        default: false/);
  assert.match(n,/watch_only:\n        type: boolean\n        default: false/);
  assert.match(d,/pin:\n    needs: admission\n    if: needs\.admission\.outputs\.attempt == format\('\{0\}', github\.run_attempt\)/);
  const watchPin=d.split('- id: watch_pin')[1].split('- name: Require a confirmed build')[0];
  assert.match(watchPin,/if: inputs\.watch_only/);
  assert.match(watchPin,/pin-dev-receipt@[0-9a-f]{40}/);
  assert.match(watchPin,/workflow: testflight\.yml/);
  assert.doesNotMatch(watchPin,/validation-workflow:/);
  assert.match(d,/Require a confirmed build for Watch diagnostic\n        if: inputs\.watch_only && steps\.watch_pin\.outputs\.sha == ''[\s\S]*exit 1/);
  const primaryPin=d.split('      - id: pin\n')[1].split('      - name: Require exact admitted recovery Dev receipt before any Mac')[0];
  assert.match(primaryPin,/^        if: \$\{\{ !inputs\.capture_watch && !inputs\.watch_only \}\}$/m);
  assert.match(primaryPin,/^        uses: mohanpednekar\/\.github\/actions\/pin-dev-receipt@44d97c70d265361d8777d3a5ec769bdf1d21ad29$/m);
  assert.match(d,/id: capture\n        if: inputs\.capture_watch && !inputs\.watch_only/);
  assert.match(d,/source_sha: \$\{\{ needs\.pin\.outputs\.sha \}\}/);
  assert.match(d,/watch_only: \$\{\{ inputs\.watch_only \}\}/);
  assert.match(d,/promote:\n    needs: \[admission, pin, native-tests\]\n    if: [^\n]*needs\.native-tests\.result == 'success' && !inputs\.capture_watch && !inputs\.watch_only/);
  assert.match(n,/Build and Test iOS session persistence and visible gameplay\n        if: \$\{\{ !inputs\.watch_only \}\}/);
  assert.doesNotMatch(n,/name: (Build tiny puzzles for Apple Watch testing|Boot an Apple Watch simulator|Test tiny puzzles on Apple Watch)\n        if:/);
  assert.doesNotMatch(tf,/watch_only:/,'Release candidates always use the default full test suite');
});

test('cross-owner signing reusable call maps only its four explicitly declared Apple secrets',()=>{
  const tf=workflow('testflight');
  const signing=tf.split('  testflight:\n')[1];
  assert.ok(signing,'actual signing caller exists');
  assert.match(signing,/uses: mohanpednekar\/\.github\/\.github\/workflows\/ios-testflight\.yml@0f7d6c88359345c650ae740d55b10cb37fcf7911/);
  assert.doesNotMatch(signing,/^    secrets:\s*inherit\s*$/m);
  const map=signing.match(/^    secrets:\n((?:      [^\n]+\n)+)/m)?.[1];
  assert.equal(map,['ASC_KEY_ID','ASC_ISSUER_ID','ASC_KEY_P8','APPLE_TEAM_ID'].map(key=>`      ${key}: `+'${{ secrets.'+key+' }}\n').join(''));
});


test('native archive and simulator use standard Xcode 27; traced Swift CodeQL stays supported',()=>{
  const tf=workflow('testflight'),native=workflow('native-tests'),screens=workflow('screenshots'),ql=workflow('codeql');
  assert.match(tf,/runner: xcode-27\n      min-sdk: '27'/);
  for(const n of [native,screens]){
    assert.match(n,/runs-on: xcode-27\n/);
    assert.doesNotMatch(n,/MAC_RUNNER|xcode-27-xlarge/);
    assert.match(n,/name: Verify iOS 27 simulator SDK[\s\S]*xcrun --sdk iphonesimulator --show-sdk-version[\s\S]*10#\$\{sdk_version%%\.\*\} >= 27[\s\S]*name: Generate Xcode project/);
  }
  assert.doesNotMatch(tf,/MAC_RUNNER|xcode-27-xlarge/);
  assert.match(native,/iOS-\(\[0-9\]\+.*[\s\S]*?\[0\]\)\s*>=27/);
  assert.match(ql,/matrix\.language == 'swift' && 'macos-15' \|\| 'ubuntu-latest'/);
  assert.match(ql,/inputs\.swift-only[\s\S]*build-mode.*manual/);
});

test('native simulator selection accepts actual iOS27 device and refuses older-only runtime',()=>{
  const script=workflow('native-tests').match(/DEVICE_ID=\$\(xcrun simctl list devices available -j \| python3 -c '([^']+)'\)/)[1];
  const phone=udid=>({name:'iPhone',isAvailable:true,udid});
  const devices={'com.apple.CoreSimulator.SimRuntime.iOS-26-5':[phone('old')],'com.apple.CoreSimulator.SimRuntime.iOS-27-0':[phone('new')],'com.apple.CoreSimulator.SimRuntime.iOS-27-1':[{...phone('unavailable'),isAvailable:false}]};
  assert.equal(execFileSync('python3',['-c',script],{input:JSON.stringify({devices}),encoding:'utf8'}).trim(),'new');
  assert.throws(()=>execFileSync('python3',['-c',script],{input:JSON.stringify({devices:{'com.apple.CoreSimulator.SimRuntime.iOS-26-5':[phone('old')]}}),stdio:['pipe','pipe','pipe']}));
});

test('optional Nightly recovery binds both exact Linux proofs before a native job, never a diagnostic',()=>{
  const daily=workflow('native-validation');
  assert.match(daily,/recovery_dev_receipt:\n        description: [^\n]+\n        type: string\n        default: ''/);
  const pin='44d97c70d265361d8777d3a5ec769bdf1d21ad29';
  assert.match(daily,new RegExp('actions/mac-admission@'+pin+'$','m'));
  assert.match(daily,/^      recovery_dev_receipt: \$\{\{ steps\.admit\.outputs\.recovery-dev-receipt \}\}$/m);
  const admission=daily.split('      - id: admit\n')[1].split('\n  pin:')[0];
  assert.match(admission,/^          recovery-dev-receipt: \$\{\{ inputs\.recovery_dev_receipt \}\}$/m);
  const pinJob=daily.split('\n  pin:\n')[1].split('\n  native-tests:')[0];
  assert.match(pinJob,/^    needs: admission\n    if: needs\.admission\.outputs\.attempt == format\('\{0\}', github\.run_attempt\)\n    runs-on: ubuntu-latest$/m);
  const marker='      - name: Require exact admitted recovery Dev receipt before any Mac\n';
  const [primary,after]=pinJob.split(marker);
  assert.ok(primary&&after,'Recovery guard follows pin in the Linux job');
  assert.match(primary,new RegExp('actions/pin-dev-receipt@'+pin+'$','m'));
  assert.match(primary,/^          recovery-dev-receipt: \$\{\{ inputs\.recovery_dev_receipt \}\}$/m);
  assert.match(primary,/^          recovery-expected-sha: \$\{\{ inputs\.expected_sha \}\}$/m);
  const guard=after.split('\n      # A diagnostic')[0];
  assert.match(guard,/^        if: inputs\.recovery_dev_receipt != ''$/m);
  assert.doesNotMatch(guard,/continue-on-error:|always\(\)/);
  const bindings={RECOVERY_TOKEN:'inputs.recovery_dev_receipt',ADMITTED_RECOVERY_TOKEN:'needs.admission.outputs.recovery_dev_receipt',
    PIN_TOKEN:'steps.pin.outputs.recovery-dev-receipt',EXPECTED_SHA:'inputs.expected_sha',PIN_SHA:'steps.pin.outputs.sha',
    PIN_RUN:'steps.pin.outputs.run-id',CAPTURE_WATCH:'inputs.capture_watch',WATCH_ONLY:'inputs.watch_only'};
  for(const [key,path] of Object.entries(bindings))assert.ok(guard.includes('          '+key+': ${{ '+path+' }}'),key);
  const native=daily.split('\n  native-tests:\n')[1].split('\n  promote:')[0];
  assert.match(native,/^    needs: \[admission, pin\]\n    if: needs\.admission\.outputs\.attempt == format\('\{0\}', github\.run_attempt\) && needs\.pin\.outputs\.sha != ''$/m);
  assert.doesNotMatch(native,/always\(\)|continue-on-error:/);
  const script=guard.split('        run: |\n')[1].split('\n').map(line=>line.slice(10)).join('\n');
  const token='12:2:50:'+'c'.repeat(64)+':1798810000000';
  const sha='a'.repeat(40);
  const env={...process.env,RECOVERY_TOKEN:token,ADMITTED_RECOVERY_TOKEN:token,PIN_TOKEN:token,
    EXPECTED_SHA:sha,PIN_SHA:sha,PIN_RUN:'12',CAPTURE_WATCH:'false',WATCH_ONLY:'false'};
  const run=changes=>spawnSync('bash',['-c',script],{env:{...env,...changes},encoding:'utf8'});
  assert.equal(run({}).status,0);
  for(const [key,value] of [
    ['ADMITTED_RECOVERY_TOKEN',''],['ADMITTED_RECOVERY_TOKEN','13'],['PIN_TOKEN',''],
    ['PIN_TOKEN','12:1:50:'+'c'.repeat(64)+':1798810000000'],
    ['PIN_TOKEN','12:2:51:'+'c'.repeat(64)+':1798810000000'],
    ['PIN_TOKEN','12:2:50:'+'d'.repeat(64)+':1798810000000'],
    ['PIN_TOKEN','12:2:50:'+'c'.repeat(64)+':1798809999999'],
    ['PIN_RUN',''],['PIN_RUN','13'],['PIN_SHA',''],['PIN_SHA','b'.repeat(40)],
    ['EXPECTED_SHA',''],['EXPECTED_SHA','short'],['CAPTURE_WATCH','true'],['WATCH_ONLY','true']
  ])assert.notEqual(run({[key]:value}).status,0,key);
  // Even if two proofs contain the same malformed token, the format fails closed.
  for(const malformed of ['12:2:50:'+'c'.repeat(64),'12:0:50:'+'c'.repeat(64)+':1798810000000',
    '12:2:0:'+'c'.repeat(64)+':1798810000000','12:2:50:'+'C'.repeat(64)+':1798810000000','12:2:50:'+'c'.repeat(64)+':0'])
    assert.notEqual(run({RECOVERY_TOKEN:malformed,ADMITTED_RECOVERY_TOKEN:malformed,PIN_TOKEN:malformed}).status,0,malformed);
});
