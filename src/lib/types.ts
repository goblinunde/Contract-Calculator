export type ContractType = 'linear' | 'inverse';

export type PositionSide = 'long' | 'short';

export type PositionStrategy = 'reduce-first' | 'add-first';

export type RiskLevel = 'SAFE' | 'RISKY' | 'EXTREME';

export type SettlementUnit = 'quote' | 'base';

export interface RiskAdvice {
  level: RiskLevel;
  label: '防守型' | '激进型' | '极高危';
  message: string;
  warning?: string;
  requiresBreakEvenExit: boolean;
}

export interface PositionInput {
  contractType: ContractType;
  side: PositionSide;
  leverage: number;
  feeRate: number;
  currentPrice: number;
  currentSize: number;
  addPrice: number;
  addSize: number;
  strategy: PositionStrategy;
  /** Required for inverse contracts. Quote-currency face value of one contract. */
  contractValue?: number;
}

export type PositionInputField = keyof PositionInput;

export interface PositionCalculation {
  newAveragePrice: number;
  marginRequired: number;
  marginRequiredWithFee: number;
  currentOpeningFee: number;
  addOpeningFee: number;
  /** Opening fees for the current and planned added position. */
  totalFees: number;
  realBreakEvenPrice: number;
  estimatedClosingFee: number;
  totalFeesAtBreakEven: number;
  currentPositionValue: number;
  addPositionValue: number;
  totalPositionValue: number;
  totalSize: number;
  addRatio: number;
  marginUnit: SettlementUnit;
  feeUnit: SettlementUnit;
  riskAdvice: RiskAdvice;
}
