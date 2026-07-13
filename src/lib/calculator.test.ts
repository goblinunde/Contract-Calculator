import { describe, expect, it } from 'vitest';

import { CalculationError, calculatePosition } from './calculator';
import type { PositionInput } from './types';

describe('calculatePosition', () => {
  it('calculates a linear long position and includes both opening and closing fees in break-even', () => {
    const result = calculatePosition({
      contractType: 'linear',
      side: 'long',
      leverage: 10,
      feeRate: 0.0004,
      currentPrice: 100,
      currentSize: 2,
      addPrice: 80,
      addSize: 1,
      strategy: 'add-first',
    });

    const averagePrice = 280 / 3;

    expect(result.newAveragePrice).toBeCloseTo(averagePrice, 12);
    expect(result.marginRequired).toBeCloseTo(8, 12);
    expect(result.totalFees).toBeCloseTo(0.112, 12);
    expect(result.realBreakEvenPrice).toBeCloseTo(
      averagePrice * (1.0004 / 0.9996),
      12,
    );
    expect(result.estimatedClosingFee).toBeCloseTo(
      0.0004 * 3 * result.realBreakEvenPrice,
      12,
    );
    expect(result.totalFeesAtBreakEven).toBeCloseTo(
      result.totalFees + result.estimatedClosingFee,
      12,
    );
    expect(result.totalPositionValue).toBeCloseTo(280, 12);
    expect(result.marginUnit).toBe('quote');
    expect(result.feeUnit).toBe('quote');
  });

  it('places a linear short break-even below its weighted average', () => {
    const result = calculatePosition({
      contractType: 'linear',
      side: 'short',
      leverage: 20,
      feeRate: 0.0004,
      currentPrice: 100,
      currentSize: 2,
      addPrice: 120,
      addSize: 1,
      strategy: 'add-first',
    });

    const averagePrice = 320 / 3;

    expect(result.newAveragePrice).toBeCloseTo(averagePrice, 12);
    expect(result.realBreakEvenPrice).toBeCloseTo(
      averagePrice * (0.9996 / 1.0004),
      12,
    );
    expect(result.realBreakEvenPrice).toBeLessThan(result.newAveragePrice);
  });

  it('uses harmonic averaging and base-currency costs for an inverse long', () => {
    const result = calculatePosition({
      contractType: 'inverse',
      side: 'long',
      leverage: 10,
      feeRate: 0.0004,
      currentPrice: 50_000,
      currentSize: 10,
      addPrice: 40_000,
      addSize: 10,
      contractValue: 100,
      strategy: 'add-first',
    });

    const inverseEntryValue = 10 / 50_000 + 10 / 40_000;
    const averagePrice = 20 / inverseEntryValue;

    expect(result.newAveragePrice).toBeCloseTo(averagePrice, 10);
    expect(result.marginRequired).toBeCloseTo(0.0025, 12);
    expect(result.totalFees).toBeCloseTo(
      0.0004 * 100 * inverseEntryValue,
      12,
    );
    expect(result.realBreakEvenPrice).toBeCloseTo(
      averagePrice * (1.0004 / 0.9996),
      10,
    );
    expect(result.estimatedClosingFee).toBeCloseTo(
      (0.0004 * 100 * 20) / result.realBreakEvenPrice,
      12,
    );
    expect(result.totalPositionValue).toBe(2_000);
    expect(result.marginUnit).toBe('base');
    expect(result.feeUnit).toBe('base');
  });

  it('places an inverse short break-even below its harmonic average', () => {
    const result = calculatePosition({
      contractType: 'inverse',
      side: 'short',
      leverage: 20,
      feeRate: 0.0004,
      currentPrice: 50_000,
      currentSize: 10,
      addPrice: 60_000,
      addSize: 5,
      contractValue: 100,
      strategy: 'reduce-first',
    });

    const averagePrice = 15 / (10 / 50_000 + 5 / 60_000);

    expect(result.newAveragePrice).toBeCloseTo(averagePrice, 10);
    expect(result.realBreakEvenPrice).toBeCloseTo(
      averagePrice * (0.9996 / 1.0004),
      10,
    );
    expect(result.realBreakEvenPrice).toBeLessThan(result.newAveragePrice);
  });

  it('uses leverage only for margin while leaving average, fees, and break-even unchanged', () => {
    const baseInput = {
      contractType: 'linear' as const,
      side: 'long' as const,
      feeRate: 0.0004,
      currentPrice: 100,
      currentSize: 2,
      addPrice: 80,
      addSize: 1,
      strategy: 'reduce-first' as const,
    };
    const atFiveX = calculatePosition({ ...baseInput, leverage: 5 });
    const atFiftyX = calculatePosition({ ...baseInput, leverage: 50 });

    expect(atFiveX.marginRequired).toBeCloseTo(
      atFiftyX.marginRequired * 10,
      12,
    );
    expect(atFiveX.newAveragePrice).toBe(atFiftyX.newAveragePrice);
    expect(atFiveX.totalFees).toBe(atFiftyX.totalFees);
    expect(atFiveX.realBreakEvenPrice).toBe(atFiftyX.realBreakEvenPrice);
  });

  it.each(['long', 'short'] as const)(
    'equals the average price at zero fees for a %s',
    (side) => {
      const result = calculatePosition({
        contractType: 'linear',
        side,
        leverage: 10,
        feeRate: 0,
        currentPrice: 100,
        currentSize: 2,
        addPrice: 80,
        addSize: 1,
        strategy: 'reduce-first',
      });

      expect(result.realBreakEvenPrice).toBe(result.newAveragePrice);
      expect(result.totalFeesAtBreakEven).toBe(0);
    },
  );

  it('rejects an inverse contract without a positive contract face value', () => {
    expect(() =>
      calculatePosition({
        contractType: 'inverse',
        side: 'long',
        leverage: 10,
        feeRate: 0.0004,
        currentPrice: 50_000,
        currentSize: 10,
        addPrice: 40_000,
        addSize: 10,
        strategy: 'add-first',
      }),
    ).toThrow(/contractValue/);
  });

  it.each([
    ['leverage', 0],
    ['currentPrice', Number.NaN],
    ['currentSize', -1],
    ['addPrice', 0],
    ['addSize', Number.POSITIVE_INFINITY],
    ['feeRate', -0.1],
    ['feeRate', 1],
  ] as const)('rejects invalid %s values', (field, value) => {
    const input = {
      contractType: 'linear' as const,
      side: 'long' as const,
      leverage: 10,
      feeRate: 0.0004,
      currentPrice: 100,
      currentSize: 2,
      addPrice: 80,
      addSize: 1,
      strategy: 'reduce-first' as const,
      [field]: value,
    };

    expect(() => calculatePosition(input)).toThrow(new RegExp(field));
  });

  it.each([
    ['contractType', 'quanto'],
    ['side', 'flat'],
    ['strategy', 'martingale'],
  ] as const)('rejects an unknown %s value from an untyped API payload', (field, value) => {
    const input = {
      contractType: 'linear',
      side: 'long',
      leverage: 10,
      feeRate: 0.0004,
      currentPrice: 100,
      currentSize: 2,
      addPrice: 80,
      addSize: 1,
      strategy: 'reduce-first',
      [field]: value,
    } as unknown as PositionInput;

    try {
      calculatePosition(input);
      throw new Error('Expected calculatePosition to reject the payload');
    } catch (error) {
      expect(error).toBeInstanceOf(CalculationError);
      expect((error as CalculationError).field).toBe(field);
    }
  });

  it('classifies reduce-first as SAFE and returns the defensive instruction', () => {
    const result = calculatePosition({
      contractType: 'linear',
      side: 'long',
      leverage: 10,
      feeRate: 0.0004,
      currentPrice: 100,
      currentSize: 1,
      addPrice: 80,
      addSize: 2,
      strategy: 'reduce-first',
    });

    expect(result.riskAdvice.level).toBe('SAFE');
    expect(result.riskAdvice.message).toContain('先市价平掉 30%-50%');
  });

  it.each([
    [1, 'RISKY'],
    [1.000_001, 'EXTREME'],
  ] as const)(
    'classifies add-first size %s as %s when the current size is 1',
    (addSize, expectedLevel) => {
      const result = calculatePosition({
        contractType: 'linear',
        side: 'long',
        leverage: 10,
        feeRate: 0.0004,
        currentPrice: 100,
        currentSize: 1,
        addPrice: 80,
        addSize,
        strategy: 'add-first',
      });

      expect(result.riskAdvice.level).toBe(expectedLevel);
      expect(result.riskAdvice.warning).toBe(
        '逆势加仓会几何级放大你的敞口和手续费损耗。',
      );
    },
  );
});
