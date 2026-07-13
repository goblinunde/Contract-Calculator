# 永续合约策略与风控计算器

一个基于 **Astro + React + Tailwind CSS + TypeScript** 的永续合约仓位计算工具，用于估算补仓后的账面均价、保证金占用、累计开仓手续费、未来平仓手续费和真实保本价，并根据操作顺序及补仓比例输出风险提示。

> 本项目是交易辅助与风险教育工具，不连接交易所、不提交订单，也不构成投资建议。计算结果不等于强平价。

## 目录

- [项目功能](#项目功能)
- [核心设计](#核心设计)
- [计算口径与公式](#计算口径与公式)
- [风险建议引擎](#风险建议引擎)
- [快速开始](#快速开始)
- [项目结构](#项目结构)
- [在代码中调用计算引擎](#在代码中调用计算引擎)
- [输入与输出模型](#输入与输出模型)
- [测试与质量检查](#测试与质量检查)
- [生产构建](#生产构建)
- [部署指南](#部署指南)
- [限制与风险说明](#限制与风险说明)
- [常见问题](#常见问题)
- [后续扩展方向](#后续扩展方向)

## 项目功能

### 合约计算

- 支持 U 本位线性永续合约。
- 支持币本位反向永续合约。
- 支持做多 `Long` 和做空 `Short`。
- U 本位使用数量加权平均价。
- 币本位使用调和平均价。
- 计算计划补仓所需的初始保证金。
- 分别计算原仓位开仓费、补仓开仓费和累计开仓费。
- 估算真实保本价处的未来全仓平仓手续费。
- 计算同时覆盖开仓费和平仓费的真实保本价。
- 展示补仓量与原仓位的比例、补仓后总仓位和仓位价值。

### 风险建议

- 策略 A：先平仓减仓，再等待关键价位补仓。
- 策略 B：先补仓调整均价，再平掉与补仓等量的仓位。
- 策略 A 标记为 `SAFE / 防守型`，表示相对更防守的操作顺序，不表示绝对安全。
- 策略 B 在补仓量不超过原仓位时标记为 `RISKY / 激进型`。
- 策略 B 在补仓量超过原仓位时标记为 `EXTREME / 极高危`。
- 对不利的补仓价格给出额外提示：做多补仓价需要低于原均价，做空补仓价需要高于原均价，才会改善账面均价。

### UI 与可用性

- 现代深色主题。
- 桌面端双栏布局，移动端自动折叠为单栏。
- 真实保本价作为结果面板的最大视觉焦点。
- SAFE、RISKY、EXTREME 使用绿色、琥珀色和红色动态提示。
- 使用原生表单语义、键盘焦点样式、`aria-live` 和错误状态提示。
- 所有输入在浏览器本地计算，不会上传仓位数据。

## 核心设计

项目把金融计算与界面彻底分离：

```mermaid
flowchart LR
    A["React 表单"] --> B["输入解析与校验"]
    B --> C["calculatePosition 纯函数"]
    C --> D["均价、保证金与手续费"]
    C --> E["真实保本价"]
    C --> F["风险建议引擎"]
    D --> G["结果面板"]
    E --> G
    F --> G
```

- **Astro**：页面路由、静态构建和 React 水合入口。
- **React**：管理表单状态和动态结果。
- **Tailwind CSS**：响应式布局、深色主题和风险状态样式。
- **纯 TypeScript**：承载所有金融公式和输入验证，可在浏览器、Node.js 或未来后端服务中复用。
- **Vitest**：覆盖线性/反向、多/空、手续费、杠杆和风险阈值。

当前实现是纯静态应用，不需要数据库、服务端运行时、交易所 API Key 或环境变量。

## 计算口径与公式

### 符号定义

| 符号 | 含义 |
| --- | --- |
| `p0` | 当前持仓均价 |
| `q0` / `n0` | 当前持仓币数 / 当前合约张数 |
| `p1` | 计划补仓成交价 |
| `q1` / `n1` | 计划补仓币数 / 计划补仓张数 |
| `Q` / `N` | 补仓后总币数 / 总张数 |
| `L` | 杠杆倍数 |
| `f` | 单边手续费率 |
| `c` | 币本位每张合约的 USD 面值 |
| `x` | 待求的真实保本价 |

示例：万分之四手续费应填写 `0.0004`，而不是 `0.04` 或 `0.04%`。

### U 本位：线性合约

U 本位持仓数量按币数计算，保证金和手续费以计价币 `quote`（例如 USDT）表示。

补仓后总数量：

```text
Q = q0 + q1
```

总入场名义价值：

```text
C = p0 × q0 + p1 × q1
```

账面均价：

```text
average = C / Q
```

补仓初始保证金：

```text
margin = p1 × q1 / L
```

累计开仓手续费：

```text
openingFee = f × C
```

在价格 `x` 全部平仓时，预计平仓手续费为：

```text
closingFee = f × Q × x
```

多头净收益归零条件：

```text
Q × (x - average) - openingFee - closingFee = 0
```

因此多头真实保本价为：

```text
longBreakEven = average × (1 + f) / (1 - f)
```

空头净收益归零条件：

```text
Q × (average - x) - openingFee - closingFee = 0
```

因此空头真实保本价为：

```text
shortBreakEven = average × (1 - f) / (1 + f)
```

所以在手续费率大于 0 时：

- 多头真实保本价高于账面均价。
- 空头真实保本价低于账面均价。

### 币本位：反向合约

币本位数量按张数计算。`contractValue` 表示每张合约的 USD 面值，不同交易所和交易对可能不同，必须按实际合约规格填写。

倒数价格入场价值：

```text
D = n0 / p0 + n1 / p1
```

补仓后总张数：

```text
N = n0 + n1
```

调和平均入场价：

```text
average = N / D
```

补仓初始保证金，以结算币 `base` 表示：

```text
margin = c × n1 / (p1 × L)
```

累计开仓手续费，以结算币表示：

```text
openingFee = f × c × D
```

真实保本价处的预计平仓手续费：

```text
closingFee = f × c × N / x
```

反向多头和空头盈亏分别为：

```text
longPnL  = c × (D - N / x)
shortPnL = c × (N / x - D)
```

将开仓费和平仓费纳入净收益归零方程后，可以得到：

```text
longBreakEven  = average × (1 + f) / (1 - f)
shortBreakEven = average × (1 - f) / (1 + f)
```

两类合约的保本价倍率形式相同，但底层盈亏、保证金和手续费的计价方法不同。代码分别处理两种模式，不能直接把 U 本位手续费公式用于币本位。

### 杠杆如何参与计算

杠杆只影响初始保证金：

```text
initialMargin = positionValue / leverage
```

杠杆不会改变：

- 账面均价。
- 开仓名义价值。
- 手续费率。
- 手续费修正后的真实保本价。

更高杠杆会降低初始保证金占用，但也会缩小可承受的不利价格空间。本项目没有仅凭杠杆推算强平价，因为准确强平价还需要保证金模式、钱包余额、标记价格、维持保证金率和风险限额档位。

### 手续费假设

当前模型只有一个 `feeRate`，因此假设：

- 原仓位开仓、计划补仓和未来平仓使用相同的单边手续费率。
- 当前均价和剩余数量可以重建当前仓位的合成开仓价值。
- 不考虑 maker 返佣、VIP 等级变化、历史费率变化和手续费抵扣币。

`totalFees` 只表示原仓位与计划补仓的累计开仓手续费。完整的保本摩擦成本可读取：

```text
totalFeesAtBreakEven = totalFees + estimatedClosingFee
```

## 风险建议引擎

| 策略 | 条件 | 等级 | 含义 |
| --- | --- | --- | --- |
| 策略 A：先减仓后补仓 | 任意补仓比例 | `SAFE` | 相对防守，先降低敞口并释放保证金 |
| 策略 B：先补仓后平仓 | `addSize <= currentSize` | `RISKY` | 激进型，先扩大仓位再等待价格回归 |
| 策略 B：先补仓后平仓 | `addSize > currentSize` | `EXTREME` | 极高危，新增仓位已经超过原仓位 |

风险等级是操作顺序和仓位比例的规则标签，不是概率模型，也不表示实际强平概率。

在固定成交价和固定费率下，名义敞口与手续费通常随补仓量线性增加；实际风险可能因价格路径、保证金阶梯和强平距离表现出明显的非线性放大。

## 快速开始

### 环境要求

本项目当前验证环境：

- Node.js `24.x`
- npm `11.x`

建议使用 Node.js 24 LTS。使用其他版本前，请先运行完整测试和生产构建。

检查本地版本：

```bash
node --version
npm --version
```

### 安装依赖

首次安装或 CI 环境建议使用锁文件：

```bash
npm ci
```

开发过程中需要更新依赖时可以使用：

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

默认访问地址：

```text
http://localhost:4321
```

如需允许局域网访问：

```bash
npm run dev -- --host 0.0.0.0
```

## 项目结构

```text
.
├── astro.config.mjs                  # Astro、React 与 Tailwind 配置
├── package.json                      # 依赖与 npm scripts
├── package-lock.json                 # 可复现安装锁文件
├── tsconfig.json                     # TypeScript 严格模式配置
├── vitest.config.ts                  # Vitest + React 转换配置
├── src
│   ├── components
│   │   ├── Calculator.tsx            # 表单、结果面板与风险 UI
│   │   └── Calculator.test.tsx       # React 静态渲染测试
│   ├── lib
│   │   ├── types.ts                  # 输入、输出、风险与单位类型
│   │   ├── calculator.ts             # 纯函数金融计算引擎
│   │   └── calculator.test.ts        # 公式、校验与边界测试
│   ├── pages
│   │   └── index.astro               # 页面入口和 React 水合
│   └── styles
│       └── global.css                # Tailwind 入口和全局主题
└── dist                              # npm run build 生成，不应手动编辑
```

核心代码职责：

- `src/lib/types.ts`：定义稳定的数据契约。
- `src/lib/calculator.ts`：不访问 DOM、网络、存储或 React 状态，可独立测试和复用。
- `src/components/Calculator.tsx`：保留输入草稿字符串，只有所有字段合法时才调用计算引擎。
- `src/pages/index.astro`：通过 `<Calculator client:load />` 在浏览器端水合交互组件。

## 在代码中调用计算引擎

### U 本位示例

```ts
import { calculatePosition } from './src/lib/calculator';

const result = calculatePosition({
  contractType: 'linear',
  side: 'long',
  leverage: 10,
  feeRate: 0.0004,
  currentPrice: 68_000,
  currentSize: 0.5,
  addPrice: 62_000,
  addSize: 0.25,
  strategy: 'reduce-first',
});

console.log(result.newAveragePrice);
console.log(result.realBreakEvenPrice);
console.log(result.riskAdvice.level);
```

### 币本位示例

```ts
import { calculatePosition } from './src/lib/calculator';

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
  strategy: 'add-first',
});

console.log(result.marginRequired); // 结算币单位
console.log(result.totalFees);      // 结算币单位
```

### 错误处理

计算器对运行时数据进行校验，因此也可以安全处理来自 API 或 JSON 的数据：

```ts
import {
  CalculationError,
  calculatePosition,
} from './src/lib/calculator';

try {
  const result = calculatePosition(input);
  console.log(result);
} catch (error) {
  if (error instanceof CalculationError) {
    console.error(`字段 ${error.field} 无效：${error.message}`);
  } else {
    throw error;
  }
}
```

以下情况会抛出 `CalculationError`：

- 价格、数量或杠杆不是有限正数。
- 手续费率小于 0 或大于等于 1。
- 币本位没有提供有效的 `contractValue`。
- 合约类型、持仓方向或策略枚举值非法。

## 输入与输出模型

### `PositionInput`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `contractType` | `'linear' \| 'inverse'` | 是 | U 本位线性合约或币本位反向合约 |
| `side` | `'long' \| 'short'` | 是 | 做多或做空 |
| `leverage` | `number` | 是 | 杠杆倍数，必须大于 0 |
| `feeRate` | `number` | 是 | 单边费率，范围为 `[0, 1)` |
| `currentPrice` | `number` | 是 | 当前剩余仓位的合成入场均价，不是当前市场价 |
| `currentSize` | `number` | 是 | U 本位填币数，币本位填张数 |
| `addPrice` | `number` | 是 | 计划补仓的预期实际成交价 |
| `addSize` | `number` | 是 | 计划补仓数量 |
| `contractValue` | `number` | 币本位必填 | 每张合约的 USD 面值 |
| `strategy` | `'reduce-first' \| 'add-first'` | 是 | 风险建议策略 |

### `PositionCalculation`

| 字段 | 说明 |
| --- | --- |
| `newAveragePrice` | 当前仓位与计划补仓合并后的账面均价 |
| `marginRequired` | 计划补仓所需的初始保证金 |
| `marginRequiredWithFee` | 初始保证金加补仓开仓手续费 |
| `currentOpeningFee` | 根据当前均价和剩余仓位重建的原仓开仓费 |
| `addOpeningFee` | 计划补仓的开仓费 |
| `totalFees` | 原仓与补仓的累计开仓费 |
| `realBreakEvenPrice` | 覆盖累计开仓费和未来平仓费的真实保本价 |
| `estimatedClosingFee` | 按真实保本价全平时的预计手续费 |
| `totalFeesAtBreakEven` | 累计开仓费与预计平仓费之和 |
| `currentPositionValue` | 当前仓位价值；币本位为 USD 合约面值 |
| `addPositionValue` | 补仓价值；币本位为 USD 合约面值 |
| `totalPositionValue` | 补仓后总仓位价值 |
| `totalSize` | 补仓后总币数或总张数 |
| `addRatio` | `addSize / currentSize` |
| `marginUnit` | `'quote'` 或 `'base'` |
| `feeUnit` | `'quote'` 或 `'base'` |
| `riskAdvice` | 风险等级、标签和建议文本 |

## 测试与质量检查

运行全部单元测试：

```bash
npm test
```

监听文件变化：

```bash
npm run test:watch
```

当前测试覆盖：

- U 本位做多和做空。
- 币本位做多和做空。
- 加权平均和调和平均。
- 开仓费、平仓费和真实保本价。
- 零手续费边界。
- 杠杆只改变保证金的约束。
- 非法数值和非法枚举输入。
- 币本位合约面值校验。
- SAFE、RISKY 和 EXTREME 风险阈值。
- React 组件的服务端静态渲染。

完整类型检查和生产构建：

```bash
npm run build
```

该命令依次执行：

```text
astro check
astro build
```

任何 TypeScript 或 Astro 诊断错误都会阻止生产构建。

## 生产构建

生成静态站点：

```bash
npm ci
npm run build
```

构建产物位于：

```text
dist/
```

本地预览生产构建：

```bash
npm run preview
```

`astro preview` 适合本地验收，不建议直接作为公网生产服务器。

## 部署指南

本项目使用 Astro 默认静态输出，不需要 Node.js 常驻进程。任何能托管静态文件的平台都可以部署 `dist/`。

### 通用部署参数

| 配置项 | 值 |
| --- | --- |
| 安装命令 | `npm ci` |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| Node.js | 推荐 24.x |
| 环境变量 | 无必填项 |
| 服务端适配器 | 不需要 |

### Vercel

1. 将项目推送到 GitHub、GitLab 或 Bitbucket。
2. 在 Vercel 中选择 **Add New Project**。
3. 导入仓库。
4. Framework Preset 选择 `Astro`；通常可以自动识别。
5. 确认 Build Command 为 `npm run build`。
6. 确认 Output Directory 为 `dist`。
7. 将 Node.js 版本设置为 24.x。
8. 点击 Deploy。

本项目是纯静态输出，不需要安装 Vercel Astro adapter。

### Netlify

1. 在 Netlify 中选择 **Add new site → Import an existing project**。
2. 连接代码仓库。
3. 设置：

```text
Build command: npm run build
Publish directory: dist
```

4. 在站点环境变量或构建设置中将 Node.js 设置为 24.x。
5. 触发部署。

也可以使用 Netlify CLI：

```bash
npm run build
npx netlify deploy --dir=dist
npx netlify deploy --dir=dist --prod
```

最后一条命令会更新生产站点，执行前应确认目标 Netlify 站点是否正确。

### Cloudflare Pages

1. 打开 Cloudflare Dashboard。
2. 进入 **Workers & Pages → Create → Pages → Connect to Git**。
3. 选择仓库。
4. 设置：

```text
Framework preset: Astro
Build command: npm run build
Build output directory: dist
```

5. 如平台默认 Node.js 版本不同，添加构建环境变量：

```text
NODE_VERSION=24
```

6. 保存并部署。

### GitHub Pages

如果部署到仓库子路径，例如：

```text
https://username.github.io/perpetual-position-calculator/
```

需要在 `astro.config.mjs` 中设置 `site` 和 `base`：

```js
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://username.github.io',
  base: '/perpetual-position-calculator',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
```

如果仓库名是 `username.github.io` 并部署在域名根路径，则不需要配置 `base`。

可以创建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

然后在仓库的 **Settings → Pages → Build and deployment** 中选择 **GitHub Actions**。

### Nginx

在构建机上生成产物：

```bash
npm ci
npm run build
```

将 `dist/` 上传到服务器：

```bash
rsync -avz --delete dist/ user@server:/var/www/perpetual-calculator/
```

示例 Nginx 配置：

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name calculator.example.com;

    root /var/www/perpetual-calculator;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(js|css|svg|png|jpg|jpeg|webp|woff2?)$ {
        expires 7d;
        add_header Cache-Control "public, max-age=604800, immutable";
        try_files $uri =404;
    }
}
```

检查并重新加载 Nginx：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

正式站点应通过 Certbot、云负载均衡或其他证书服务启用 HTTPS。

### Docker + Nginx

如果希望以容器形式部署，可以在项目根目录创建 `Dockerfile`：

```dockerfile
FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
```

构建并运行：

```bash
docker build -t perpetual-calculator .
docker run --rm -p 8080:80 perpetual-calculator
```

访问：

```text
http://localhost:8080
```

生产环境建议通过编排平台、反向代理或云负载均衡配置 HTTPS、健康检查和日志收集。

### 仅上传静态文件

对于对象存储或传统虚拟主机，只需：

```bash
npm ci
npm run build
```

然后把 `dist/` 目录内的内容完整上传到站点根目录。不要只上传 `index.html`，否则 React 客户端脚本和 CSS 资源会缺失。

## 限制与风险说明

### 当前没有计算强平价

准确强平价通常至少需要：

- 全仓或逐仓模式。
- 钱包可用余额和额外保证金。
- 当前标记价格。
- 维持保证金率。
- 风险限额或仓位档位。
- 交易所的强平费、保险基金和撮合规则。

本项目只计算手续费修正保本价，不能把它当作强平价。

### 当前不能完整比较两种执行顺序

输入模型没有以下字段：

- 当前市场价或标记价格。
- 计划先平仓的数量或比例。
- 计划平仓成交价。
- 平仓滑点。

因此策略 A 和策略 B 当前只改变风险建议；两者的数值结果都表示“当前仓位 + 计划补仓”的目标状态。项目不会伪造先减仓路径的已实现盈亏、手续费和剩余仓位均价。

要实现严格的路径比较，需要新增 `closeSize` 和 `closePrice`，并分别累计每一步的已实现盈亏、开平仓费和剩余仓位成本。

### 未包含的成本和规则

- 资金费率。
- 买卖价差和市场冲击。
- 滑点。
- 交易所价格精度、数量步长和最小名义价值。
- maker/taker 费率差异和返佣。
- 历史费率变化。
- 维持保证金阶梯。
- 强平手续费、保险基金规则和自动减仓机制。
- 税费和当地监管要求。

### 数值精度

计算引擎使用 JavaScript `number`。它适合策略估算和界面展示，但不应直接代替交易所账本的定点数或 Decimal 计算。在接入真实下单系统前，应增加：

- Decimal 或整数定点计算。
- 交易所 tick size 和 step size 对齐。
- 订单最小数量与最小名义价值验证。
- 交易所实际成交回报校准。

## 常见问题

### 为什么杠杆不会改变补仓均价？

均价由成交价格和成交数量决定。杠杆只是改变建立相同名义仓位需要占用多少保证金。

### 为什么真实保本价不是账面均价？

因为平仓盈利需要同时覆盖已经发生的开仓手续费和未来平仓手续费。多头保本价因此略高于均价，空头保本价略低于均价。

### 为什么币本位必须填写每张面值？

调和平均价中的相同面值可以约掉，但保证金和手续费是绝对金额，必须知道每张合约代表多少 USD 名义价值。

### `currentPrice` 是当前市场价吗？

不是。它表示当前剩余仓位的合成入场均价。计划补仓价格填写在 `addPrice`。

### 为什么策略 A 也会显示补仓后的结果？

当前模型没有计划减仓数量和减仓成交价，所以无法准确重建“先减仓再补仓”的完整现金流。界面统一展示当前仓位与计划补仓合并后的静态情景，策略字段只用于风险提示。

### SAFE 是否意味着没有风险？

不是。SAFE 仅表示相对防守的操作顺序。交易方向错误、极端行情、流动性不足或过高杠杆仍可能导致重大损失。

### 能否直接接入交易所自动下单？

当前版本不建议这样做。项目没有 API Key 管理、签名、订单状态机、幂等控制、精度校验、限频、熔断和审计日志。若扩展为交易服务，应将这些能力作为独立安全层设计。

## 后续扩展方向

- 增加当前市场价、减仓数量和减仓成交价，完整比较策略 A/B 的现金流路径。
- 增加资金费率和持仓时间预算。
- 增加 maker/taker 两套开平仓费率。
- 根据交易所规格自动读取币本位每张面值、价格精度和数量步长。
- 增加逐仓/全仓、维持保证金率和风险档位，单独实现强平价估算。
- 使用 Decimal 或定点整数替代浮点数。
- 增加多次分批补仓和分批减仓模拟。
- 增加价格情景表和盈亏曲线。
- 提供后端 API、保存方案和历史计算记录。
- 增加中英文界面与可配置计价币符号。

## 安全与免责声明

- 不要在前端代码中写入交易所 API Key 或私钥。
- 不要把计算结果视为交易所最终账单。
- 下单前应核对交易所合约面值、手续费等级、标记价格和保证金规则。
- 高杠杆、逆势补仓和先补仓后减仓都可能显著扩大损失。
- 用户应根据自身风险承受能力独立判断，并为滑点和极端行情保留充足缓冲。
