import type {
  PositionCalculation,
  PositionInput,
  PositionInputField,
  RiskAdvice,
} from './types';

const DEFENSIVE_MESSAGE =
  '标准风控操作。先市价平掉 30%-50% 仓位释放保证金，推远强平价，等价格到达关键支撑/阻力位再用释放的资金接回。';
const ADD_FIRST_WARNING = '逆势加仓会几何级放大你的敞口和手续费损耗。';

type PositiveInputField =
  | 'leverage'
  | 'currentPrice'
  | 'currentSize'
  | 'addPrice'
  | 'addSize';

export class CalculationError extends RangeError {
  readonly field: PositionInputField;

  constructor(field: PositionInputField, message: string) {
    super(`${field} ${message}`);
    this.name = 'CalculationError';
    this.field = field;
  }
}

function assertPositive(input: PositionInput, field: PositiveInputField): void {
  const value = input[field];

  if (!Number.isFinite(value) || value <= 0) {
    throw new CalculationError(field, 'must be a finite number greater than 0');
  }
}

function getRiskAdvice(input: PositionInput): RiskAdvice {
  if (input.strategy === 'reduce-first') {
    return {
      level: 'SAFE',
      label: '防守型',
      message: DEFENSIVE_MESSAGE,
      requiresBreakEvenExit: false,
    };
  }

  const isExtreme = input.addSize > input.currentSize;

  return {
    level: isExtreme ? 'EXTREME' : 'RISKY',
    label: isExtreme ? '极高危' : '激进型',
    message: ADD_FIRST_WARNING,
    warning: ADD_FIRST_WARNING,
    requiresBreakEvenExit: true,
  };
}

/**
 * Calculates the target state after combining the current position with the
 * planned added position. Leverage affects initial margin only.
 *
 * Linear (U-margined):
 *   C = p0*q0 + p1*q1
 *   average = C / (q0 + q1)
 *   openingFee = f*C
 *   long break-even  = average*(1+f)/(1-f)
 *   short break-even = average*(1-f)/(1+f)
 *
 * The linear long formula follows from
 *   Q*(x-average) - openingFee - f*Q*x = 0.
 * The short formula replaces the PnL term with Q*(average-x).
 *
 * Inverse (coin-margined, c is quote face value per contract):
 *   D = n0/p0 + n1/p1
 *   average = (n0+n1) / D
 *   openingFee(base) = f*c*D
 *   margin(base) = c*n1/(p1*leverage)
 *
 * Inverse long PnL in base coin is c*(D-Q/x); inverse short PnL is
 * c*(Q/x-D). Solving after subtracting opening and future closing fees gives
 * the same break-even multipliers above, despite the different accounting.
 */
export function calculatePosition(input: PositionInput): PositionCalculation {
  if (!( ['linear', 'inverse'] as readonly string[]).includes(input.contractType)) {
    throw new CalculationError('contractType', 'must be linear or inverse');
  }

  if (!( ['long', 'short'] as readonly string[]).includes(input.side)) {
    throw new CalculationError('side', 'must be long or short');
  }

  if (!( ['reduce-first', 'add-first'] as readonly string[]).includes(input.strategy)) {
    throw new CalculationError('strategy', 'must be reduce-first or add-first');
  }

  for (const field of [
    'leverage',
    'currentPrice',
    'currentSize',
    'addPrice',
    'addSize',
  ] as const) {
    assertPositive(input, field);
  }

  if (!Number.isFinite(input.feeRate) || input.feeRate < 0 || input.feeRate >= 1) {
    throw new CalculationError(
      'feeRate',
      'must be a finite number from 0 (inclusive) to 1 (exclusive)',
    );
  }

  if (
    input.contractType === 'inverse' &&
    (typeof input.contractValue !== 'number' ||
      !Number.isFinite(input.contractValue) ||
      input.contractValue <= 0)
  ) {
    throw new CalculationError(
      'contractValue',
      'must be a finite number greater than 0',
    );
  }

  const totalSize = input.currentSize + input.addSize;
  const isInverse = input.contractType === 'inverse';
  const entryValue = isInverse
    ? input.currentSize / input.currentPrice + input.addSize / input.addPrice
    : input.currentPrice * input.currentSize + input.addPrice * input.addSize;
  const contractValue = input.contractValue ?? 1;
  const newAveragePrice = isInverse
    ? totalSize / entryValue
    : entryValue / totalSize;
  const marginRequired = isInverse
    ? (contractValue * input.addSize) / (input.addPrice * input.leverage)
    : (input.addPrice * input.addSize) / input.leverage;
  const totalFees =
    input.feeRate * (isInverse ? contractValue * entryValue : entryValue);
  const currentOpeningFee = isInverse
    ? (input.feeRate * contractValue * input.currentSize) / input.currentPrice
    : input.feeRate * input.currentPrice * input.currentSize;
  const addOpeningFee = isInverse
    ? (input.feeRate * contractValue * input.addSize) / input.addPrice
    : input.feeRate * input.addPrice * input.addSize;
  const realBreakEvenPrice =
    input.side === 'long'
      ? newAveragePrice * ((1 + input.feeRate) / (1 - input.feeRate))
      : newAveragePrice * ((1 - input.feeRate) / (1 + input.feeRate));
  const estimatedClosingFee = isInverse
    ? (input.feeRate * contractValue * totalSize) / realBreakEvenPrice
    : input.feeRate * totalSize * realBreakEvenPrice;
  const currentPositionValue = isInverse
    ? contractValue * input.currentSize
    : input.currentPrice * input.currentSize;
  const addPositionValue = isInverse
    ? contractValue * input.addSize
    : input.addPrice * input.addSize;

  return {
    newAveragePrice,
    marginRequired,
    marginRequiredWithFee: marginRequired + addOpeningFee,
    currentOpeningFee,
    addOpeningFee,
    totalFees,
    realBreakEvenPrice,
    estimatedClosingFee,
    totalFeesAtBreakEven: totalFees + estimatedClosingFee,
    currentPositionValue,
    addPositionValue,
    totalPositionValue: currentPositionValue + addPositionValue,
    totalSize,
    addRatio: input.addSize / input.currentSize,
    marginUnit: isInverse ? 'base' : 'quote',
    feeUnit: isInverse ? 'base' : 'quote',
    riskAdvice: getRiskAdvice(input),
  };
}
