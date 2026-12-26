/** Three numbers along the headphone's own axes (TASK-627). */
export type Vec3 = readonly [number, number, number];

export function dot(one: Vec3, other: Vec3): number {
  return one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
}

export function cross(one: Vec3, other: Vec3): Vec3 {
  return [
    one[1] * other[2] - one[2] * other[1],
    one[2] * other[0] - one[0] * other[2],
    one[0] * other[1] - one[1] * other[0],
  ];
}

export function plus(one: Vec3, other: Vec3): Vec3 {
  return [one[0] + other[0], one[1] + other[1], one[2] + other[2]];
}

export function minus(one: Vec3, other: Vec3): Vec3 {
  return [one[0] - other[0], one[1] - other[1], one[2] - other[2]];
}

export function scaled(one: Vec3, by: number): Vec3 {
  return [one[0] * by, one[1] * by, one[2] * by];
}

export function length(one: Vec3): number {
  return Math.hypot(one[0], one[1], one[2]);
}

/** The same direction, one long; null for a vector with no length. */
export function unit(one: Vec3): Vec3 | null {
  const size = length(one);
  return size > 1e-12 ? scaled(one, 1 / size) : null;
}

/** What is left of `one` across `axis` (one long): its part along the
 * axis taken away. */
export function across(one: Vec3, axis: Vec3): Vec3 {
  return minus(one, scaled(axis, dot(one, axis)));
}

export type MainAxis = {
  /** One long. Which of its two ways it points says nothing: the largest
   * of its three numbers is positive. */
  axis: Vec3;
  /** How much of the vectors lies along it, from a third (every way the
   * same) to 1 (all along it). */
  share: number;
};

/**
 * The direction the vectors lie along most, in the mean of their squares
 * (their first principal axis, through zero): for rotations a second, the
 * axis the thing turns around most. Null when they are all zero.
 */
export function mainAxis(vectors: readonly Vec3[]): MainAxis | null {
  // The mean of v vᵀ: symmetric, so six numbers are enough.
  const sums = [0, 0, 0, 0, 0, 0];
  for (const [x, y, z] of vectors) {
    sums[0] += x * x;
    sums[1] += x * y;
    sums[2] += x * z;
    sums[3] += y * y;
    sums[4] += y * z;
    sums[5] += z * z;
  }
  const total = sums[0] + sums[3] + sums[5];
  if (vectors.length === 0 || !(total > 0)) {
    return null;
  }
  const matrix = [
    [sums[0], sums[1], sums[2]],
    [sums[1], sums[3], sums[4]],
    [sums[2], sums[4], sums[5]],
  ];
  // Jacobi's turns: each takes one number off the diagonal to zero, the
  // columns of `turned` end up as the axes of the matrix.
  const turned = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 32; sweep += 1) {
    const off = matrix[0][1] ** 2 + matrix[0][2] ** 2 + matrix[1][2] ** 2;
    if (off <= 1e-24 * total * total) {
      break;
    }
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ]) {
      if (matrix[p][q] === 0) {
        continue;
      }
      const theta = (matrix[q][q] - matrix[p][p]) / (2 * matrix[p][q]);
      const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.hypot(theta, 1));
      const c = 1 / Math.hypot(t, 1);
      const s = t * c;
      for (const rows of [matrix, turned]) {
        for (const row of rows) {
          const atP = row[p];
          const atQ = row[q];
          row[p] = c * atP - s * atQ;
          row[q] = s * atP + c * atQ;
        }
      }
      for (let k = 0; k < 3; k += 1) {
        const atP = matrix[p][k];
        const atQ = matrix[q][k];
        matrix[p][k] = c * atP - s * atQ;
        matrix[q][k] = s * atP + c * atQ;
      }
    }
  }
  let best = 0;
  for (let k = 1; k < 3; k += 1) {
    if (matrix[k][k] > matrix[best][best]) {
      best = k;
    }
  }
  const found = unit([turned[0][best], turned[1][best], turned[2][best]]);
  if (found === null) {
    return null;
  }
  let largest = 0;
  for (let k = 1; k < 3; k += 1) {
    if (Math.abs(found[k]) > Math.abs(found[largest])) {
      largest = k;
    }
  }
  return {
    axis: found[largest] < 0 ? scaled(found, -1) : found,
    share: Math.min(1, Math.max(0, matrix[best][best] / total)),
  };
}
