import type { Quat, Vec3 } from './protocol';

let nextEntitySeq = 1;

export function uid(prefix: string): string {
  return `${prefix}-${(nextEntitySeq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function vecLen(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function vecNorm(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z);
  if (l < 1e-6) return { x: 0, y: 0, z: -1 };
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function rotateVecByQuat(v: Vec3, q: Quat): Vec3 {
  const ix = q.w * v.x + q.y * v.z - q.z * v.y;
  const iy = q.w * v.y + q.z * v.x - q.x * v.z;
  const iz = q.w * v.z + q.x * v.y - q.y * v.x;
  const iw = -q.x * v.x - q.y * v.y - q.z * v.z;
  return {
    x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
  };
}

export function quatFromForwardAndUp(forward: Vec3, upHint: Vec3 = { x: 0, y: 1, z: 0 }): Quat {
  const zAxis = vecNorm({ x: -forward.x, y: -forward.y, z: -forward.z });
  let xAxis = vecCross(upHint, zAxis);
  if (vecLen(xAxis) < 1e-4) {
    xAxis = vecCross({ x: 1, y: 0, z: 0 }, zAxis);
  }
  xAxis = vecNorm(xAxis);
  const yAxis = vecCross(zAxis, xAxis);

  const m00 = xAxis.x,
    m01 = yAxis.x,
    m02 = zAxis.x;
  const m10 = xAxis.y,
    m11 = yAxis.y,
    m12 = zAxis.y;
  const m20 = xAxis.z,
    m21 = yAxis.z,
    m22 = zAxis.z;
  const trace = m00 + m11 + m22;
  let qw = 1,
    qx = 0,
    qy = 0,
    qz = 0;

  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    qw = 0.25 / s;
    qx = (m21 - m12) * s;
    qy = (m02 - m20) * s;
    qz = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  return { x: qx, y: qy, z: qz, w: qw };
}

export function slerpQuat(a: Quat, b: Quat, t: number): Quat {
  let dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const b2 = { ...b };
  if (dot < 0) {
    dot = -dot;
    b2.x = -b2.x;
    b2.y = -b2.y;
    b2.z = -b2.z;
    b2.w = -b2.w;
  }
  if (dot > 0.9995) {
    const x = a.x + t * (b2.x - a.x);
    const y = a.y + t * (b2.y - a.y);
    const z = a.z + t * (b2.z - a.z);
    const w = a.w + t * (b2.w - a.w);
    const l = Math.hypot(x, y, z, w) || 1;
    return { x: x / l, y: y / l, z: z / l, w: w / l };
  }
  const theta0 = Math.acos(clamp(dot, -1, 1));
  const theta = theta0 * t;
  const sinTheta = Math.sin(theta);
  const sinTheta0 = Math.sin(theta0);
  const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  return {
    x: s0 * a.x + s1 * b2.x,
    y: s0 * a.y + s1 * b2.y,
    z: s0 * a.z + s1 * b2.z,
    w: s0 * a.w + s1 * b2.w,
  };
}
