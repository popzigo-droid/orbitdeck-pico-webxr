/**
 * OrbitDeck Spatial AI — Native WebGL 2 Stereo/WebXR Renderer (with Canvas2D 3D Fallback)
 * Zero external libraries. GLSL ES 3.00 shaders for curved glass panels, 3D agent orbs,
 * Bezier data flows, rotating Live Telemetry Sphere, and controller/gaze laser beams.
 */

import { cubicBezier3D, mat4, quat, vec3 } from './math3d.mjs';
import {
  buildCurvedPanelMesh,
  buildSpatialGridLines,
  buildSphereMesh,
  buildTelemetrySphereLines,
  renderPanelCanvas,
  SPATIAL_PANELS,
  TELEMETRY_SPHERE_CENTER,
  TELEMETRY_SPHERE_RADIUS,
} from './spatial-panels.mjs';
import { AGENT_ROLES } from './workflow-engine.mjs';

const PANEL_VS = `#version 300 es
precision highp float;
in vec3 aPos;
in vec2 aUv;
uniform mat4 uViewProj;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const PANEL_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uHighlight;
out vec4 fragColor;
void main() {
  vec4 tex = texture(uTex, vUv);
  float edgeX = min(vUv.x, 1.0 - vUv.x);
  float edgeY = min(vUv.y, 1.0 - vUv.y);
  float rim = smoothstep(0.05, 0.0, min(edgeX, edgeY)) * (0.28 + 0.35 * uHighlight);
  vec3 col = tex.rgb + vec3(0.22, 0.78, 1.0) * rim;
  fragColor = vec4(col, tex.a * 0.96);
}`;

const NODE_VS = `#version 300 es
precision highp float;
in vec3 aPos;
in vec3 aNormal;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vNormal;
out vec3 vWorldPos;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  gl_Position = uViewProj * wp;
}`;

const NODE_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vWorldPos;
uniform vec3 uColor;
uniform vec3 uCamPos;
uniform float uPulse;
uniform float uSelected;
out vec4 fragColor;
void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(vec3(0.35, 1.0, 0.6));
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.18);
  float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.65;
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
  vec3 base = uColor * (0.45 + diff * 0.75) + vec3(spec);
  vec3 rim = mix(uColor, vec3(1.0), 0.55) * fresnel * (0.85 + 0.5 * uPulse + 0.7 * uSelected);
  fragColor = vec4(base + rim, 0.96);
}`;

const LINE_VS = `#version 300 es
precision highp float;
in vec3 aPos;
uniform mat4 uViewProj;
uniform mat4 uModel;
void main() {
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
  gl_PointSize = 6.0;
}`;

const LINE_FS = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 fragColor;
void main() {
  fragColor = uColor;
}`;

function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`GLSL compile error: ${info}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`GLSL link error: ${gl.getProgramInfoLog(prog)}`);
  }
  return prog;
}

export class WebGL2SpatialRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.ctx2d = null;
    this.backend = 'none';
    this.panelResources = new Map();
    this.panelDirty = true;
    this.lastPanelPaintMs = 0;

    try {
      const gl = canvas.getContext('webgl2', {
        antialias: true,
        alpha: true,
        depth: true,
        powerPreference: 'high-performance',
        xrCompatible: true,
      });
      if (gl) {
        this.gl = gl;
        this.backend = 'WebGL 2 (XR-Ready)';
        this.#initGL();
      }
    } catch {
      this.gl = null;
    }

    if (!this.gl) {
      this.ctx2d = canvas.getContext('2d');
      this.backend = 'Canvas2D 3D Fallback';
    }
  }

  #initGL() {
    const gl = this.gl;
    this.panelProg = createProgram(gl, PANEL_VS, PANEL_FS);
    this.nodeProg = createProgram(gl, NODE_VS, NODE_FS);
    this.lineProg = createProgram(gl, LINE_VS, LINE_FS);

    // Sphere VAO for agent orbs & data packets
    const sphere = buildSphereMesh(14, 20);
    this.sphereCount = sphere.indices.length;
    this.sphereVao = gl.createVertexArray();
    gl.bindVertexArray(this.sphereVao);

    const sPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sphere.positions, gl.STATIC_DRAW);
    const sPosLoc = gl.getAttribLocation(this.nodeProg, 'aPos');
    gl.enableVertexAttribArray(sPosLoc);
    gl.vertexAttribPointer(sPosLoc, 3, gl.FLOAT, false, 0, 0);

    const sNormBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sNormBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sphere.normals, gl.STATIC_DRAW);
    const sNormLoc = gl.getAttribLocation(this.nodeProg, 'aNormal');
    gl.enableVertexAttribArray(sNormLoc);
    gl.vertexAttribPointer(sNormLoc, 3, gl.FLOAT, false, 0, 0);

    const sIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sphere.indices, gl.STATIC_DRAW);

    // Spatial floor & orbit ring grid VAO
    const gridVerts = buildSpatialGridLines();
    this.gridVertexCount = gridVerts.length / 3;
    this.gridVao = gl.createVertexArray();
    gl.bindVertexArray(this.gridVao);
    const gBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gBuf);
    gl.bufferData(gl.ARRAY_BUFFER, gridVerts, gl.STATIC_DRAW);
    const linePosLoc = gl.getAttribLocation(this.lineProg, 'aPos');
    gl.enableVertexAttribArray(linePosLoc);
    gl.vertexAttribPointer(linePosLoc, 3, gl.FLOAT, false, 0, 0);

    // Rotating 3D Live Telemetry Sphere wireframe VAO
    const telVerts = buildTelemetrySphereLines();
    this.telemetryVertexCount = telVerts.length / 3;
    this.telemetryVao = gl.createVertexArray();
    gl.bindVertexArray(this.telemetryVao);
    const tBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tBuf);
    gl.bufferData(gl.ARRAY_BUFFER, telVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(linePosLoc);
    gl.vertexAttribPointer(linePosLoc, 3, gl.FLOAT, false, 0, 0);

    // Dynamic line VAO for Bezier links & XR laser ray
    this.dynLineVao = gl.createVertexArray();
    gl.bindVertexArray(this.dynLineVao);
    this.dynLineBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynLineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 16384 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(linePosLoc);
    gl.vertexAttribPointer(linePosLoc, 3, gl.FLOAT, false, 0, 0);

    // Curved panel meshes + offscreen 2D canvases + WebGL textures
    const pPosLoc = gl.getAttribLocation(this.panelProg, 'aPos');
    const pUvLoc = gl.getAttribLocation(this.panelProg, 'aUv');
    for (const panel of SPATIAL_PANELS) {
      const mesh = buildCurvedPanelMesh(panel);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(pPosLoc);
      gl.vertexAttribPointer(pPosLoc, 3, gl.FLOAT, false, 0, 0);

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(pUvLoc);
      gl.vertexAttribPointer(pUvLoc, 2, gl.FLOAT, false, 0, 0);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

      const texCanvas = document.createElement('canvas');
      texCanvas.width = panel.texWidth;
      texCanvas.height = panel.texHeight;

      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.panelResources.set(panel.id, {
        panel,
        vao,
        count: mesh.indices.length,
        texCanvas,
        texture,
      });
    }

    gl.bindVertexArray(null);
  }

  markPanelsDirty() {
    this.panelDirty = true;
  }

  resizeIfNeeded(isXR = false) {
    if (isXR) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(320, Math.floor(this.canvas.clientWidth * dpr));
    const targetH = Math.max(240, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  #syncPanelTextures(renderState, nowMs) {
    if (!this.gl) return;
    if (!this.panelDirty && nowMs - this.lastPanelPaintMs < 240) return;
    this.panelDirty = false;
    this.lastPanelPaintMs = nowMs;
    const gl = this.gl;
    for (const res of this.panelResources.values()) {
      renderPanelCanvas(res.texCanvas, res.panel, renderState);
      gl.bindTexture(gl.TEXTURE_2D, res.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, res.texCanvas);
    }
  }

  renderFrame(views, renderState, timeSec) {
    if (this.gl) {
      this.#renderWebGL2(views, renderState, timeSec);
    } else if (this.ctx2d) {
      this.#renderCanvas2DFallback(views[0], renderState, timeSec);
    }
  }

  #renderWebGL2(views, renderState, timeSec) {
    const gl = this.gl;
    this.#syncPanelTextures(renderState, timeSec * 1000);

    const passthrough = Boolean(renderState.isPassthroughAR);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    if (passthrough) {
      gl.clearColor(0, 0, 0, 0);
    } else {
      gl.clearColor(0.02, 0.038, 0.082, 1.0);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const ident = mat4.identity();
    const { snapshot, hoveredNodeId, hoveredPanelId, activeRay } = renderState;
    const nodeMap = new Map(snapshot.nodes.map((n) => [n.id, n]));

    // Build Bezier curves for directed links
    const linkSegments = [];
    const packetPositions = [];
    for (let ei = 0; ei < snapshot.edges.length; ei++) {
      const e = snapshot.edges[ei];
      const a = nodeMap.get(e.from);
      const b = nodeMap.get(e.to);
      if (!a || !b) continue;
      const p0 = a.pos;
      const p3 = b.pos;
      const mid = [
        (p0[0] + p3[0]) * 0.5,
        (p0[1] + p3[1]) * 0.5 + 0.14,
        (p0[2] + p3[2]) * 0.5 + 0.16,
      ];
      const p1 = vec3.lerp(p0, mid, 0.72);
      const p2 = vec3.lerp(p3, mid, 0.72);
      const steps = 16;
      for (let s = 0; s < steps; s++) {
        const q0 = cubicBezier3D(p0, p1, p2, p3, s / steps);
        const q1 = cubicBezier3D(p0, p1, p2, p3, (s + 1) / steps);
        linkSegments.push(q0[0], q0[1], q0[2], q1[0], q1[1], q1[2]);
      }
      const speed = e.active || snapshot.isRunning ? 0.65 : 0.24;
      const phase = (timeSec * speed + ei * 0.21) % 1.0;
      const pkt = cubicBezier3D(p0, p1, p2, p3, phase);
      packetPositions.push({ pos: pkt, active: e.active || snapshot.isRunning });
    }

    const linkVerts = new Float32Array(linkSegments);

    // Telemetry Sphere transform
    const spinQ = quat.fromEuler(0.25 * Math.sin(timeSec * 0.4), timeSec * 0.55, 0.12);
    const telModel = mat4.fromRotationTranslationScale(spinQ, TELEMETRY_SPHERE_CENTER, [
      TELEMETRY_SPHERE_RADIUS,
      TELEMETRY_SPHERE_RADIUS,
      TELEMETRY_SPHERE_RADIUS,
    ]);

    for (const view of views) {
      const vp = view.viewport;
      gl.viewport(vp.x, vp.y, vp.width, vp.height);
      const viewProj = mat4.multiply(view.projectionMatrix, view.viewMatrix);

      // 1. Floor grid & orbital rings (hidden in passthrough AR to keep room clean)
      if (!passthrough) {
        gl.useProgram(this.lineProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uViewProj'), false, viewProj);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uModel'), false, ident);
        gl.uniform4f(gl.getUniformLocation(this.lineProg, 'uColor'), 0.14, 0.36, 0.58, 0.34);
        gl.bindVertexArray(this.gridVao);
        gl.drawArrays(gl.LINES, 0, this.gridVertexCount);
      }

      // 2. Rotating 3D Live Telemetry Sphere
      gl.useProgram(this.lineProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uViewProj'), false, viewProj);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uModel'), false, telModel);
      const telGlow = snapshot.isRunning ? 0.95 : 0.65;
      gl.uniform4f(gl.getUniformLocation(this.lineProg, 'uColor'), 0.2, 0.9, 0.68, telGlow);
      gl.bindVertexArray(this.telemetryVao);
      gl.drawArrays(gl.LINES, 0, this.telemetryVertexCount);

      // 3. Curved 3D Glass Panels
      gl.useProgram(this.panelProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.panelProg, 'uViewProj'), false, viewProj);
      const texLoc = gl.getUniformLocation(this.panelProg, 'uTex');
      const hiLoc = gl.getUniformLocation(this.panelProg, 'uHighlight');
      gl.uniform1i(texLoc, 0);
      gl.activeTexture(gl.TEXTURE0);

      for (const res of this.panelResources.values()) {
        gl.bindVertexArray(res.vao);
        gl.bindTexture(gl.TEXTURE_2D, res.texture);
        gl.uniform1f(hiLoc, hoveredPanelId === res.panel.id ? 1.0 : 0.0);
        gl.drawElements(gl.TRIANGLES, res.count, gl.UNSIGNED_SHORT, 0);
      }

      // 4. Directed Bezier data links
      if (linkVerts.length > 0) {
        gl.useProgram(this.lineProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uViewProj'), false, viewProj);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uModel'), false, ident);
        gl.uniform4f(gl.getUniformLocation(this.lineProg, 'uColor'), 0.32, 0.85, 1.0, 0.78);
        gl.bindVertexArray(this.dynLineVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dynLineBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, linkVerts);
        gl.drawArrays(gl.LINES, 0, linkVerts.length / 3);
      }

      // 5. 3D Agent Node Spheres + Data Pulses + Telemetry Core
      gl.useProgram(this.nodeProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.nodeProg, 'uViewProj'), false, viewProj);
      gl.uniform3fv(gl.getUniformLocation(this.nodeProg, 'uCamPos'), view.cameraPos);
      const uModelLoc = gl.getUniformLocation(this.nodeProg, 'uModel');
      const uColorLoc = gl.getUniformLocation(this.nodeProg, 'uColor');
      const uPulseLoc = gl.getUniformLocation(this.nodeProg, 'uPulse');
      const uSelLoc = gl.getUniformLocation(this.nodeProg, 'uSelected');
      gl.bindVertexArray(this.sphereVao);

      // Core inside Telemetry Sphere
      const coreScale = 0.095 + 0.018 * Math.sin(timeSec * 3.4);
      const coreModel = mat4.fromRotationTranslationScale(quat.identity(), TELEMETRY_SPHERE_CENTER, [
        coreScale, coreScale, coreScale,
      ]);
      gl.uniformMatrix4fv(uModelLoc, false, coreModel);
      gl.uniform3f(uColorLoc, 0.2, 0.92, 0.68);
      gl.uniform1f(uPulseLoc, 0.8);
      gl.uniform1f(uSelLoc, 0.4);
      gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);

      for (let ni = 0; ni < snapshot.nodes.length; ni++) {
        const node = snapshot.nodes[ni];
        const isSel = node.id === snapshot.selectedNodeId;
        const isHover = node.id === hoveredNodeId;
        const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.6 + ni * 1.1);
        const r = isSel ? 0.118 : isHover ? 0.11 : 0.095;
        const bobY = node.pos[1] + Math.sin(timeSec * 1.8 + ni) * 0.012;
        const model = mat4.fromRotationTranslationScale(quat.identity(), [node.pos[0], bobY, node.pos[2]], [r, r, r]);
        let col = (AGENT_ROLES[node.role] || AGENT_ROLES.ANALYST).color;
        if (node.status === 'running') col = [1.0, 0.78, 0.16];
        else if (node.status === 'done') col = [0.22, 0.92, 0.62];

        gl.uniformMatrix4fv(uModelLoc, false, model);
        gl.uniform3fv(uColorLoc, col);
        gl.uniform1f(uPulseLoc, node.status === 'running' ? 1.0 : pulse * 0.45);
        gl.uniform1f(uSelLoc, isSel || isHover ? 1.0 : 0.0);
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
      }

      // Travelling data-flow photon spheres along Bezier edges
      for (const pkt of packetPositions) {
        const r = pkt.active ? 0.032 : 0.022;
        const m = mat4.fromRotationTranslationScale(quat.identity(), pkt.pos, [r, r, r]);
        gl.uniformMatrix4fv(uModelLoc, false, m);
        gl.uniform3f(uColorLoc, pkt.active ? 1.0 : 0.35, pkt.active ? 0.88 : 0.92, pkt.active ? 0.25 : 1.0);
        gl.uniform1f(uPulseLoc, 1.0);
        gl.uniform1f(uSelLoc, 0.6);
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
      }

      // 6. Active Spatial Ray / XR Controller Laser Beam
      if (activeRay && activeRay.showBeam) {
        const end = activeRay.hitPoint || vec3.add(activeRay.origin, vec3.scale(activeRay.direction, 3.8));
        const rayVerts = new Float32Array([
          activeRay.origin[0], activeRay.origin[1], activeRay.origin[2],
          end[0], end[1], end[2],
        ]);
        gl.useProgram(this.lineProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uViewProj'), false, viewProj);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uModel'), false, ident);
        gl.uniform4f(gl.getUniformLocation(this.lineProg, 'uColor'), 0.98, 0.85, 0.28, 0.92);
        gl.bindVertexArray(this.dynLineVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dynLineBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, rayVerts);
        gl.drawArrays(gl.LINES, 0, 2);
      }
    }

    gl.bindVertexArray(null);
  }

  #renderCanvas2DFallback(view, renderState, timeSec) {
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#050b18';
    ctx.fillRect(0, 0, w, h);

    const viewProj = mat4.multiply(view.projectionMatrix, view.viewMatrix);
    const project = (pt) => {
      const clip = vec3.transformMat4(pt, viewProj);
      return {
        x: (clip[0] * 0.5 + 0.5) * w,
        y: (0.5 - clip[1] * 0.5) * h,
        z: clip[2],
      };
    };

    const { snapshot } = renderState;
    const nodeMap = new Map(snapshot.nodes.map((n) => [n.id, n]));

    ctx.strokeStyle = 'rgba(56, 232, 255, 0.55)';
    ctx.lineWidth = 2;
    for (const e of snapshot.edges) {
      const a = nodeMap.get(e.from);
      const b = nodeMap.get(e.to);
      if (!a || !b) continue;
      const pa = project(a.pos);
      const pb = project(b.pos);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    for (const n of snapshot.nodes) {
      const p = project(n.pos);
      const role = AGENT_ROLES[n.role] || AGENT_ROLES.ANALYST;
      ctx.fillStyle = n.status === 'done' ? '#34d399' : role.hex;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18 + Math.sin(timeSec * 3) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 13px sans-serif';
      ctx.fillText(n.label, p.x - 36, p.y - 24);
    }
  }
}
