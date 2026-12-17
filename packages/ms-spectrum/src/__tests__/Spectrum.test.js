import { toBeDeepCloseTo } from 'jest-matcher-deep-close-to';
import { generateSpectrum } from 'spectrum-generator';
import { describe, expect, it, test } from 'vitest';

import { Spectrum, fromText } from '../Spectrum';

expect.extend({ toBeDeepCloseTo });

describe('test Spectrum', () => {
  it('constructor', () => {
    expect(() => {
      // eslint-disable-next-line no-new
      new Spectrum(1);
    }).toThrow('Spectrum data must be an object');
  });

  it('empty data', () => {
    expect(new Spectrum().data).toStrictEqual({ x: [], y: [] });
  });

  it('data to normedY', () => {
    expect(
      new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 1, 1] }).normedY().data,
    ).toStrictEqual({
      x: [1, 2, 3, 4],
      y: Float64Array.from([0.25, 0.25, 0.25, 0.25]),
    });
  });

  it('maxY', () => {
    expect(new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] }).maxY()).toBe(2);
  });

  it('maxY with from-to', () => {
    expect(
      new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] }).maxY({
        from: 1,
        to: 2,
      }),
    ).toBe(1);
  });

  it('info', () => {
    expect(
      new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] }).info,
    ).toStrictEqual({
      minX: 1,
      maxX: 4,
      minY: 1,
      maxY: 2,
    });
  });

  it('sumY', () => {
    let spectrum = new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] });

    expect(spectrum.sumY()).toBe(5);
  });

  it('scaleY', () => {
    expect(
      new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] }).scaleY(100).data,
    ).toStrictEqual({ x: [1, 2, 3, 4], y: [50, 50, 100, 50] });
  });

  it('rescaleX', () => {
    expect(
      new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] }).rescaleX((x) => x ** 2)
        .data,
    ).toStrictEqual({ x: [1, 4, 9, 16], y: [1, 1, 2, 1] });
  });

  it('scaleY invalidates what was derived from the data', () => {
    const spectrum = new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] });

    expect(spectrum.sumY()).toBe(5);
    expect(spectrum.peakPicking()).toHaveLength(4);

    spectrum.scaleY(100);

    expect(spectrum.sumY()).toBe(250);
    expect(spectrum.info).toStrictEqual({
      minX: 1,
      maxX: 4,
      minY: 50,
      maxY: 100,
    });
    expect(spectrum.peakPicking()[2]).toStrictEqual({ x: 3, y: 100, width: 0 });
  });

  it('normedY invalidates what was derived from the data', () => {
    const spectrum = new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] });

    expect(spectrum.sumY()).toBe(5);

    spectrum.normedY();

    expect(spectrum.sumY()).toBeCloseTo(1, 10);
    expect(spectrum.info.maxY).toBeCloseTo(0.4, 10);
  });

  it('rescaleX invalidates what was derived from the data', () => {
    const spectrum = new Spectrum({ x: [1, 2, 3, 4], y: [1, 1, 2, 1] });

    expect(spectrum.peakPicking()[2].x).toBe(3);

    spectrum.rescaleX((x) => x ** 2);

    expect(spectrum.info).toStrictEqual({
      minX: 1,
      maxX: 16,
      minY: 1,
      maxY: 2,
    });
    expect(spectrum.peakPicking()[2].x).toBe(9);
  });

  it('rescaleX invalidates the continuous state', () => {
    const data = generateSpectrum([{ x: 500, y: 1, width: 0.1 }], {
      generator: { from: 400, to: 600, nbPoints: 20001 },
    });
    const spectrum = new Spectrum(data);

    expect(spectrum.isContinuous()).toBe(true);
    // the answer is now cached on the spectrum
    expect(spectrum.continuous).toBe(true);

    spectrum.rescaleX((x) => x * 100);

    // the cache is dropped, so the next call looks at the new x values: the
    // step became 1 Da, too much for the isotopologues to be described
    expect(spectrum.continuous).toBeUndefined();
    expect(spectrum.isContinuous()).toBe(false);
  });

  it('gsd of non continuous spectrum', () => {
    let data = { x: [], y: [] };
    for (let i = 0; i <= 6; i++) {
      data.x.push(i);
      data.y.push(i > 3 ? 6 - i : i);
    }

    expect(new Spectrum(data).peakPicking()).toStrictEqual([
      { width: 0, x: 0, y: 0 },
      { width: 0, x: 1, y: 1 },
      { width: 0, x: 2, y: 2 },
      { width: 0, x: 3, y: 3 },
      { width: 0, x: 4, y: 2 },
      { width: 0, x: 5, y: 1 },
      { width: 0, x: 6, y: 0 },
    ]);
  });

  it('gsd', () => {
    const peaks = [{ x: 5, y: 10000, width: 0.2 }];

    const data = generateSpectrum(peaks, {
      generator: {
        from: 0,
        to: 10,
        nbPoints: 10001,
      },
      // By default the gaussian stops at 5e-4 of its height, and gsd picks
      // that step as a second peak.
      peakOptions: { factor: 5 },
    });
    const result = new Spectrum(data).peakPicking();

    expect(result).toBeDeepCloseTo([
      {
        x: 5,
        y: 10000,
        width: 0.2,
      },
    ]);
  });

  it('gsd with stupid threshold', () => {
    const peaks = [{ x: 5, y: 10000, width: 0.2 }];

    const data = generateSpectrum(peaks, {
      generator: {
        from: 0,
        to: 10,
        nbPoints: 10001,
      },
    });
    const result = new Spectrum(data, { threshold: 1 }).peakPicking();

    expect(result).toStrictEqual([]);
  });

  it('peak picking and same y value', () => {
    const peaks = [{ x: 5, y: 10000, width: 0.2 }];

    const data = generateSpectrum(peaks, {
      generator: {
        from: 0,
        to: 10,
        nbPoints: 201,
      },
    });

    data.y[99] = data.y[100];
    let result = new Spectrum(data).peakPicking();

    expect(result).toBeDeepCloseTo([
      { x: 4.975, y: 10157.477085866862, width: 0.2 },
    ]);
  });
});

test('fromText', () => {
  let spectrum = fromText(`Title of spectrum
    1 2
    2 3
    3 4`);

  expect(spectrum.data).toStrictEqual({ x: [1, 2, 3], y: [2, 3, 4] });
});
