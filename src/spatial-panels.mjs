/**
 * OrbitDeck Spatial AI — Curved 3D Orbital Glass Panels, Dock Hit-Zones & Procedural Meshes
 */

import { AGENT_ROLES } from './workflow-engine.mjs';
import { quat, vec3 } from './math3d.mjs';

export const ORBIT_RADIUS = 2.65;
export const EYE_HEIGHT = 1.45;

export const SPATIAL_PANELS = [
  {
    id: 'workflow-canvas',
    title: 'AGENTIC WORKFLOW CANVAS',
    radius: ORBIT_RADIUS,
    yawCenter: 0,
    arcAngle: 0.72,
    height: 1.22,
    yCenter: 1.56,
    tiltX: 0,
    texWidth: 1024,
    texHeight: 680,
    accent: '#38e8ff',
  },
  {
    id: 'decision-trace',
    title: 'DECISION TRACE LOG',
    radius: ORBIT_RADIUS,
    yawCenter: -0.82,
    arcAngle: 0.62,
    height: 1.18,
    yCenter: 1.54,
    tiltX: 0,
    texWidth: 900,
    texHeight: 680,
    accent: '#a78bfa',
  },
  {
    id: 'telemetry-panel',
    title: 'LIVE TELEMETRY SPHERE HUD',
    radius: ORBIT_RADIUS,
    yawCenter: 0.82,
    arcAngle: 0.62,
    height: 1.18,
    yCenter: 1.54,
    tiltX: 0,
    texWidth: 900,
    texHeight: 680,
    accent: '#34d399',
  },
  {
    id: 'tool-dock',
    title: 'SPATIAL TOOL DOCK',
    radius: 1.72,
    yawCenter: 0,
    arcAngle: 0.68,
    height: 0.34,
    yCenter: 0.84,
    tiltX: -0.58,
    texWidth: 1024,
    texHeight: 280,
    accent: '#fbbf24',
  },
];

export const TELEMETRY_SPHERE_CENTER = [1.42, 1.56, -1.28];
export const TELEMETRY_SPHERE_RADIUS = 0.34;

export const DOCK_BUTTONS = [
  { id: 'run', label: 'RUN ALL', u0: 0.03, u1: 0.17, v0: 0.30, v1: 0.86, color: '#34d399' },
  { id: 'step', label: 'STEP WAVE', u0: 0.19, u1: 0.33, v0: 0.30, v1: 0.86, color: '#38e8ff' },
  { id: 'link', label: 'LINK MODE', u0: 0.35, u1: 0.50, v0: 0.30, v1: 0.86, color: '#fbbf24' },
  { id: 'add', label: '+ AGENT', u0: 0.52, u1: 0.66, v0: 0.30, v1: 0.86, color: '#a78bfa' },
  { id: 'next-scenario', label: 'SCENARIO', u0: 0.68, u1: 0.82, v0: 0.30, v1: 0.86, color: '#60a5fa' },
  { id: 'reset', label: 'RESET', u0: 0.84, u1: 0.97, v0: 0.30, v1: 0.86, color: '#f87171' },
];

export function hitTestDockButton(u, v) {
  for (const btn of DOCK_BUTTONS) {
    if (u >= btn.u0 && u <= btn.u1 && v >= btn.v0 && v <= btn.v1) {
      return btn;
    }
  }
  return null;
}

/**
 * Build triangle mesh (positions, uvs, indices) for a curved vertical cylinder arc
 * or a tilted spatial console dock.
 */
export function buildCurvedPanelMesh(panel, segX = 24, segY = 6) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const { radius, yawCenter, arcAngle, height, yCenter, tiltX = 0 } = panel;

  if (Math.abs(tiltX) > 0.05) {
    const cx = radius * Math.sin(yawCenter);
    const cz = -radius * Math.cos(yawCenter);
    const center = vec3.create(cx, yCenter, cz);
    const qYaw = quat.fromAxisAngle([0, 1, 0], -yawCenter);
    const qTilt = quat.fromAxisAngle([1, 0, 0], tiltX);
    const qPanel = quat.multiply(qYaw, qTilt);
    const right = quat.rotateVec3(qPanel, [1, 0, 0]);
    const up = quat.rotateVec3(qPanel, [0, 1, 0]);
    const width = radius * arcAngle;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const ly = (0.5 - v) * height;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const lx = (u - 0.5) * width;
        const px = center[0] + right[0] * lx + up[0] * ly;
        const py = center[1] + right[1] * lx + up[1] * ly;
        const pz = center[2] + right[2] * lx + up[2] * ly;
        positions.push(px, py, pz);
        uvs.push(u, v);
      }
    }
  } else {
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = yCenter + (0.5 - v) * height;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const theta = yawCenter + (u - 0.5) * arcAngle;
        const x = radius * Math.sin(theta);
        const z = -radius * Math.cos(theta);
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  return {
    positions: new Float32Array(positions),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

/**
 * Build UV sphere mesh for 3D AI agent nodes.
 */
export function buildSphereMesh(latBands = 14, lonBands = 20) {
  const positions = [];
  const normals = [];
  const indices = [];

  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let lon = 0; lon <= lonBands; lon++) {
      const phi = (lon * 2 * Math.PI) / lonBands;
      const x = Math.cos(phi) * sinT;
      const y = cosT;
      const z = Math.sin(phi) * sinT;
      positions.push(x, y, z);
      normals.push(x, y, z);
    }
  }

  const stride = lonBands + 1;
  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < lonBands; lon++) {
      const a = lat * stride + lon;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

/**
 * Build spatial wireframe grid (floor + orbital rings) as line pairs.
 */
export function buildSpatialGridLines(extent = 6.5, step = 0.65) {
  const verts = [];
  for (let i = -extent; i <= extent + 0.001; i += step) {
    verts.push(i, 0, -extent, i, 0, extent);
    verts.push(-extent, 0, i, extent, 0, i);
  }
  const ringSegs = 64;
  for (const r of [1.72, 2.05, ORBIT_RADIUS]) {
    for (let i = 0; i < ringSegs; i++) {
      const a0 = (i / ringSegs) * Math.PI * 2;
      const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
      verts.push(
        r * Math.sin(a0), 0.005, -r * Math.cos(a0),
        r * Math.sin(a1), 0.005, -r * Math.cos(a1),
      );
    }
  }
  return new Float32Array(verts);
}

/**
 * Build 3D wireframe meridian + latitude segments for the Live Telemetry Sphere.
 */
export function buildTelemetrySphereLines(latCount = 6, lonCount = 12, segs = 28) {
  const verts = [];
  for (let i = 1; i <= latCount; i++) {
    const phi = (i / (latCount + 1)) * Math.PI;
    const y = Math.cos(phi);
    const r = Math.sin(phi);
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      verts.push(r * Math.cos(a0), y, r * Math.sin(a0), r * Math.cos(a1), y, r * Math.sin(a1));
    }
  }
  for (let j = 0; j < lonCount; j++) {
    const theta = (j / lonCount) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    for (let s = 0; s < segs; s++) {
      const p0 = (s / segs) * Math.PI;
      const p1 = ((s + 1) / segs) * Math.PI;
      verts.push(
        Math.sin(p0) * cosT, Math.cos(p0), Math.sin(p0) * sinT,
        Math.sin(p1) * cosT, Math.cos(p1), Math.sin(p1) * sinT,
      );
    }
  }
  return new Float32Array(verts);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Paint a crisp 2D canvas texture for one of the 4 curved 3D glass panels.
 */
export function renderPanelCanvas(canvas, panel, state) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Spatial glass card background
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, 'rgba(9, 18, 38, 0.90)');
  grad.addColorStop(1, 'rgba(6, 13, 28, 0.94)');
  drawRoundedRect(ctx, 8, 8, w - 16, h - 16, 26);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = state.hoveredPanelId === panel.id ? 5 : 3;
  ctx.strokeStyle = state.hoveredPanelId === panel.id ? '#ffffff' : panel.accent;
  ctx.stroke();

  // Top accent bar
  ctx.fillStyle = panel.accent;
  ctx.fillRect(36, 26, 110, 5);

  ctx.fillStyle = '#e2f1ff';
  ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(panel.title, 36, 68);

  if (panel.id === 'workflow-canvas') {
    const { snapshot, linkMode, linkSourceId, xrModeLabel } = state;
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `Scenario: ${snapshot.scenario.name}  •  Runtime: ${xrModeLabel}  •  Mode: ${snapshot.byok.mode}`,
      36,
      104,
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = '400 18px "Segoe UI", system-ui, sans-serif';
    const descLines = wrapText(ctx, snapshot.scenario.summary, w - 72);
    descLines.slice(0, 2).forEach((ln, idx) => ctx.fillText(ln, 36, 136 + idx * 24));

    // Wave pills
    const waves = snapshot.waves || [];
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    let px = 36;
    waves.forEach((wave, wi) => {
      const active = wi === snapshot.activeWaveIndex;
      const done = wi < snapshot.activeWaveIndex || (snapshot.runCount > 0 && !snapshot.isRunning);
      const pillW = 148;
      drawRoundedRect(ctx, px, 194, pillW, 38, 12);
      ctx.fillStyle = active
        ? 'rgba(251, 191, 36, 0.28)'
        : done
          ? 'rgba(52, 211, 153, 0.22)'
          : 'rgba(56, 232, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = active ? '#fbbf24' : done ? '#34d399' : '#38e8ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`WAVE ${wi + 1} (${wave.length})`, px + 16, 219);
      px += pillW + 14;
    });

    // Selected node inspection card
    const sel = snapshot.nodes.find((n) => n.id === snapshot.selectedNodeId) || snapshot.nodes[0];
    drawRoundedRect(ctx, 36, 254, w - 72, 260, 18);
    ctx.fillStyle = 'rgba(15, 29, 58, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (sel) {
      const roleMeta = AGENT_ROLES[sel.role] || AGENT_ROLES.ANALYST;
      ctx.fillStyle = roleMeta.hex;
      ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`[${roleMeta.badge}] ${sel.label}  (${sel.status.toUpperCase()})`, 58, 296);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `3D Pose: (${sel.pos[0].toFixed(2)}, ${sel.pos[1].toFixed(2)}, ${sel.pos[2].toFixed(2)}) m   •   Conf: ${(sel.confidence * 100).toFixed(0)}%   •   Hash: ${sel.lastHash || 'PENDING'}`,
        58,
        332,
      );

      ctx.fillStyle = '#94a3b8';
      ctx.font = '400 18px "Segoe UI", system-ui, sans-serif';
      const promptLines = wrapText(ctx, `Directive: ${sel.prompt}`, w - 120);
      promptLines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 58, 368 + i * 25));

      ctx.fillStyle = '#a7f3d0';
      ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
      const outText = sel.lastOutput || 'Awaiting spatial execution — aim at RUN ALL or STEP WAVE on dock.';
      const outLines = wrapText(ctx, `Output: ${outText}`, w - 120);
      outLines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 58, 434 + i * 26));
    }

    // Bottom interaction guidance strip
    drawRoundedRect(ctx, 36, 536, w - 72, 108, 16);
    ctx.fillStyle = linkMode ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 232, 255, 0.10)';
    ctx.fill();
    ctx.strokeStyle = linkMode ? '#fbbf24' : 'rgba(56, 232, 255, 0.45)';
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      linkMode
        ? `LINK MODE ACTIVE — Source: ${linkSourceId || 'Pick source 3D orb'} -> Pick target 3D orb (Cycle Guard ON)`
        : 'SPATIAL INTERACTION: Click/Pinch 3D orbs to inspect • Drag orb to reposition in 3D • WASD/Mouse 6DoF',
      56,
      580,
    );
    ctx.fillStyle = '#93c5fd';
    ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `Graph Integrity: ${snapshot.nodes.length} Agents | ${snapshot.edges.length} Directed Links | ${snapshot.telemetry.cycleBlocks} Cycles Blocked | Zero Cookies/Storage`,
      56,
      618,
    );
  } else if (panel.id === 'decision-trace') {
    const entries = (state.snapshot.trace || []).slice(-11).reverse();
    ctx.fillStyle = '#c4b5fd';
    ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Auditable DAG Execution Log (${state.snapshot.trace.length} entries)`, 36, 104);

    let y = 148;
    for (const entry of entries) {
      const badgeColor =
        entry.level === 'CYCLE_BLOCKED'
          ? '#f87171'
          : entry.level === 'COMPLETE' || entry.level === 'AGENT_OK' || entry.level === 'BYOK_OK'
            ? '#34d399'
            : entry.level === 'WARN'
              ? '#fbbf24'
              : '#60a5fa';
      ctx.fillStyle = badgeColor;
      ctx.font = '700 16px "Consolas", monospace';
      ctx.fillText(`${entry.timestamp} [${entry.level}] ${entry.agentId} #${entry.hash}`, 36, y);
      y += 21;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '400 16px "Segoe UI", system-ui, sans-serif';
      const trimmed = entry.message.length > 78 ? `${entry.message.slice(0, 75)}...` : entry.message;
      ctx.fillText(trimmed, 36, y);
      y += 26;
      if (y > h - 32) break;
    }
  } else if (panel.id === 'telemetry-panel') {
    const { snapshot, fps, renderBackend, capabilities } = state;
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Real-Time 6DoF Spatial Telemetry  •  ${renderBackend}`, 36, 104);

    const metrics = [
      ['FRAME RATE', `${Math.round(fps || 60)} FPS`],
      ['AVG CONFIDENCE', `${(snapshot.telemetry.avgConfidence * 100).toFixed(1)} %`],
      ['DAG LATENCY', `${snapshot.telemetry.totalLatencyMs} ms`],
      ['COMPLETED RUNS', `${snapshot.runCount}`],
      ['ACTIVE LINKS', `${snapshot.edges.length} edges`],
      ['CYCLE GUARDS', `${snapshot.telemetry.cycleBlocks} blocked`],
    ];

    metrics.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 36 + col * 418;
      const by = 136 + row * 116;
      drawRoundedRect(ctx, bx, by, 396, 98, 16);
      ctx.fillStyle = 'rgba(12, 28, 48, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(k, bx + 20, by + 34);
      ctx.fillStyle = '#ecfdf5';
      ctx.font = '700 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(v, bx + 20, by + 76);
    });

    // WebXR / PICO capabilities summary
    drawRoundedRect(ctx, 36, 496, w - 72, 148, 16);
    ctx.fillStyle = 'rgba(8, 22, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.4)';
    ctx.stroke();

    ctx.fillStyle = '#38e8ff';
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PICO OS 6 / WEBXR CAPABILITY MATRIX', 56, 530);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 18px "Consolas", monospace';
    ctx.fillText(`WebXR API: ${capabilities.hasWebXR ? 'READY' : 'DESKTOP 6DoF FALLBACK'}  |  AR Passthrough: ${capabilities.immersiveAR ? 'YES' : 'NO'}`, 56, 566);
    ctx.fillText(`VR Stereo: ${capabilities.immersiveVR ? 'YES' : 'EMULATED'}  |  PICO Runtime: ${capabilities.isPico ? 'DETECTED' : 'STANDARD'}`, 56, 598);
    ctx.fillText(`Storage Footprint: 0 B cookies, 0 B web storage, 0 CDN`, 56, 628);
  } else if (panel.id === 'tool-dock') {
    const { linkMode, hoveredDockButtonId } = state;
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('AIM LASER / GAZE / CLICK DIRECTLY ON 3D DOCK BUTTONS', 340, 62);

    for (const btn of DOCK_BUTTONS) {
      const bx = btn.u0 * w;
      const by = btn.v0 * h;
      const bw = (btn.u1 - btn.u0) * w;
      const bh = (btn.v1 - btn.v0) * h;
      const isActive = (btn.id === 'link' && linkMode) || hoveredDockButtonId === btn.id;

      drawRoundedRect(ctx, bx, by, bw, bh, 18);
      ctx.fillStyle = isActive ? btn.color : 'rgba(15, 29, 54, 0.92)';
      ctx.fill();
      ctx.lineWidth = isActive ? 4 : 2.5;
      ctx.strokeStyle = btn.color;
      ctx.stroke();

      ctx.fillStyle = isActive ? '#06101f' : '#f8fafc';
      ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
      const tw = ctx.measureText(btn.label).width;
      ctx.fillText(btn.label, bx + (bw - tw) * 0.5, by + bh * 0.58);
    }
  }
}
