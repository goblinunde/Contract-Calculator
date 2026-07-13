import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Calculator from './Calculator';

describe('Calculator', () => {
  it('renders the complete input model and the fee-aware result panel', () => {
    const markup = renderToStaticMarkup(createElement(Calculator));

    expect(markup).toContain('永续合约策略与风控计算器');
    expect(markup).toContain('U 本位');
    expect(markup).toContain('币本位');
    expect(markup).toContain('当前持仓均价');
    expect(markup).toContain('计划补仓价格');
    expect(markup).toContain('策略 A');
    expect(markup).toContain('策略 B');
    expect(markup).toContain('真实保本价');
    expect(markup).toContain('累计开仓手续费');
  });
});
