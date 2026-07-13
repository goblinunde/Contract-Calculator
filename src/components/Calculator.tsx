import { useMemo, useState } from 'react';

import { calculatePosition } from '../lib/calculator';
import type {
  ContractType,
  PositionCalculation,
  PositionInput,
  PositionSide,
  PositionStrategy,
  RiskLevel,
} from '../lib/types';

type NumericField =
  | 'leverage'
  | 'feeRate'
  | 'currentPrice'
  | 'currentSize'
  | 'addPrice'
  | 'addSize'
  | 'contractValue';

interface FormState {
  contractType: ContractType;
  side: PositionSide;
  leverage: string;
  feeRate: string;
  currentPrice: string;
  currentSize: string;
  addPrice: string;
  addSize: string;
  contractValue: string;
  strategy: PositionStrategy;
}

interface ParsedCalculation {
  result: PositionCalculation | null;
  error: string | null;
  errorField: NumericField | null;
}

const DEFAULT_FORM: FormState = {
  contractType: 'linear',
  side: 'long',
  leverage: '10',
  feeRate: '0.0004',
  currentPrice: '68000',
  currentSize: '0.5',
  addPrice: '62000',
  addSize: '0.25',
  contractValue: '100',
  strategy: 'reduce-first',
};

const RISK_STYLES: Record<
  RiskLevel,
  { panel: string; badge: string; dot: string; heading: string }
> = {
  SAFE: {
    panel: 'border-emerald-400/30 bg-emerald-400/[0.07]',
    badge: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
    dot: 'bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.8)]',
    heading: 'text-emerald-200',
  },
  RISKY: {
    panel: 'border-amber-400/35 bg-amber-400/[0.07]',
    badge: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    dot: 'bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.8)]',
    heading: 'text-amber-200',
  },
  EXTREME: {
    panel: 'border-red-400/40 bg-red-500/[0.08]',
    badge: 'border-red-400/35 bg-red-500/10 text-red-300',
    dot: 'bg-red-400 shadow-[0_0_18px_rgba(248,113,113,0.9)]',
    heading: 'text-red-200',
  },
};

const NUMBER_FORMAT = new Intl.NumberFormat('zh-CN', {
  maximumFractionDigits: 8,
  minimumFractionDigits: 0,
});

function formatNumber(value: number): string {
  if (value !== 0 && Math.abs(value) < 0.00000001) {
    return value.toExponential(4);
  }

  return NUMBER_FORMAT.format(value);
}

function parseForm(form: FormState): ParsedCalculation {
  const requiredFields: NumericField[] = [
    'leverage',
    'feeRate',
    'currentPrice',
    'currentSize',
    'addPrice',
    'addSize',
  ];

  if (form.contractType === 'inverse') {
    requiredFields.push('contractValue');
  }

  const parsed = {} as Record<NumericField, number>;

  for (const field of requiredFields) {
    const value = Number(form[field]);

    if (form[field].trim() === '' || !Number.isFinite(value)) {
      return {
        result: null,
        error: '请填写有效数字。',
        errorField: field,
      };
    }

    parsed[field] = value;
  }

  if (parsed.feeRate < 0 || parsed.feeRate >= 1) {
    return {
      result: null,
      error: '单边手续费率必须大于等于 0 且小于 1。',
      errorField: 'feeRate',
    };
  }

  for (const field of requiredFields.filter((field) => field !== 'feeRate')) {
    if (parsed[field] <= 0) {
      return {
        result: null,
        error: '价格、数量、杠杆和合约面值必须大于 0。',
        errorField: field,
      };
    }
  }

  const input: PositionInput = {
    contractType: form.contractType,
    side: form.side,
    leverage: parsed.leverage,
    feeRate: parsed.feeRate,
    currentPrice: parsed.currentPrice,
    currentSize: parsed.currentSize,
    addPrice: parsed.addPrice,
    addSize: parsed.addSize,
    strategy: form.strategy,
    ...(form.contractType === 'inverse'
      ? { contractValue: parsed.contractValue }
      : {}),
  };

  try {
    return {
      result: calculatePosition(input),
      error: null,
      errorField: null,
    };
  } catch (error) {
    return {
      result: null,
      error: error instanceof Error ? error.message : '计算失败，请检查输入。',
      errorField: null,
    };
  }
}

interface ChoiceCardProps {
  name: string;
  value: string;
  checked: boolean;
  title: string;
  description: string;
  onChange: () => void;
}

function ChoiceCard({
  name,
  value,
  checked,
  title,
  description,
  onChange,
}: ChoiceCardProps) {
  return (
    <label
      className={`group relative flex min-h-24 cursor-pointer flex-col justify-between rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-cyan-400/70 ${
        checked
          ? 'border-cyan-400/55 bg-cyan-400/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
          : 'border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.04]'
      }`}
    >
      <input
        className="sr-only"
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
      />
      <span className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-100">{title}</span>
        <span
          aria-hidden="true"
          className={`flex size-5 items-center justify-center rounded-full border ${
            checked ? 'border-cyan-300 bg-cyan-300' : 'border-slate-600'
          }`}
        >
          {checked ? <span className="size-1.5 rounded-full bg-slate-950" /> : null}
        </span>
      </span>
      <span className="mt-2 text-xs leading-5 text-slate-400">{description}</span>
    </label>
  );
}

interface NumberFieldProps {
  id: NumericField;
  label: string;
  value: string;
  unit: string;
  helper?: string;
  invalid?: boolean;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}

function NumberField({
  id,
  label,
  value,
  unit,
  helper,
  invalid = false,
  min = '0',
  max,
  onChange,
}: NumberFieldProps) {
  const helperId = helper ? `${id}-helper` : undefined;

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-300" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step="any"
          min={min}
          max={max}
          value={value}
          aria-invalid={invalid}
          aria-describedby={helperId}
          onChange={(event) => onChange(event.target.value)}
          className={`h-12 w-full rounded-xl border bg-slate-950/70 px-3 pr-20 font-mono text-sm tabular-nums text-slate-100 outline-none transition placeholder:text-slate-600 focus:ring-2 focus:ring-cyan-400/30 ${
            invalid
              ? 'border-red-400/70 focus:border-red-400'
              : 'border-white/10 hover:border-white/20 focus:border-cyan-400/60'
          }`}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold tracking-wide text-slate-500">
          {unit}
        </span>
      </div>
      {helper ? (
        <p id={helperId} className="mt-1.5 text-xs leading-5 text-slate-500">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
}

function StatCard({ label, value, unit, hint }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 break-all font-mono text-lg font-semibold tabular-nums text-slate-100">
        {value}
        {unit ? <span className="ml-1.5 text-[11px] text-slate-500">{unit}</span> : null}
      </p>
      {hint ? <p className="mt-1 text-[11px] leading-4 text-slate-500">{hint}</p> : null}
    </div>
  );
}

export default function Calculator() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const calculation = useMemo(() => parseForm(form), [form]);
  const result = calculation.result;

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const sizeUnit = form.contractType === 'linear' ? '币数' : '张';
  const feeUnit = form.contractType === 'linear' ? 'U' : '结算币';
  const valueUnit = form.contractType === 'linear' ? 'U' : 'USD 面值';
  const riskStyle = result ? RISK_STYLES[result.riskAdvice.level] : null;
  const addPrice = Number(form.addPrice);
  const currentPrice = Number(form.currentPrice);
  const improvesAverage =
    Number.isFinite(addPrice) &&
    Number.isFinite(currentPrice) &&
    (form.side === 'long' ? addPrice < currentPrice : addPrice > currentPrice);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#05080f] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(circle_at_18%_0%,rgba(34,211,238,0.12),transparent_38%),radial-gradient(circle_at_82%_8%,rgba(99,102,241,0.1),transparent_35%)]"
      />
      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <header className="mb-8 max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-1.5 text-[11px] font-semibold tracking-[0.18em] text-cyan-300 uppercase">
            <span className="size-1.5 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.9)]" />
            Position Rescue Console
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
            永续合约策略与风控计算器
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
            对比补仓后的账面均价与手续费修正保本价，在扩大仓位前先看清资金占用和风险敞口。
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)]">
          <form
            className="rounded-3xl border border-white/10 bg-slate-900/55 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-7"
            onSubmit={(event) => event.preventDefault()}
          >
            <div className="mb-6 flex items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-cyan-400 uppercase">
                  Input model
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">仓位参数</h2>
              </div>
              <button
                type="button"
                onClick={() => setForm(DEFAULT_FORM)}
                className="h-10 rounded-xl border border-white/10 px-3 text-xs font-medium text-slate-400 transition hover:border-white/20 hover:bg-white/[0.04] hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
              >
                恢复示例
              </button>
            </div>

            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-slate-200">合约类型</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <ChoiceCard
                  name="contractType"
                  value="linear"
                  checked={form.contractType === 'linear'}
                  title="U 本位"
                  description="线性合约 · 数量按币数，盈亏与费用以 U 计价"
                  onChange={() => update('contractType', 'linear')}
                />
                <ChoiceCard
                  name="contractType"
                  value="inverse"
                  checked={form.contractType === 'inverse'}
                  title="币本位"
                  description="反向合约 · 数量按张数，均价采用调和平均"
                  onChange={() => update('contractType', 'inverse')}
                />
              </div>
            </fieldset>

            <fieldset className="mt-7">
              <legend className="mb-3 text-sm font-semibold text-slate-200">持仓方向</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <ChoiceCard
                  name="side"
                  value="long"
                  checked={form.side === 'long'}
                  title="做多 Long"
                  description="补仓价低于原均价时，账面均价向下移动"
                  onChange={() => update('side', 'long')}
                />
                <ChoiceCard
                  name="side"
                  value="short"
                  checked={form.side === 'short'}
                  title="做空 Short"
                  description="补仓价高于原均价时，空仓均价向上移动"
                  onChange={() => update('side', 'short')}
                />
              </div>
            </fieldset>

            <div className="my-7 h-px bg-white/[0.07]" />

            <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
              <NumberField
                id="leverage"
                label="杠杆倍数"
                value={form.leverage}
                unit="X"
                invalid={calculation.errorField === 'leverage'}
                helper="杠杆只影响保证金，不改变均价"
                onChange={(value) => update('leverage', value)}
              />
              <NumberField
                id="feeRate"
                label="单边手续费率"
                value={form.feeRate}
                unit="RATE"
                min="0"
                max="0.999999"
                invalid={calculation.errorField === 'feeRate'}
                helper="万分之四填写 0.0004"
                onChange={(value) => update('feeRate', value)}
              />
              <NumberField
                id="currentPrice"
                label="当前持仓均价"
                value={form.currentPrice}
                unit="USD"
                invalid={calculation.errorField === 'currentPrice'}
                helper="Entry Price，并非当前市场价"
                onChange={(value) => update('currentPrice', value)}
              />
              <NumberField
                id="currentSize"
                label="当前持仓量"
                value={form.currentSize}
                unit={sizeUnit}
                invalid={calculation.errorField === 'currentSize'}
                onChange={(value) => update('currentSize', value)}
              />
              <NumberField
                id="addPrice"
                label="计划补仓价格"
                value={form.addPrice}
                unit="USD"
                invalid={calculation.errorField === 'addPrice'}
                helper="应填写预期实际成交价，滑点需自行预留"
                onChange={(value) => update('addPrice', value)}
              />
              <NumberField
                id="addSize"
                label="计划补仓量"
                value={form.addSize}
                unit={sizeUnit}
                invalid={calculation.errorField === 'addSize'}
                onChange={(value) => update('addSize', value)}
              />
              {form.contractType === 'inverse' ? (
                <div className="sm:col-span-2">
                  <NumberField
                    id="contractValue"
                    label="每张合约面值"
                    value={form.contractValue}
                    unit="USD / 张"
                    invalid={calculation.errorField === 'contractValue'}
                    helper="请按交易所合约规格填写；该值决定币本位保证金和手续费"
                    onChange={(value) => update('contractValue', value)}
                  />
                </div>
              ) : null}
            </div>

            {Number.isFinite(addPrice) && Number.isFinite(currentPrice) && !improvesAverage ? (
              <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs leading-5 text-amber-200/90">
                当前补仓价不会改善该方向的账面均价：做多需要低于原均价，做空需要高于原均价。
              </div>
            ) : null}

            <fieldset className="mt-7">
              <legend className="mb-3 text-sm font-semibold text-slate-200">选择应对策略</legend>
              <div className="grid gap-3">
                <ChoiceCard
                  name="strategy"
                  value="reduce-first"
                  checked={form.strategy === 'reduce-first'}
                  title="策略 A：先平仓减仓后补仓"
                  description="先释放保证金与风险敞口，再等待关键价位接回"
                  onChange={() => update('strategy', 'reduce-first')}
                />
                <ChoiceCard
                  name="strategy"
                  value="add-first"
                  checked={form.strategy === 'add-first'}
                  title="策略 B：先补仓拉均价后平仓"
                  description="先扩大敞口换取均价移动，对保证金和执行纪律要求更高"
                  onChange={() => update('strategy', 'add-first')}
                />
              </div>
            </fieldset>

            <p className="mt-5 rounded-xl border border-white/[0.07] bg-black/10 px-4 py-3 text-xs leading-5 text-slate-500">
              本面板数值统一计算“当前仓位 + 计划补仓”的目标状态。由于没有输入减仓量和减仓成交价，策略选择只影响风控建议，不计算先平仓路径的已实现盈亏。
            </p>
          </form>

          <section
            aria-labelledby="results-title"
            aria-live="polite"
            className="space-y-4 lg:sticky lg:top-6 lg:self-start"
          >
            <div className="rounded-3xl border border-white/10 bg-slate-900/65 p-5 shadow-2xl shadow-black/25 backdrop-blur-xl sm:p-7">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-[0.16em] text-cyan-400 uppercase">
                    Calculation
                  </p>
                  <h2 id="results-title" className="mt-1 text-lg font-semibold text-white">
                    仓位结果
                  </h2>
                </div>
                {result && riskStyle ? (
                  <span
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold tracking-wide ${riskStyle.badge}`}
                  >
                    <span className={`size-1.5 rounded-full ${riskStyle.dot}`} />
                    {result.riskAdvice.level}
                  </span>
                ) : null}
              </div>

              {result ? (
                <>
                  <div className="mt-7 rounded-2xl border border-cyan-300/20 bg-[linear-gradient(145deg,rgba(34,211,238,0.12),rgba(59,130,246,0.04))] p-5 sm:p-6">
                    <p className="text-xs font-semibold tracking-[0.14em] text-cyan-300 uppercase">
                      真实保本价
                    </p>
                    <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <p className="break-all font-mono text-4xl font-bold tracking-[-0.04em] tabular-nums text-white sm:text-5xl">
                        {formatNumber(result.realBreakEvenPrice)}
                      </p>
                      <span className="text-xs font-semibold text-cyan-300/70">USD</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-4 border-t border-cyan-200/10 pt-4 text-xs">
                      <span className="text-slate-400">已计入双边手续费摩擦</span>
                      <span className="font-mono text-cyan-200">
                        {form.side === 'long' ? '高于' : '低于'}均价{' '}
                        {formatNumber(
                          Math.abs(result.realBreakEvenPrice - result.newAveragePrice),
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <StatCard
                      label="账面均价"
                      value={formatNumber(result.newAveragePrice)}
                      unit="USD"
                      hint={form.contractType === 'linear' ? '加权平均' : '调和平均'}
                    />
                    <StatCard
                      label="加仓初始保证金"
                      value={formatNumber(result.marginRequired)}
                      unit={feeUnit}
                      hint={`按 ${form.leverage || '—'}x 杠杆`}
                    />
                    <StatCard
                      label="累计开仓手续费"
                      value={formatNumber(result.totalFees)}
                      unit={feeUnit}
                      hint="原仓位 + 计划补仓"
                    />
                    <StatCard
                      label="预估平仓手续费"
                      value={formatNumber(result.estimatedClosingFee)}
                      unit={feeUnit}
                      hint="按真实保本价全平估算"
                    />
                    <StatCard
                      label="加仓后仓位价值"
                      value={formatNumber(result.totalPositionValue)}
                      unit={valueUnit}
                    />
                    <StatCard
                      label="补仓 / 原仓比例"
                      value={formatNumber(result.addRatio * 100)}
                      unit="%"
                      hint={result.addRatio > 1 ? '补仓量已超过原仓位' : '补仓量未超过原仓位'}
                    />
                  </div>
                </>
              ) : (
                <div
                  role="alert"
                  className="mt-6 rounded-2xl border border-red-400/25 bg-red-500/[0.06] p-5 text-sm leading-6 text-red-200"
                >
                  {calculation.error ?? '请完善有效参数后查看结果。'}
                </div>
              )}
            </div>

            {result && riskStyle ? (
              <div className={`rounded-3xl border p-5 sm:p-6 ${riskStyle.panel}`}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-slate-400 uppercase">
                      Risk advice
                    </p>
                    <h3 className={`mt-1 text-lg font-semibold ${riskStyle.heading}`}>
                      {result.riskAdvice.level} · {result.riskAdvice.label}
                    </h3>
                  </div>
                  <div className={`size-2 rounded-full ${riskStyle.dot}`} />
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-200">
                  {result.riskAdvice.message}
                </p>

                {result.riskAdvice.requiresBreakEvenExit ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-slate-300">
                    你的账面均价是{' '}
                    <strong className="font-mono text-white">
                      {formatNumber(result.newAveragePrice)}
                    </strong>
                    ，但因为手续费摩擦，你的真实保本价必须达到{' '}
                    <strong className="font-mono text-white">
                      {formatNumber(result.realBreakEvenPrice)}
                    </strong>
                    ！反弹一旦触及该价格，必须立刻平掉与加仓等量的仓位，严禁死扛。
                  </div>
                ) : null}

                <p className="mt-4 text-[11px] leading-5 text-slate-500">
                  {result.riskAdvice.level === 'SAFE'
                    ? 'SAFE 表示相对防守的操作顺序，不构成安全保证。'
                    : '风险等级由计划补仓量与原仓位比例判定，不代表强平概率。'}
                </p>
              </div>
            ) : null}

            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-5 py-4 text-[11px] leading-5 text-slate-500">
              估算未包含资金费率、买卖价差、滑点、维持保证金阶梯、强平手续费、税费及交易所精度规则。本工具计算的是手续费修正保本价，不是强平价，也不构成投资建议。
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
