import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  cubicBezier3D,
  intersectRayCurvedPanel,
  intersectRayOrbitCylinder,
  intersectRaySphere,
  mat4,
  quat,
  screenToWorldRay,
  vec3,
} from '../src/math3d.mjs';
import {
  buildCurvedPanelMesh,
  buildSpatialGridLines,
  buildSphereMesh,
  buildTelemetrySphereLines,
  DOCK_BUTTONS,
  hitTestDockButton,
  SPATIAL_PANELS,
  TELEMETRY_SPHERE_CENTER,
} from '../src/spatial-panels.mjs';
import { Desktop6DoFCamera, detectSpatialCapabilities, WebXRBridge } from '../src/webxr-bridge.mjs';
import { AgenticWorkflowEngine, WORKFLOW_SCENARIOS } from '../src/workflow-engine.mjs';
import { performSpatialRaycast } from '../src/app.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function assertNear(actual, expected, tol = 1e-4, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label} expected ${expected} (+/- ${tol}), got ${actual}`,
  );
}

/* ---------------- 1. 3D Math, Matrix & Quaternion Tests ---------------- */

test('01. vec3 basic algebra (add, sub, dot, cross, normalize)', () => {
  const a = vec3.create(1, 0, 0);
  const b = vec3.create(0, 1, 0);
  const c = vec3.cross(a, b);
  assertNear(c[0], 0);
  assertNear(c[1], 0);
  assertNear(c[2], 1);
  assertNear(vec3.dot(a, b), 0);
  const n = vec3.normalize([3, 4, 0]);
  assertNear(vec3.len(n), 1.0);
  assertNear(n[0], 0.6);
  assertNear(n[1], 0.8);
});

test('02. quaternion axis-angle rotation (90 deg around Y rotates -Z to -X)', () => {
  const q = quat.fromAxisAngle([0, 1, 0], Math.PI / 2);
  const v = quat.rotateVec3(q, [0, 0, -1]);
  assertNear(v[0], -1, 1e-5);
  assertNear(v[1], 0, 1e-5);
  assertNear(v[2], 0, 1e-5);
});

test('03. quaternion slerp interpolates midpoint smoothly on unit hypersphere', () => {
  const q0 = quat.identity();
  const q1 = quat.fromAxisAngle([0, 1, 0], Math.PI / 2);
  const mid = quat.slerp(q0, q1, 0.5);
  const v = quat.rotateVec3(mid, [0, 0, -1]);
  assertNear(v[0], -Math.SQRT1_2, 1e-4);
  assertNear(v[2], -Math.SQRT1_2, 1e-4);
});

test('04. mat4 multiply & invert round-trip equals identity', () => {
  const q = quat.fromEuler(0.3, -0.7, 0.2);
  const m = mat4.fromRotationTranslationScale(q, [1.5, -2.2, 3.1], [1.2, 0.8, 1.5]);
  const inv = mat4.invert(m);
  assert.ok(inv, 'Matrix should be invertible');
  const prod = mat4.multiply(m, inv);
  for (let i = 0; i < 16; i++) {
    const expected = i % 5 === 0 ? 1 : 0;
    assertNear(prod[i], expected, 1e-4, `prod[${i}]`);
  }
});

test('05. mat4 perspective + lookAt projects forward target onto NDC origin', () => {
  const proj = mat4.perspective(Math.PI / 3, 16 / 9, 0.1, 50);
  const view = mat4.lookAt([0, 1.45, 0.55], [0, 1.45, -2.0], [0, 1, 0]);
  const vp = mat4.multiply(proj, view);
  const clip = vec3.transformMat4([0, 1.45, -2.0], vp);
  assertNear(clip[0], 0, 1e-4);
  assertNear(clip[1], 0, 1e-4);
  assert.ok(clip[2] > -1 && clip[2] < 1, 'Depth should lie inside clip volume');
});

test('06. cubicBezier3D endpoints and midpoint smoothness', () => {
  const p0 = [0, 0, 0];
  const p1 = [0, 1, 0];
  const p2 = [2, 1, 0];
  const p3 = [2, 0, 0];
  const start = cubicBezier3D(p0, p1, p2, p3, 0);
  const mid = cubicBezier3D(p0, p1, p2, p3, 0.5);
  const end = cubicBezier3D(p0, p1, p2, p3, 1);
  assertNear(start[0], 0);
  assertNear(end[0], 2);
  assertNear(mid[0], 1.0);
  assertNear(mid[1], 0.75);
});

/* ---------------- 2. Spatial Raycast & Hit-Testing Tests ---------------- */

test('07. screenToWorldRay center NDC shoots straight along camera forward', () => {
  const cam = new Desktop6DoFCamera();
  cam.pitch = 0;
  cam.yaw = 0;
  const view = cam.getDesktopView(1280, 720);
  const vp = mat4.multiply(view.projectionMatrix, view.viewMatrix);
  const ray = screenToWorldRay(0, 0, vp);
  assertNear(ray.direction[0], 0, 1e-4);
  assertNear(ray.direction[1], 0, 1e-4);
  assertNear(ray.direction[2], -1, 1e-4);
});

test('08. intersectRaySphere hits target orb and misses off-axis ray', () => {
  const hit = intersectRaySphere([0, 1.5, 0], [0, 0, -1], [0, 1.5, -2], 0.15);
  assert.ok(hit && hit.hit);
  assertNear(hit.t, 1.85, 1e-4);

  const miss = intersectRaySphere([0, 1.5, 0], [0, 0, -1], [1.2, 1.5, -2], 0.15);
  assert.equal(miss, null);
});

test('09. intersectRayCurvedPanel hits center workflow canvas with centered UV', () => {
  const centerPanel = SPATIAL_PANELS.find((p) => p.id === 'workflow-canvas');
  const hit = intersectRayCurvedPanel([0, centerPanel.yCenter, 0], [0, 0, -1], centerPanel);
  assert.ok(hit && hit.hit);
  assert.equal(hit.panelId, 'workflow-canvas');
  assertNear(hit.u, 0.5, 1e-3);
  assertNear(hit.v, 0.5, 1e-3);
  assertNear(hit.t, centerPanel.radius, 1e-3);
});

test('10. intersectRayCurvedPanel hits tilted 3D Spatial Tool Dock and resolves button', () => {
  const dock = SPATIAL_PANELS.find((p) => p.id === 'tool-dock');
  const target = [0, dock.yCenter, -dock.radius];
  const origin = [0, 1.45, 0.2];
  const dir = vec3.normalize(vec3.sub(target, origin));
  const hit = intersectRayCurvedPanel(origin, dir, dock);
  assert.ok(hit && hit.hit, 'Should intersect tilted spatial dock');
  assertNear(hit.u, 0.5, 0.03);
  const btn = hitTestDockButton(0.1, 0.55);
  assert.equal(btn?.id, 'run');
  assert.equal(DOCK_BUTTONS.length, 6);
});

test('11. intersectRayOrbitCylinder constrains dragged node inside vertical comfort band', () => {
  const pt = intersectRayOrbitCylinder([0, 1.45, 0], [0, 0.9, -0.4], 2.05, 0.72, 2.25);
  assert.ok(pt);
  assert.ok(pt[1] <= 2.25 && pt[1] >= 0.72);
});

test('12. performSpatialRaycast prioritizes foreground 3D agent node over background panel', () => {
  const engine = new AgenticWorkflowEngine();
  const node = engine.nodes[0];
  const origin = [0, 1.45, 0];
  const dir = vec3.normalize(vec3.sub(node.pos, origin));
  const hit = performSpatialRaycast({ origin, direction: dir }, engine.nodes);
  assert.equal(hit?.kind, 'node');
  assert.equal(hit?.id, node.id);

  // Aiming directly at Telemetry Sphere hits telemetry-sphere
  const telDir = vec3.normalize(vec3.sub(TELEMETRY_SPHERE_CENTER, origin));
  const telHit = performSpatialRaycast({ origin, direction: telDir }, engine.nodes);
  assert.equal(telHit?.kind, 'telemetry-sphere');
});

/* ---------------- 3. Procedural 3D Meshes ---------------- */

test('13. Procedural 3D meshes produce valid finite geometry and indices', () => {
  for (const panel of SPATIAL_PANELS) {
    const mesh = buildCurvedPanelMesh(panel, 12, 4);
    assert.ok(mesh.positions.length > 0);
    assert.equal(mesh.positions.length / 3, mesh.uvs.length / 2);
    assert.equal(mesh.indices.length % 3, 0);
    assert.ok(mesh.positions.every(Number.isFinite));
  }
  const sphere = buildSphereMesh(10, 12);
  assert.equal(sphere.positions.length, sphere.normals.length);
  assert.ok(buildSpatialGridLines().length > 100);
  assert.ok(buildTelemetrySphereLines().length > 100);
});

/* ---------------- 4. WebXR & PICO Capability Detection + 6DoF Rig ---------------- */

test('14. detectSpatialCapabilities gracefully falls back when navigator.xr is absent', async () => {
  const caps = await detectSpatialCapabilities({ navigator: { userAgent: 'Mozilla/5.0 Desktop' } });
  assert.equal(caps.hasWebXR, false);
  assert.equal(caps.immersiveAR, false);
  assert.equal(caps.immersiveVR, false);
  assert.equal(caps.recommendedMode, 'desktop-6dof');
});

test('15. detectSpatialCapabilities detects PICO OS 6 WebXR AR passthrough & VR stereo', async () => {
  const mockEnv = {
    navigator: {
      userAgent: 'Mozilla/5.0 (Linux; PICO 4 Ultra; PicoBrowser WebSpatial)',
      xr: {
        isSessionSupported: async (mode) => mode === 'immersive-ar' || mode === 'immersive-vr',
      },
    },
    __webspatial__: true,
  };
  const caps = await detectSpatialCapabilities(mockEnv);
  assert.equal(caps.hasWebXR, true);
  assert.equal(caps.isPico, true);
  assert.equal(caps.hasWebSpatial, true);
  assert.equal(caps.immersiveAR, true);
  assert.equal(caps.immersiveVR, true);
  assert.equal(caps.recommendedMode, 'immersive-ar');
});

test('16. Desktop6DoFCamera moves with WASD/QE, clamps workspace bounds, and resets', () => {
  const cam = new Desktop6DoFCamera();
  const startZ = cam.position[2];
  cam.keys.add('KeyW');
  cam.update(0.05);
  assert.ok(cam.position[2] < startZ, 'KeyW should advance along -Z');
  cam.keys.clear();
  cam.keys.add('KeyE');
  for (let i = 0; i < 60; i++) cam.update(0.05);
  assert.ok(cam.position[1] <= 2.6, 'Height must stay clamped');
  cam.reset();
  assertNear(cam.position[2], 0.55);
});

/* ---------------- 5. Agentic Workflow DAG Engine & Cycle Guard ---------------- */

test('17. All 4 spatial scenarios load cleanly and are strictly acyclic DAGs', () => {
  assert.equal(WORKFLOW_SCENARIOS.length, 4);
  const engine = new AgenticWorkflowEngine();
  for (const s of WORKFLOW_SCENARIOS) {
    engine.loadScenario(s.id);
    const plan = engine.computeExecutionWaves();
    assert.equal(plan.acyclic, true, `${s.id} must be acyclic`);
    assert.ok(plan.waves.length >= 3, `${s.id} should have multi-wave execution`);
    assert.equal(plan.ordered.length, engine.nodes.length);
  }
});

test('18. Strict Cycle Guard blocks self-loops, direct back-edges, and transitive cycles', () => {
  const engine = new AgenticWorkflowEngine('spatial-code-reviewer');

  const selfLoop = engine.connectNodes('ast-scan', 'ast-scan');
  assert.equal(selfLoop.ok, false);
  assert.equal(selfLoop.reason, 'SELF_LOOP');

  const directCycle = engine.connectNodes('sec-audit', 'ast-scan');
  assert.equal(directCycle.ok, false);
  assert.equal(directCycle.reason, 'CYCLE_DETECTED');

  const deepCycle = engine.connectNodes('policy-gate', 'ast-scan');
  assert.equal(deepCycle.ok, false);
  assert.equal(deepCycle.reason, 'CYCLE_DETECTED');

  const dup = engine.connectNodes('ast-scan', 'sec-audit');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'DUPLICATE_EDGE');

  assert.equal(engine.telemetry.cycleBlocks, 3);
});

test('19. Dynamic 3D node spawn, reposition, valid link, and unlink update DAG waves', () => {
  const engine = new AgenticWorkflowEngine('robotics-fleet');
  const spawned = engine.addNode({ id: 'qa-sim', label: 'Twin Verifier', role: 'GUARD' });
  assert.equal(spawned.ok, true);
  assert.equal(engine.moveNode('qa-sim', [0.4, 1.9, -2.0]), true);
  assert.deepEqual(engine.getNode('qa-sim').pos, [0.4, 1.9, -2.0]);

  const linked = engine.connectNodes('safety-dog', 'qa-sim');
  assert.equal(linked.ok, true);
  const plan = engine.computeExecutionWaves();
  assert.equal(plan.acyclic, true);
  assert.ok(plan.waves.at(-1).includes('qa-sim'));

  const unlinked = engine.disconnectNodes('safety-dog', 'qa-sim');
  assert.equal(unlinked.ok, true);
});

test('20. Deterministic offline runner executes all waves and populates Decision Trace hashes', async () => {
  const engine = new AgenticWorkflowEngine('telemetry-incident');
  const summary = await engine.runAll({ stepDelayMs: 0 });
  assert.equal(summary.runCount, 1);
  assert.equal(summary.wavesExecuted, 4);
  assert.ok(engine.nodes.every((n) => n.status === 'done' && n.lastHash.length === 8));
  assert.ok(engine.telemetry.avgConfidence > 0.9);
  const audit = engine.exportAuditReport();
  assert.equal(audit.schema, 'orbitdeck-audit/v1');
  assert.equal(audit.nodes.length, 5);
  assert.ok(audit.trace.some((t) => t.level === 'COMPLETE'));
});

test('21. Memory-only BYOK validates HTTPS, executes custom fetch, falls back cleanly, and wipes RAM key', async () => {
  const engine = new AgenticWorkflowEngine('multi-doc-research');

  assert.throws(
    () => engine.setByokCredentials({ endpoint: 'http://insecure.example/v1', apiKey: 'k', model: 'm' }),
    /HTTPS/,
  );

  const armed = engine.setByokCredentials({
    endpoint: 'https://api.example.invalid/v1/chat/completions',
    apiKey: 'ram-only-ephemeral-token',
    model: 'demo-model',
  });
  assert.equal(armed.enabled, true);
  assert.equal(armed.mode, 'byok-memory-only');

  // Ensure API key is NEVER leaked into snapshot or audit export
  assert.equal(JSON.stringify(engine.getSnapshot()).includes('ram-only-ephemeral-token'), false);
  assert.equal(JSON.stringify(engine.exportAuditReport()).includes('ram-only-ephemeral-token'), false);

  // Mock BYOK fetch success on Wave 1
  const mockOkFetch = async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: 'BYOK verified corpus.' } }] }),
  });
  const w1 = await engine.stepWave(mockOkFetch);
  assert.equal(w1.executed[0].mode, 'byok');
  assert.equal(w1.executed[0].output, 'BYOK verified corpus.');

  // Mock BYOK network failure -> graceful deterministic offline fallback on Wave 2
  const mockFailFetch = async () => {
    throw new Error('offline');
  };
  const w2 = await engine.stepWave(mockFailFetch);
  assert.equal(w2.executed[0].mode, 'offline');

  const cleared = engine.clearByokCredentials();
  assert.equal(cleared.enabled, false);
});

/* ---------------- 6. Manifest, PICO OS 6, CSP & Zero-CDN / Zero-Storage Tests ---------------- */

test('22. manifest.webmanifest is valid JSON with WebSpatial xr_main_scene & display_override', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(raw);
  assert.equal(manifest.name, 'OrbitDeck Spatial AI');
  assert.ok(Array.isArray(manifest.display_override) && manifest.display_override.length >= 2);
  assert.ok(manifest.xr_main_scene?.default_size?.width >= 1000);
  assert.ok(manifest.xr_main_scene?.default_size?.height >= 600);
  assert.equal(fs.existsSync(path.join(ROOT, manifest.icons[0].src)), true);
});

test('23. pico-spatial.json declares WebXR modes, PICO OS 6 platforms, and zero-storage privacy', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'pico-spatial.json'), 'utf8');
  const spec = JSON.parse(raw);
  assert.equal(spec.schema, 'pico-spatial-web/v1');
  assert.ok(spec.webxr.preferredSessionModes.includes('immersive-ar'));
  assert.ok(spec.webxr.preferredSessionModes.includes('immersive-vr'));
  assert.equal(spec.privacy.cookies, false);
  assert.equal(spec.privacy.localStorage, false);
  assert.equal(spec.privacy.sessionStorage, false);
  assert.equal(spec.privacy.externalCdn, false);
  assert.equal(spec.privacy.byokStorageMode, 'memory-only');
});

test('24. Strict CSP, Permissions-Policy, Zero-CDN, and Zero-Storage across all runtime assets', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /script-src 'self'/);
  assert.doesNotMatch(html, /https?:\/\/(cdn|unpkg|jsdelivr|fonts\.googleapis)/i);

  const headers = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8');
  assert.match(headers, /xr-spatial-tracking=\(self\)/);
  assert.match(headers, /Content-Security-Policy/);

  const srcFiles = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.mjs'));
  assert.ok(srcFiles.length >= 6);
  for (const file of srcFiles) {
    const content = fs.readFileSync(path.join(ROOT, 'src', file), 'utf8');
    assert.doesNotMatch(content, /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/, `${file} must not touch browser storage`);
    assert.doesNotMatch(content, /https?:\/\/(cdn|unpkg|jsdelivr|esm\.sh|cdnjs)/i, `${file} must have zero CDN imports`);
  }
});

test('25. WebXRBridge session lifecycle enters immersive-ar, extracts 6DoF ray, and exits cleanly', async () => {
  const events = [];
  const listeners = new Map();
  const mockSession = {
    inputSources: [
      {
        handedness: 'right',
        targetRaySpace: { id: 'ray-space' },
      },
    ],
    updateRenderState() {},
    requestReferenceSpace: async (type) => ({ type }),
    addEventListener(name, fn) {
      listeners.set(name, fn);
    },
    end: async () => {
      if (listeners.has('end')) listeners.get('end')();
    },
  };

  const prevNav = globalThis.navigator;
  const prevLayer = globalThis.XRWebGLLayer;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      xr: {
        requestSession: async () => mockSession,
      },
    },
  });
  globalThis.XRWebGLLayer = class MockXRWebGLLayer {
    constructor(session, gl) {
      this.session = session;
      this.gl = gl;
    }
  };

  try {
    const bridge = new WebXRBridge({
      onSessionChange: (ev) => events.push(ev),
    });
    const mockGl = { makeXRCompatible: async () => {} };
    await bridge.enterXR(mockGl, 'immersive-ar');
    assert.equal(bridge.isActive, true);
    assert.equal(bridge.isPassthroughAR, true);

    const mockFrame = {
      getPose: () => ({
        transform: {
          position: { x: 0.2, y: 1.2, z: -0.1 },
          orientation: { x: 0, y: 0, z: 0, w: 1 },
        },
      }),
    };
    const ray = bridge.extractPrimaryRay(mockFrame);
    assert.ok(ray && ray.showBeam);
    assertNear(ray.origin[1], 1.2);
    assertNear(ray.direction[2], -1.0);

    await bridge.exitXR();
    assert.equal(bridge.isActive, false);
    assert.equal(events.length, 2);
    assert.equal(events[0].active, true);
    assert.equal(events[1].active, false);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: prevNav });
    globalThis.XRWebGLLayer = prevLayer;
  }
});

test('26. WebXRBridge ends session cleanly if XRWebGLLayer initialization throws', async () => {
  let ended = false;
  const mockSession = {
    end: async () => {
      ended = true;
    },
  };
  const prevNav = globalThis.navigator;
  const prevLayer = globalThis.XRWebGLLayer;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { xr: { requestSession: async () => mockSession } },
  });
  globalThis.XRWebGLLayer = class BrokenLayer {
    constructor() {
      throw new Error('layer init failed');
    }
  };
  try {
    const bridge = new WebXRBridge();
    await assert.rejects(() => bridge.enterXR({}, 'immersive-vr'), /layer init failed/);
    assert.equal(ended, true);
    assert.equal(bridge.isActive, false);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: prevNav });
    globalThis.XRWebGLLayer = prevLayer;
  }
});

test('27. Memory-only BYOK rejects non-HTTPS and malformed URLs without arming credentials', () => {
  const engine = new AgenticWorkflowEngine();
  assert.throws(() =>
    engine.setByokCredentials({
      endpoint: 'http://insecure.example.org/v1/chat/completions',
      apiKey: 'demo-key-value',
      model: 'test-model',
    }),
  );
  assert.throws(() =>
    engine.setByokCredentials({
      endpoint: 'not-a-valid-url',
      apiKey: 'demo-key-value',
      model: 'test-model',
    }),
  );
  assert.equal(engine.getByokStatus().enabled, false);
  assert.equal(engine.exportAuditReport().byokStorageMode, undefined);
});
