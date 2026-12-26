/**
 * OrbitDeck Spatial AI — W3C WebXR Device API Bridge + PICO OS 6 / WebSpatial Detector + 6DoF Desktop Rig
 */

import { mat4, quat, vec3 } from './math3d.mjs';
import { EYE_HEIGHT } from './spatial-panels.mjs';

/**
 * Detect WebXR, AR passthrough, VR stereo, and PICO OS 6 / WebSpatial capabilities.
 * Safe to invoke in both Browser and Node.js test environments.
 */
export async function detectSpatialCapabilities(env = globalThis) {
  const nav = env?.navigator || {};
  const ua = String(nav.userAgent || '');
  const xr = nav.xr || null;
  const isPico = /PICO|PicoBrowser|ByteDance.*XR/i.test(ua);
  const hasWebSpatial = Boolean(env?.__webspatial__ || env?.WebSpatial || /WebSpatial/i.test(ua));

  const caps = {
    hasWebXR: Boolean(xr && typeof xr.isSessionSupported === 'function'),
    immersiveAR: false,
    immersiveVR: false,
    inlineXR: false,
    isPico,
    hasWebSpatial,
    recommendedMode: 'desktop-6dof',
  };

  if (caps.hasWebXR) {
    try {
      caps.immersiveAR = Boolean(await xr.isSessionSupported('immersive-ar'));
    } catch {
      caps.immersiveAR = false;
    }
    try {
      caps.immersiveVR = Boolean(await xr.isSessionSupported('immersive-vr'));
    } catch {
      caps.immersiveVR = false;
    }
    try {
      caps.inlineXR = Boolean(await xr.isSessionSupported('inline'));
    } catch {
      caps.inlineXR = false;
    }
  }

  if (caps.immersiveAR) caps.recommendedMode = 'immersive-ar';
  else if (caps.immersiveVR) caps.recommendedMode = 'immersive-vr';
  else if (caps.hasWebSpatial) caps.recommendedMode = 'webspatial-window';
  else caps.recommendedMode = 'desktop-6dof';

  return caps;
}

/**
 * 6DoF Camera Rig for desktop & PICO Emulator preview (WASD/QE + Mouse Look + Orbit Reset).
 */
export class Desktop6DoFCamera {
  constructor() {
    this.reset();
    this.keys = new Set();
  }

  reset() {
    this.position = vec3.create(0, EYE_HEIGHT, 0.55);
    this.yaw = 0; // 0 looks straight toward -Z
    this.pitch = -0.05;
    this.fovRad = (62 * Math.PI) / 180;
    this.near = 0.05;
    this.far = 40.0;
  }

  rotateBy(deltaYaw, deltaPitch) {
    this.yaw += deltaYaw;
    this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch + deltaPitch));
  }

  getForward() {
    const q = quat.fromEuler(this.pitch, this.yaw, 0);
    return vec3.normalize(quat.rotateVec3(q, [0, 0, -1]));
  }

  getRight() {
    const q = quat.fromEuler(0, this.yaw, 0);
    return vec3.normalize(quat.rotateVec3(q, [1, 0, 0]));
  }

  update(dtSec) {
    const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 2.6 : 1.35;
    const step = speed * Math.min(dtSec, 0.05);
    const fwd = this.getForward();
    const right = this.getRight();

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      this.position = vec3.add(this.position, vec3.scale(fwd, step));
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      this.position = vec3.sub(this.position, vec3.scale(fwd, step));
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      this.position = vec3.add(this.position, vec3.scale(right, step));
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      this.position = vec3.sub(this.position, vec3.scale(right, step));
    }
    if (this.keys.has('KeyE')) {
      this.position[1] += step;
    }
    if (this.keys.has('KeyQ')) {
      this.position[1] -= step;
    }

    // Keep user comfortably inside orbital workspace volume
    this.position[0] = Math.max(-2.2, Math.min(2.2, this.position[0]));
    this.position[1] = Math.max(0.55, Math.min(2.6, this.position[1]));
    this.position[2] = Math.max(-1.4, Math.min(2.6, this.position[2]));
  }

  getDesktopView(canvasWidth, canvasHeight) {
    const aspect = Math.max(canvasWidth, 1) / Math.max(canvasHeight, 1);
    const projectionMatrix = mat4.perspective(this.fovRad, aspect, this.near, this.far);
    const target = vec3.add(this.position, this.getForward());
    const viewMatrix = mat4.lookAt(this.position, target, [0, 1, 0]);
    return {
      viewport: { x: 0, y: 0, width: canvasWidth, height: canvasHeight },
      projectionMatrix,
      viewMatrix,
      cameraPos: vec3.clone(this.position),
    };
  }
}

/**
 * Manages optional native WebXR immersive-ar / immersive-vr sessions and controller/pinch rays.
 */
export class WebXRBridge {
  constructor({ onSessionChange, onSelectStart, onSelectEnd, onSqueeze } = {}) {
    this.session = null;
    this.sessionMode = null;
    this.refSpace = null;
    this.onSessionChange = onSessionChange || (() => {});
    this.onSelectStart = onSelectStart || (() => {});
    this.onSelectEnd = onSelectEnd || (() => {});
    this.onSqueeze = onSqueeze || (() => {});
  }

  get isActive() {
    return Boolean(this.session);
  }

  get isPassthroughAR() {
    return this.sessionMode === 'immersive-ar';
  }

  async enterXR(gl, preferredMode = 'immersive-vr') {
    if (!globalThis.navigator?.xr) {
      throw new Error('WebXR Device API unavailable in this browser');
    }
    if (!gl) {
      throw new Error('WebGL 2 context required for WebXR immersive sessions');
    }
    if (this.session) {
      await this.exitXR();
    }

    const mode = preferredMode;
    const sessionInit = {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
    };

    const session = await globalThis.navigator.xr.requestSession(mode, sessionInit);
    try {
      if (typeof gl.makeXRCompatible === 'function') {
        await gl.makeXRCompatible();
      }
      const baseLayer = new globalThis.XRWebGLLayer(session, gl);
      session.updateRenderState({ baseLayer });

      let refSpace;
      try {
        refSpace = await session.requestReferenceSpace('local-floor');
      } catch {
        refSpace = await session.requestReferenceSpace('local');
      }

      session.addEventListener('end', () => {
        this.session = null;
        this.sessionMode = null;
        this.refSpace = null;
        this.onSessionChange({ active: false, mode: null });
      });

      session.addEventListener('selectstart', (ev) => this.onSelectStart(ev));
      session.addEventListener('selectend', (ev) => this.onSelectEnd(ev));
      session.addEventListener('squeeze', (ev) => this.onSqueeze(ev));

      this.session = session;
      this.sessionMode = mode;
      this.refSpace = refSpace;
      this.onSessionChange({ active: true, mode });
      return session;
    } catch (err) {
      await session.end().catch(() => {});
      this.session = null;
      this.sessionMode = null;
      this.refSpace = null;
      throw err;
    }
  }

  async exitXR() {
    if (this.session) {
      const s = this.session;
      this.session = null;
      this.sessionMode = null;
      this.refSpace = null;
      await s.end();
    }
  }

  /**
   * Extract primary controller / hand-pinch 3D ray from an XRFrame.
   */
  extractPrimaryRay(frame) {
    if (!this.session || !this.refSpace) return null;
    for (const source of this.session.inputSources) {
      if (!source.targetRaySpace) continue;
      const pose = frame.getPose(source.targetRaySpace, this.refSpace);
      if (!pose) continue;
      const p = pose.transform.position;
      const o = pose.transform.orientation;
      const origin = vec3.create(p.x, p.y, p.z);
      const direction = vec3.normalize(quat.rotateVec3([o.x, o.y, o.z, o.w], [0, 0, -1]));
      return {
        origin,
        direction,
        handedness: source.handedness || 'right',
        showBeam: true,
      };
    }
    return null;
  }
}
