/**
 * OrbitDeck Spatial AI — Zero-Dependency 3D Math, Quaternions & Spatial Raycast Engine
 * Column-major Float32Array matrices aligned with WebGL 2 and W3C WebXR Pose transforms.
 */

export const EPSILON = 1e-6;

export const vec3 = {
  create(x = 0, y = 0, z = 0) {
    return new Float32Array([x, y, z]);
  },

  clone(a) {
    return new Float32Array([a[0], a[1], a[2]]);
  },

  add(a, b) {
    return new Float32Array([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  },

  sub(a, b) {
    return new Float32Array([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
  },

  scale(a, s) {
    return new Float32Array([a[0] * s, a[1] * s, a[2] * s]);
  },

  dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  },

  cross(a, b) {
    return new Float32Array([
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ]);
  },

  lenSq(a) {
    return a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
  },

  len(a) {
    return Math.hypot(a[0], a[1], a[2]);
  },

  dist(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  },

  normalize(a) {
    const l = Math.hypot(a[0], a[1], a[2]);
    if (l < EPSILON) return new Float32Array([0, 0, 0]);
    return new Float32Array([a[0] / l, a[1] / l, a[2] / l]);
  },

  lerp(a, b, t) {
    return new Float32Array([
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ]);
  },

  transformMat4(v, m) {
    const x = v[0], y = v[1], z = v[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const invW = Math.abs(w) > EPSILON ? 1 / w : 1;
    return new Float32Array([
      (m[0] * x + m[4] * y + m[8] * z + m[12]) * invW,
      (m[1] * x + m[5] * y + m[9] * z + m[13]) * invW,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) * invW,
    ]);
  },
};

export const quat = {
  identity() {
    return new Float32Array([0, 0, 0, 1]);
  },

  normalize(q) {
    const l = Math.hypot(q[0], q[1], q[2], q[3]);
    if (l < EPSILON) return new Float32Array([0, 0, 0, 1]);
    return new Float32Array([q[0] / l, q[1] / l, q[2] / l, q[3] / l]);
  },

  fromAxisAngle(axis, rad) {
    const n = vec3.normalize(axis);
    const half = rad * 0.5;
    const s = Math.sin(half);
    return quat.normalize([n[0] * s, n[1] * s, n[2] * s, Math.cos(half)]);
  },

  fromEuler(pitchX, yawY, rollZ) {
    const qy = quat.fromAxisAngle([0, 1, 0], yawY);
    const qx = quat.fromAxisAngle([1, 0, 0], pitchX);
    const qz = quat.fromAxisAngle([0, 0, 1], rollZ);
    return quat.multiply(quat.multiply(qy, qx), qz);
  },

  multiply(a, b) {
    const ax = a[0], ay = a[1], az = a[2], aw = a[3];
    const bx = b[0], by = b[1], bz = b[2], bw = b[3];
    return new Float32Array([
      aw * bx + ax * bw + ay * bz - az * by,
      aw * by - ax * bz + ay * bw + az * bx,
      aw * bz + ax * by - ay * bx + az * bw,
      aw * bw - ax * bx - ay * by - az * bz,
    ]);
  },

  conjugate(q) {
    return new Float32Array([-q[0], -q[1], -q[2], q[3]]);
  },

  rotateVec3(q, v) {
    const qn = quat.normalize(q);
    const qv = [qn[0], qn[1], qn[2]];
    const t = vec3.scale(vec3.cross(qv, v), 2);
    const c = vec3.cross(qv, t);
    return new Float32Array([
      v[0] + qn[3] * t[0] + c[0],
      v[1] + qn[3] * t[1] + c[1],
      v[2] + qn[3] * t[2] + c[2],
    ]);
  },

  slerp(a, b, t) {
    let bx = b[0], by = b[1], bz = b[2], bw = b[3];
    let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
    if (dot < 0) {
      dot = -dot;
      bx = -bx; by = -by; bz = -bz; bw = -bw;
    }
    if (dot > 0.9995) {
      return quat.normalize([
        a[0] + t * (bx - a[0]),
        a[1] + t * (by - a[1]),
        a[2] + t * (bz - a[2]),
        a[3] + t * (bw - a[3]),
      ]);
    }
    const theta0 = Math.acos(Math.min(1, Math.max(-1, dot)));
    const theta = theta0 * t;
    const sinTheta = Math.sin(theta);
    const sinTheta0 = Math.sin(theta0);
    const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
    const s1 = sinTheta / sinTheta0;
    return quat.normalize([
      s0 * a[0] + s1 * bx,
      s0 * a[1] + s1 * by,
      s0 * a[2] + s1 * bz,
      s0 * a[3] + s1 * bw,
    ]);
  },
};

export const mat4 = {
  identity() {
    const m = new Float32Array(16);
    m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
    return m;
  },

  multiply(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      const b0 = b[col * 4];
      const b1 = b[col * 4 + 1];
      const b2 = b[col * 4 + 2];
      const b3 = b[col * 4 + 3];
      out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  },

  perspective(fovyRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovyRad * 0.5);
    const nf = 1.0 / (near - far);
    const out = new Float32Array(16);
    out[0] = f / Math.max(aspect, EPSILON);
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  },

  lookAt(eye, target, up = [0, 1, 0]) {
    const z = vec3.normalize(vec3.sub(eye, target));
    const x = vec3.normalize(vec3.cross(up, z));
    const y = vec3.cross(z, x);
    const out = new Float32Array(16);
    out[0] = x[0]; out[1] = y[0]; out[2] = z[0]; out[3] = 0;
    out[4] = x[1]; out[5] = y[1]; out[6] = z[1]; out[7] = 0;
    out[8] = x[2]; out[9] = y[2]; out[10] = z[2]; out[11] = 0;
    out[12] = -vec3.dot(x, eye);
    out[13] = -vec3.dot(y, eye);
    out[14] = -vec3.dot(z, eye);
    out[15] = 1;
    return out;
  },

  translation(x, y, z) {
    const m = mat4.identity();
    m[12] = x; m[13] = y; m[14] = z;
    return m;
  },

  fromRotationTranslationScale(q, pos, scale = [1, 1, 1]) {
    const [x, y, z, w] = quat.normalize(q);
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const sx = scale[0], sy = scale[1], sz = scale[2];

    const out = new Float32Array(16);
    out[0] = (1 - (yy + zz)) * sx;
    out[1] = (xy + wz) * sx;
    out[2] = (xz - wy) * sx;
    out[3] = 0;
    out[4] = (xy - wz) * sy;
    out[5] = (1 - (xx + zz)) * sy;
    out[6] = (yz + wx) * sy;
    out[7] = 0;
    out[8] = (xz + wy) * sz;
    out[9] = (yz - wx) * sz;
    out[10] = (1 - (xx + yy)) * sz;
    out[11] = 0;
    out[12] = pos[0];
    out[13] = pos[1];
    out[14] = pos[2];
    out[15] = 1;
    return out;
  },

  invert(a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (Math.abs(det) < EPSILON) return null;
    det = 1.0 / det;

    const out = new Float32Array(16);
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  },
};

/**
 * Unproject normalized device coordinates [-1, 1] into a world-space 3D ray.
 */
export function screenToWorldRay(ndcX, ndcY, viewProjMatrix) {
  const invVP = mat4.invert(viewProjMatrix);
  if (!invVP) {
    return { origin: vec3.create(0, 1.45, 0), direction: vec3.create(0, 0, -1) };
  }
  const nearPt = vec3.transformMat4([ndcX, ndcY, -1], invVP);
  const farPt = vec3.transformMat4([ndcX, ndcY, 1], invVP);
  return {
    origin: nearPt,
    direction: vec3.normalize(vec3.sub(farPt, nearPt)),
  };
}

/**
 * Ray-sphere intersection for 3D AI agent nodes and telemetry sphere.
 */
export function intersectRaySphere(rayOrigin, rayDir, center, radius) {
  const oc = vec3.sub(rayOrigin, center);
  const dir = vec3.normalize(rayDir);
  const b = vec3.dot(oc, dir);
  const c = vec3.dot(oc, oc) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  let t = -b - sqrtD;
  if (t < 0) t = -b + sqrtD;
  if (t < 0) return null;
  const point = vec3.add(rayOrigin, vec3.scale(dir, t));
  return { hit: true, t, point };
}

/**
 * Normalize an angle to [-PI, PI].
 */
export function wrapAngle(rad) {
  let a = (rad + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

/**
 * Analytical ray intersection against a vertical curved orbital cylinder panel
 * centered on (0, yCenter, 0) with radius R facing inward toward the user.
 * Angle theta = 0 lies along -Z (x = R*sin(theta), z = -R*cos(theta)).
 */
export function intersectRayCurvedPanel(rayOrigin, rayDir, panel) {
  const dir = vec3.normalize(rayDir);
  const { radius, yawCenter, arcAngle, height, yCenter, tiltX = 0 } = panel;

  // Support tilted bottom dock via local planar approximation when |tiltX| > 0.05
  if (Math.abs(tiltX) > 0.05) {
    const cx = radius * Math.sin(yawCenter);
    const cz = -radius * Math.cos(yawCenter);
    const center = vec3.create(cx, yCenter, cz);
    const qYaw = quat.fromAxisAngle([0, 1, 0], -yawCenter);
    const qTilt = quat.fromAxisAngle([1, 0, 0], tiltX);
    const qPanel = quat.multiply(qYaw, qTilt);
    const normal = vec3.normalize(quat.rotateVec3(qPanel, [0, 0, 1]));
    const right = vec3.normalize(quat.rotateVec3(qPanel, [1, 0, 0]));
    const up = vec3.normalize(quat.rotateVec3(qPanel, [0, 1, 0]));

    const denom = vec3.dot(dir, normal);
    if (Math.abs(denom) < EPSILON) return null;
    const t = vec3.dot(vec3.sub(center, rayOrigin), normal) / denom;
    if (t < 0.05) return null;
    const pt = vec3.add(rayOrigin, vec3.scale(dir, t));
    const rel = vec3.sub(pt, center);
    const width = radius * arcAngle;
    const lx = vec3.dot(rel, right);
    const ly = vec3.dot(rel, up);
    const u = lx / width + 0.5;
    const v = 0.5 - ly / height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return { hit: true, t, point: pt, u, v, panelId: panel.id };
  }

  // Cylinder x^2 + z^2 = R^2
  const a = dir[0] * dir[0] + dir[2] * dir[2];
  if (a < EPSILON) return null;
  const b = 2 * (rayOrigin[0] * dir[0] + rayOrigin[2] * dir[2]);
  const c = rayOrigin[0] * rayOrigin[0] + rayOrigin[2] * rayOrigin[2] - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const sqrtD = Math.sqrt(disc);
  const candidates = [(-b - sqrtD) / (2 * a), (-b + sqrtD) / (2 * a)].filter((t) => t > 0.05);
  candidates.sort((t1, t2) => t1 - t2);

  for (const t of candidates) {
    const pt = vec3.add(rayOrigin, vec3.scale(dir, t));
    const yMin = yCenter - height * 0.5;
    const yMax = yCenter + height * 0.5;
    if (pt[1] < yMin || pt[1] > yMax) continue;

    const theta = Math.atan2(pt[0], -pt[2]);
    const delta = wrapAngle(theta - yawCenter);
    if (Math.abs(delta) > arcAngle * 0.5) continue;

    const u = delta / arcAngle + 0.5;
    const v = (yMax - pt[1]) / height;
    return { hit: true, t, point: pt, u, v, panelId: panel.id };
  }
  return null;
}

/**
 * Project a 3D ray onto an orbital cylinder of radius R (used to smoothly drag AI nodes in 3D).
 */
export function intersectRayOrbitCylinder(rayOrigin, rayDir, radius, yMin = 0.65, yMax = 2.25) {
  const dir = vec3.normalize(rayDir);
  const a = dir[0] * dir[0] + dir[2] * dir[2];
  if (a < EPSILON) return null;
  const b = 2 * (rayOrigin[0] * dir[0] + rayOrigin[2] * dir[2]);
  const c = rayOrigin[0] * rayOrigin[0] + rayOrigin[2] * rayOrigin[2] - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t = (-b + sqrtD) / (2 * a); // far inner wall seen from inside orbit
  if (t < 0.2) return null;
  const pt = vec3.add(rayOrigin, vec3.scale(dir, t));
  pt[1] = Math.min(yMax, Math.max(yMin, pt[1]));
  return pt;
}

/**
 * Evaluate a 3D cubic Bezier curve at parameter t in [0, 1].
 */
export function cubicBezier3D(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return new Float32Array([
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
    uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
  ]);
}
