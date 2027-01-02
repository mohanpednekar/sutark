# Isolated shared Clue Loop browser WASM worker proof (source-only proposal)

This fixture is independent of the Puzzall game, ordinary web package and
catalogues. It pins the immutable protected neutral revision
`6606a37aefd73291ff9444aa09aa9e2abb184ae9` and JavaScriptKit 0.65.0,
the same version/toolchain as the actual existing #387 picture-jigsaw proof.
The only Swift export forwards raw UTF-8 text to the existing
ClueLoopFenceWireV1 handler. The Web Worker instantiates the generated actual
WASM and routes strictly bounded raw requests/replies through monotonically
increasing correlated IDs. Missing engine, wrong ID, message error or timeout
fails closed; there is no JS solver, native-C HTTP request, alternate generator,
or fallback transport.

The build copies the exact reviewed neutral renderer, controller, CSS and
IndexedDB CAS adapter directly from the resolved protected checkout. The
generated JavaScriptKit 0.65.0 browser platform module has a bare
`@bjorn3/browser_wasi_shim` import. Document import maps do not apply to module
workers. The script therefore audits and rewrites that single generated
fixture-only import to the relative vendored runtime; it refuses unexpected
generated source instead of silently falling back. Generated WASM, runtime
and shared asset bytes are SHA256-listed, with no symlink output.

The test-only scope and storage are isolated from all actual game progress.
The real same-origin worker uses the neutral IndexedDB transaction adapter.
A test-only query parameter can simulate a lost acknowledgment **after** an
actual committed transaction. No hidden gameplay action or database write
shortcuts are used. The browser spec uses visible puzzle/level buttons, keyboard
and touch, exact 320/324 viewport boundary, genuine two-tab ABA/conflict,
concurrent first-write single winner, lost acknowledgment and fresh reload,
and independent slot. Read-only worker diagnostics verify a real dedicated
scope and a real WASM resource request; raw DB observation is read-only for
verification. A separate actual worker protocol probe sends malformed
duplicate/out-of-order IDs and an oversized multibyte UTF-8 request (32,770 bytes, 16,385 code units), checking fatal rejection rather than gameplay.
All fixture networking is restricted to the same-origin proof subtree
(other than the browser's favicon request).

## Proposed one-off reuse of the existing Puzzall web-preview lane

This is a one-proof source proposal confined to pull request #387, not the
activation of a recurring proof lane. The workflow changes require the
owner's exact approval before publication. Existing Swift6.4.4 Linux
internal-build and Chromium browser jobs are reused. There are no new jobs,
runners, permissions, credentials, uploads, or deployment lanes. Other PRs and
ordinary builds do not invoke either fixture. The proof-only fixture source
can be retained independently of any later decision to activate regular tests.

1. On PR #387 only, before ordinary upload and after ordinary download,
   require both proof directories absent and no fixture references in the
   service worker, web manifest or WASM payload manifest.
2. On PR #387 only, after the existing internal offline shell has been
   prepared and deployment headers removed, run the two isolated fixture
   builds. The ordinary engine/manifest bytes remain unchanged; verify the
   three manifest digests and absence of deploy headers/references. Fail
   closed on any command/read error, and cap combined uncompressed proof
   files at 192 MiB and deterministic tar+gzip level-6 proxy at 64 MiB,
   before the existing internal upload.
3. The existing internal artifact for PR #387 only has one-day retention
   using upload-artifact@v4; all other PRs retain the repository default
   unchanged. In the existing PR #387 browser stage verify both fixture
   digests and run their separately configured visible tests, with no service
   worker fallback. No ordinary deployment/assembly job changes.
4. The actual artifact ZIP size and organization storage billing are not
   identical to the compressed proxy. Existing standard public Linux compute
   is free, but the proxy and one-day retention do not establish a zero
   organization storage bill. No paid overage is authorized; any execution
   requires the owner's exact decision and confirmed cost controls. No
   additional dispatch, rerun, or recurring test activation is authorized
   by this proposal.

The already-consumed neutral CLI WASI approval does not authorize this browser
proof. The prior neutral CLI WASI run 53307895573 covered both bands with seed
UInt64.max and a beginner seed 42 action/history case. The current visible
fixture's beginner seed 931 was used in the actual prior native C browser
proof; this is not a claim of previous WASI execution for seed 931. The
neutral native C/browser/IndexedDB proofs and 25-vector actual CLI WASI proof
remain distinct from this browser BridgeJS worker proof.

## Evidence status

Source/syntax checks only until actual Swift6.4.4 + matching WASM SDK +
JavaScriptKit build and real browser tests succeed. No actual compiled worker,
browser fixture, physical device, product route, catalogue admission or
deployment is claimed by this proposal. Never admit the family on one
platform before the agreed cohort gate.

Pinned upstream JavaScriptKit template references:
- [index.js](https://raw.githubusercontent.com/swiftwasm/JavaScriptKit/0.65.0/Plugins/PackageToJS/Templates/index.js)
- [platforms/browser.js](https://raw.githubusercontent.com/swiftwasm/JavaScriptKit/0.65.0/Plugins/PackageToJS/Templates/platforms/browser.js)
