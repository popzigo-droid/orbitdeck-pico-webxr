/**
 * OrbitDeck Spatial AI — Main Application Orchestrator
 * Connects the 6DoF WebGL 2 / WebXR renderer, spatial raycasting, pinch/click manipulation,
 * 3D curved dock buttons, and the Agentic Workflow DAG Engine.
 */

import {
  intersectRayCurvedPanel,
  intersectRayOrbitCylinder,
  intersectRaySphere,
  mat4,
  screenToWorldRay,
} from './math3d.mjs';
import {
  hitTestDockButton,
  SPATIAL_PANELS,
  TELEMETRY_SPHERE_CENTER,
  TELEMETRY_SPHERE_RADIUS,
} from './spatial-panels.mjs';
import { WebGL2SpatialRenderer } from './webgl2-renderer.mjs';
import { Desktop6DoFCamera, detectSpatialCapabilities, WebXRBridge } from './webxr-bridge.mjs';
import { AgenticWorkflowEngine, WORKFLOW_SCENARIOS } from './workflow-engine.mjs';

export function performSpatialRaycast(ray, nodes) {
  let closest = null;

  // 1. Check 3D AI agent spheres first (foreground priority)
  for (const node of nodes) {
    const hit = intersectRaySphere(ray.origin, ray.direction, node.pos, 0.13);
    if (hit && (!closest || hit.t < closest.t)) {
      closest = { kind: 'node', id: node.id, t: hit.t, point: hit.point };
    }
  }

  // 2. Check Live Telemetry Sphere
  const telHit = intersectRaySphere(ray.origin, ray.direction, TELEMETRY_SPHERE_CENTER, TELEMETRY_SPHERE_RADIUS);
  if (telHit && (!closest || telHit.t < closest.t)) {
    closest = { kind: 'telemetry-sphere', id: 'telemetry-sphere', t: telHit.t, point: telHit.point };
  }

  // 3. Check Curved 3D Glass Panels + 3D Spatial Tool Dock buttons
  for (const panel of SPATIAL_PANELS) {
    const pHit = intersectRayCurvedPanel(ray.origin, ray.direction, panel);
    if (pHit && (!closest || pHit.t < closest.t)) {
      const dockBtn = panel.id === 'tool-dock' ? hitTestDockButton(pHit.u, pHit.v) : null;
      closest = {
        kind: dockBtn ? 'dock-button' : 'panel',
        id: dockBtn ? dockBtn.id : panel.id,
        panelId: panel.id,
        u: pHit.u,
        v: pHit.v,
        t: pHit.t,
        point: pHit.point,
      };
    }
  }

  return closest;
}

async function bootstrap() {
  const canvas = document.getElementById('spatial-canvas');
  const engine = new AgenticWorkflowEngine();
  const renderer = new WebGL2SpatialRenderer(canvas);
  const camera = new Desktop6DoFCamera();
  const capabilities = await detectSpatialCapabilities(globalThis);

  const ui = {
    scenarioSelect: document.getElementById('scenario-select'),
    btnRun: document.getElementById('btn-run'),
    btnStep: document.getElementById('btn-step'),
    btnLink: document.getElementById('btn-link'),
    btnAdd: document.getElementById('btn-add'),
    btnReset: document.getElementById('btn-reset'),
    btnResetCam: document.getElementById('btn-reset-cam'),
    btnEnterAR: document.getElementById('btn-enter-ar'),
    btnEnterVR: document.getElementById('btn-enter-vr'),
    btnExport: document.getElementById('btn-export'),
    btnByokToggle: document.getElementById('btn-byok-toggle'),
    byokDialog: document.getElementById('byok-panel'),
    byokEndpoint: document.getElementById('byok-endpoint'),
    byokModel: document.getElementById('byok-model'),
    byokKey: document.getElementById('byok-key'),
    btnByokSave: document.getElementById('btn-byok-save'),
    btnByokClear: document.getElementById('btn-byok-clear'),
    statusPill: document.getElementById('status-pill'),
    runtimeBadge: document.getElementById('runtime-badge'),
    selectedReadout: document.getElementById('selected-readout'),
  };

  let linkMode = false;
  let linkSourceId = null;
  let hoveredNodeId = null;
  let hoveredPanelId = null;
  let hoveredDockButtonId = null;
  let draggingNodeId = null;
  let lookingDesktop = false;
  let lastPointer = { x: 0, y: 0 };
  let activeRay = null;
  let xrModeLabel = capabilities.isPico ? 'PICO OS 6 WebSpatial' : 'Desktop 6DoF';
  let fps = 60;
  let lastFrameMs = performance.now();

  const refreshHud = () => {
    renderer.markPanelsDirty();
    const snap = engine.getSnapshot();
    const sel = snap.nodes.find((n) => n.id === snap.selectedNodeId);
    ui.btnLink.classList.toggle('active', linkMode);
    ui.btnLink.textContent = linkMode ? (linkSourceId ? `Link: ${linkSourceId} -> ?` : 'Link: Pick Source') : 'Link Nodes';
    ui.runtimeBadge.textContent = `${renderer.backend} • ${xrModeLabel}`;
    ui.statusPill.textContent = snap.isRunning
      ? `Running Wave ${snap.activeWaveIndex + 1}/${snap.waves.length}`
      : `${snap.scenario.name} • ${snap.nodes.length} Agents • ${snap.edges.length} Links`;
    ui.selectedReadout.textContent = sel
      ? `Selected: ${sel.label} [${sel.role}] (${sel.status.toUpperCase()})`
      : 'Click or pinch any 3D orb or curved dock button';
  };

  const triggerDockAction = async (actionId) => {
    if (actionId === 'run') {
      await engine.runAll({
        stepDelayMs: 360,
        onWave: () => refreshHud(),
      });
      refreshHud();
    } else if (actionId === 'step') {
      await engine.stepWave();
      refreshHud();
    } else if (actionId === 'link') {
      linkMode = !linkMode;
      linkSourceId = null;
      refreshHud();
    } else if (actionId === 'add') {
      const roles = ['ANALYST', 'CRITIC', 'SYNTH', 'GUARD'];
      const role = roles[engine.nodes.length % roles.length];
      engine.addNode({ role });
      refreshHud();
    } else if (actionId === 'next-scenario') {
      const idx = WORKFLOW_SCENARIOS.findIndex((s) => s.id === engine.scenarioId);
      const next = WORKFLOW_SCENARIOS[(idx + 1) % WORKFLOW_SCENARIOS.length];
      engine.loadScenario(next.id);
      ui.scenarioSelect.value = next.id;
      linkMode = false;
      linkSourceId = null;
      refreshHud();
    } else if (actionId === 'reset') {
      engine.loadScenario(engine.scenarioId);
      linkMode = false;
      linkSourceId = null;
      refreshHud();
    }
  };

  const handleSpatialSelect = (hit) => {
    if (!hit) return;
    if (hit.kind === 'dock-button') {
      void triggerDockAction(hit.id);
      return;
    }
    if (hit.kind === 'telemetry-sphere') {
      void triggerDockAction('step');
      return;
    }
    if (hit.kind === 'node') {
      if (linkMode) {
        if (!linkSourceId) {
          linkSourceId = hit.id;
          engine.selectNode(hit.id);
        } else {
          const res = engine.connectNodes(linkSourceId, hit.id);
          linkSourceId = null;
          if (res.ok) linkMode = false;
        }
      } else {
        engine.selectNode(hit.id);
      }
      refreshHud();
    }
  };

  const xrBridge = new WebXRBridge({
    onSessionChange: ({ active, mode }) => {
      xrModeLabel = active ? `WebXR ${mode}` : (capabilities.isPico ? 'PICO OS 6 WebSpatial' : 'Desktop 6DoF');
      ui.btnEnterAR.textContent = active && mode === 'immersive-ar' ? 'Exit AR' : 'Enter AR Passthrough';
      ui.btnEnterVR.textContent = active && mode === 'immersive-vr' ? 'Exit VR' : 'Enter WebXR VR';
      refreshHud();
    },
    onSelectStart: (ev) => {
      const ray = xrBridge.extractPrimaryRay(ev.frame);
      if (!ray) return;
      const hit = performSpatialRaycast(ray, engine.nodes);
      if (hit?.kind === 'node' && !linkMode) {
        draggingNodeId = hit.id;
      }
      handleSpatialSelect(hit);
    },
    onSelectEnd: () => {
      draggingNodeId = null;
    },
    onSqueeze: () => {
      void triggerDockAction('step');
    },
  });

  // Populate scenario dropdown
  for (const s of engine.listScenarios()) {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `${s.name} — ${s.category}`;
    ui.scenarioSelect.appendChild(opt);
  }

  ui.scenarioSelect.addEventListener('change', () => {
    engine.loadScenario(ui.scenarioSelect.value);
    linkMode = false;
    linkSourceId = null;
    refreshHud();
  });

  ui.btnRun.addEventListener('click', () => void triggerDockAction('run'));
  ui.btnStep.addEventListener('click', () => void triggerDockAction('step'));
  ui.btnLink.addEventListener('click', () => void triggerDockAction('link'));
  ui.btnAdd.addEventListener('click', () => void triggerDockAction('add'));
  ui.btnReset.addEventListener('click', () => void triggerDockAction('reset'));
  ui.btnResetCam.addEventListener('click', () => {
    camera.reset();
    refreshHud();
  });

  ui.btnExport.addEventListener('click', () => {
    const report = JSON.stringify(engine.exportAuditReport(), null, 2);
    const blob = new Blob([report], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbitdeck-audit-${engine.scenarioId}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  ui.btnByokToggle.addEventListener('click', () => {
    ui.byokDialog.hidden = !ui.byokDialog.hidden;
  });

  ui.btnByokSave.addEventListener('click', () => {
    try {
      engine.setByokCredentials({
        endpoint: ui.byokEndpoint.value.trim(),
        model: ui.byokModel.value.trim(),
        apiKey: ui.byokKey.value.trim(),
      });
      ui.byokKey.value = ''; // Clear input DOM value immediately; held only in private RAM field
      ui.byokDialog.hidden = true;
      refreshHud();
    } catch (err) {
      engine.recordTrace('SYSTEM', `BYOK rejected: ${err.message}`, 'WARN', 1.0);
      refreshHud();
    }
  });

  ui.btnByokClear.addEventListener('click', () => {
    engine.clearByokCredentials();
    ui.byokKey.value = '';
    ui.byokDialog.hidden = true;
    refreshHud();
  });

  // WebXR session buttons
  ui.btnEnterAR.disabled = !capabilities.immersiveAR;
  ui.btnEnterVR.disabled = !capabilities.immersiveVR;
  if (!capabilities.immersiveAR) ui.btnEnterAR.title = 'Available on PICO OS 6 / WebXR AR Passthrough runtimes';
  if (!capabilities.immersiveVR) ui.btnEnterVR.title = 'Available on PICO Browser / PICO Emulator / WebXR VR runtimes';

  const toggleXR = async (mode) => {
    try {
      if (xrBridge.isActive) {
        await xrBridge.exitXR();
      } else {
        const session = await xrBridge.enterXR(renderer.gl, mode);
        session.requestAnimationFrame(onXRFrame);
      }
    } catch (err) {
      engine.recordTrace('SYSTEM', `WebXR ${mode} unavailable: ${err.message}`, 'WARN', 1.0);
      refreshHud();
    }
  };
  ui.btnEnterAR.addEventListener('click', () => void toggleXR('immersive-ar'));
  ui.btnEnterVR.addEventListener('click', () => void toggleXR('immersive-vr'));

  // Desktop 6DoF keyboard navigation
  window.addEventListener('keydown', (ev) => {
    if (ev.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(ev.target.tagName)) return;
    camera.keys.add(ev.code);
    if (ev.code === 'KeyR') camera.reset();
    if (ev.code === 'Space') {
      ev.preventDefault();
      void triggerDockAction('step');
    }
  });
  window.addEventListener('keyup', (ev) => camera.keys.delete(ev.code));

  const pointerToRay = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / Math.max(rect.height, 1)) * 2;
    const view = camera.getDesktopView(canvas.width, canvas.height);
    const vp = mat4.multiply(view.projectionMatrix, view.viewMatrix);
    return screenToWorldRay(ndcX, ndcY, vp);
  };

  canvas.addEventListener('pointerdown', (ev) => {
    lastPointer = { x: ev.clientX, y: ev.clientY };
    const ray = pointerToRay(ev.clientX, ev.clientY);
    const hit = performSpatialRaycast(ray, engine.nodes);
    if (hit?.kind === 'node') {
      handleSpatialSelect(hit);
      if (!linkMode) {
        draggingNodeId = hit.id;
        canvas.setPointerCapture(ev.pointerId);
      }
      return;
    }
    if (hit?.kind === 'dock-button' || hit?.kind === 'telemetry-sphere') {
      handleSpatialSelect(hit);
      return;
    }
    lookingDesktop = true;
    canvas.setPointerCapture(ev.pointerId);
  });

  canvas.addEventListener('pointermove', (ev) => {
    const dx = ev.clientX - lastPointer.x;
    const dy = ev.clientY - lastPointer.y;
    lastPointer = { x: ev.clientX, y: ev.clientY };

    if (lookingDesktop) {
      camera.rotateBy(-dx * 0.0042, -dy * 0.0036);
      return;
    }

    const ray = pointerToRay(ev.clientX, ev.clientY);
    if (draggingNodeId) {
      const targetPt = intersectRayOrbitCylinder(ray.origin, ray.direction, 2.05, 0.72, 2.25);
      if (targetPt) {
        engine.moveNode(draggingNodeId, targetPt);
        renderer.markPanelsDirty();
      }
      activeRay = { ...ray, hitPoint: targetPt, showBeam: false };
      return;
    }

    const hit = performSpatialRaycast(ray, engine.nodes);
    const nextHoverNode = hit?.kind === 'node' ? hit.id : null;
    const nextHoverPanel = hit?.panelId || null;
    const nextHoverBtn = hit?.kind === 'dock-button' ? hit.id : null;
    if (
      nextHoverNode !== hoveredNodeId ||
      nextHoverPanel !== hoveredPanelId ||
      nextHoverBtn !== hoveredDockButtonId
    ) {
      hoveredNodeId = nextHoverNode;
      hoveredPanelId = nextHoverPanel;
      hoveredDockButtonId = nextHoverBtn;
      canvas.style.cursor = nextHoverNode || nextHoverBtn ? 'pointer' : 'grab';
      renderer.markPanelsDirty();
    }
    activeRay = { ...ray, hitPoint: hit?.point || null, showBeam: false };
  });

  const endPointer = () => {
    lookingDesktop = false;
    draggingNodeId = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault();
      const dir = camera.getForward();
      const delta = -Math.sign(ev.deltaY) * 0.18;
      camera.position[0] = Math.max(-2.2, Math.min(2.2, camera.position[0] + dir[0] * delta));
      camera.position[1] = Math.max(0.55, Math.min(2.6, camera.position[1] + dir[1] * delta));
      camera.position[2] = Math.max(-1.4, Math.min(2.6, camera.position[2] + dir[2] * delta));
    },
    { passive: false },
  );

  // Build render state snapshot
  const buildRenderState = () => ({
    snapshot: engine.getSnapshot(),
    linkMode,
    linkSourceId,
    hoveredNodeId,
    hoveredPanelId,
    hoveredDockButtonId,
    xrModeLabel,
    renderBackend: renderer.backend,
    capabilities,
    fps,
    isPassthroughAR: xrBridge.isPassthroughAR,
    activeRay,
  });

  // WebXR 90Hz stereo frame loop
  const onXRFrame = (timeMs, frame) => {
    const session = frame.session;
    session.requestAnimationFrame(onXRFrame);
    const dt = Math.max(0.001, (timeMs - lastFrameMs) / 1000);
    lastFrameMs = timeMs;
    fps = fps * 0.9 + (1 / dt) * 0.1;

    const pose = frame.getViewerPose(xrBridge.refSpace);
    if (!pose) return;

    const ray = xrBridge.extractPrimaryRay(frame);
    if (ray) {
      if (draggingNodeId) {
        const pt = intersectRayOrbitCylinder(ray.origin, ray.direction, 2.05, 0.72, 2.25);
        if (pt) {
          engine.moveNode(draggingNodeId, pt);
          renderer.markPanelsDirty();
        }
        activeRay = { ...ray, hitPoint: pt, showBeam: true };
      } else {
        const hit = performSpatialRaycast(ray, engine.nodes);
        hoveredNodeId = hit?.kind === 'node' ? hit.id : null;
        hoveredPanelId = hit?.panelId || null;
        hoveredDockButtonId = hit?.kind === 'dock-button' ? hit.id : null;
        activeRay = { ...ray, hitPoint: hit?.point || null, showBeam: true };
      }
    }

    const glLayer = session.renderState.baseLayer;
    renderer.gl.bindFramebuffer(renderer.gl.FRAMEBUFFER, glLayer.framebuffer);

    const views = pose.views.map((v) => {
      const vp = glLayer.getViewport(v);
      const p = v.transform.position;
      return {
        viewport: { x: vp.x, y: vp.y, width: vp.width, height: vp.height },
        projectionMatrix: v.projectionMatrix,
        viewMatrix: v.transform.inverse.matrix,
        cameraPos: new Float32Array([p.x, p.y, p.z]),
      };
    });

    renderer.renderFrame(views, buildRenderState(), timeMs / 1000);
  };

  // Desktop 60fps loop (yields automatically while XR session drives frames)
  const onDesktopFrame = (timeMs) => {
    window.requestAnimationFrame(onDesktopFrame);
    if (xrBridge.isActive) return;

    const dt = Math.max(0.001, (timeMs - lastFrameMs) / 1000);
    lastFrameMs = timeMs;
    fps = fps * 0.9 + (1 / dt) * 0.1;

    camera.update(dt);
    renderer.resizeIfNeeded(false);
    const view = camera.getDesktopView(canvas.width, canvas.height);
    renderer.renderFrame([view], buildRenderState(), timeMs / 1000);
  };

  refreshHud();
  window.requestAnimationFrame(onDesktopFrame);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => void bootstrap());
  } else {
    void bootstrap();
  }
}
