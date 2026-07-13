# 永续合约策略与风控计算器实施计划

## 文件职责

- `src/lib/types.ts`：输入、结果、单位、风险等级和错误类型。
- `src/lib/calculator.ts`：验证、U 本位与币本位金融公式、风险建议纯函数。
- `src/lib/calculator.test.ts`：公式与边界条件单元测试。
- `src/components/Calculator.tsx`：受控表单、结果面板、风险状态与格式化。
- `src/pages/index.astro`：Astro 页面入口及 React 水合。
- `src/styles/global.css`：Tailwind 入口与基础主题。
- `package.json`、`astro.config.mjs`、`tsconfig.json`：最小运行、测试与构建配置。

## Task 1：建立可执行的测试外壳

- [ ] 创建 `package.json`、Astro/React/Tailwind 配置和测试脚本。
- [ ] 创建 `src/lib/calculator.test.ts`，先覆盖 U 本位多头均价、保证金、手续费与保本价。
- [ ] 运行 `npm test`，确认因 `calculatePosition` 尚不存在而按预期失败。
- [ ] 若当前目录之后纳入 Git，在本任务完成后提交 `test: define linear contract calculator behavior`。

## Task 2：实现计算类型和 U 本位公式

- [ ] 创建 `src/lib/types.ts` 和最小 `src/lib/calculator.ts`。
- [ ] 运行 U 本位测试并确认通过。
- [ ] 增加 U 本位空头、零手续费、杠杆隔离和非法输入测试，逐项经历失败再实现。
- [ ] 若当前目录之后纳入 Git，在本任务完成后提交 `feat: add linear perpetual calculations`。

## Task 3：实现币本位公式和风险引擎

- [ ] 先为币本位调和均价、币计价保证金/手续费、多空保本价写失败测试。
- [ ] 实现币本位分支并确认测试通过。
- [ ] 先为 SAFE、RISKY、EXTREME 边界写失败测试。
- [ ] 实现风险建议和动态纪律文案并确认测试通过。
- [ ] 若当前目录之后纳入 Git，在本任务完成后提交 `feat: add inverse contracts and risk advice`。

## Task 4：实现 React 面板和 Astro 页面

- [ ] 创建 `src/components/Calculator.tsx`，实现字符串草稿状态、解析、双向绑定和条件面值字段。
- [ ] 创建 `src/pages/index.astro` 与 `src/styles/global.css`，通过 `<Calculator client:load />` 接入。
- [ ] 运行 `npm run build`，修复类型或 Astro 集成错误。
- [ ] 若当前目录之后纳入 Git，在本任务完成后提交 `feat: build perpetual strategy calculator UI`。

## Task 5：最终验证

- [ ] 运行完整 `npm test`，预期所有测试通过且退出码为 0。
- [ ] 运行 `npm run build`，预期 Astro check 无错误且生成 `dist/`。
- [ ] 启动本地开发服务器并用浏览器验证响应式双栏、四种合约方向组合及三种风险色彩。
- [ ] 复核页面免责声明、单位和策略输入限制。
- [ ] 若当前目录之后纳入 Git，在本任务完成后提交 `chore: verify calculator application`。
