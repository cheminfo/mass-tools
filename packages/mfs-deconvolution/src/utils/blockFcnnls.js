import { fcnnlsVector } from 'ml-fcnnls';
import { Matrix } from 'ml-matrix';

/**
 * Finds the non-negative weights of the formulas that best rebuild the target.
 *
 * - A formula with no peak where the target has one gets 0.
 * - Only the points where a kept formula has a peak are passed to ml-fcnnls.
 * - ml-fcnnls solves each group of formulas that share no peak separately.
 * @param {ArrayLike<number>[]} fullMatrix - The target, then one row per formula, all on the same x.
 * @returns {{ reconstructed: Float64Array, weights: Float64Array }} The rebuilt target and the weight of each formula.
 */
export function blockFcnnls(fullMatrix) {
  const target = fullMatrix[0];
  const nbFormulas = fullMatrix.length - 1;

  const formulas = [];
  const hasPeak = new Uint8Array(target.length);
  for (let formula = 0; formula < nbFormulas; formula++) {
    const row = fullMatrix[formula + 1];
    if (!overlaps(row, target)) continue;
    formulas.push(formula);
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== 0) hasPeak[i] = 1;
    }
  }
  const points = [];
  for (let i = 0; i < target.length; i++) {
    if (hasPeak[i] === 1) points.push(i);
  }

  // One row per point, one column per formula.
  const X = new Matrix(points.length, formulas.length);
  const y = new Array(points.length);
  for (let j = 0; j < formulas.length; j++) {
    const row = fullMatrix[formulas[j] + 1];
    for (let i = 0; i < points.length; i++) {
      const value = row[points[i]];
      if (value !== 0) X.set(i, j, value);
    }
  }
  for (let i = 0; i < points.length; i++) {
    y[i] = target[points[i]];
  }

  const weights = new Float64Array(nbFormulas);
  if (formulas.length > 0) {
    const { K } = fcnnlsVector(X, y);
    for (let j = 0; j < formulas.length; j++) {
      weights[formulas[j]] = K.get(j, 0);
    }
  }

  const reconstructed = new Float64Array(target.length);
  for (let j = 0; j < formulas.length; j++) {
    const weight = weights[formulas[j]];
    if (weight === 0) continue;
    const row = fullMatrix[formulas[j] + 1];
    for (let i = 0; i < points.length; i++) {
      reconstructed[points[i]] += weight * row[points[i]];
    }
  }
  return { reconstructed, weights };
}

function overlaps(row, target) {
  for (let i = 0; i < row.length; i++) {
    if (row[i] !== 0 && target[i] !== 0) return true;
  }
  return false;
}
