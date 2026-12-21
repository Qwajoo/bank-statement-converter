# Excel 支出合计示例：实现边界与证据缺口

## 1. 状态与证据等级

- Change：strat-2026-12-21-7b9b70d3；Task：task_4afc2d0c9fc446108842。
- 接受已确认的 main 基准 `0b0c124131f29413dd4838f2653a7656ad22764f`。平台已提供该基准为默认分支当前 HEAD 的事实，不再要求确认 HEAD。
- 本轮仅依据提供的源码快照进行只读分析，仅新增本报告。不修改页面、工具、测试、价格、CSV 页面或部署配置，不创建预览，不安排部署。
- 下文“静态事实”指源码中的声明或操作；“静态推导”指在给定数据和库按调用约定执行的前提下推得的结构，均不等于下载或运行实证。
- 当前未取得已有最新 main 预览的 URL、版本与行为记录，未取得生产 Worker 实际服务来源及对照记录，未取得实际下载 XLSX 或电子表格重算记录。因此不得发布声称示例已核实的新文案。本报告不是功能交付。
- 上轮失败原因按本任务提供的诊断记录为缺少运行环境与实际工作簿证据，不是主分支版本不明；本轮未获逐次运行时错误原文，不补写其细节。

## 2. 页面入口与最小替换边界

### 源码定位（文件、符号及唯一内容锚点）

| 位置 | 静态事实与兼容约束 |
| --- | --- |
| `lib/p0.ts` → `p0RouteInfo.excel`、`p0PathToKey`、`p0Meta` | Excel 规范路径为 `/bank-statement-to-excel/`；标题、描述、H1 与元数据在这里定义。本次后续文案替换不需要改它们。 |
| `app/[...path]/page.tsx` → `generateStaticParams`、`generateMetadata`、默认 `Page` | 拼接带尾斜杠路径，经 `p0PathToKey` 匹配后渲染 `<P0RoutePage routeKey={p0Key} />`；其他路径保持原分流。 |
| `components/P0RoutePage.tsx` → `toolConfig.excel` | Excel 工具默认 `format: "xlsx"`，CTA 为 `Convert to Excel`。 |
| 同文件 → 默认 `P0RoutePage` | 先渲染 `#tool.p0-tool-section` 内的 hero 和 `P0Tool`，再渲染 `.p0-content`；仅 `routeKey === "excel"` 渲染 `ExcelContent`。末尾保留 `SiteFooter` 和 `SiteEvents`。 |
| 同文件 → `ExcelContent` 首个 section，`aria-labelledby="why-xlsx"` | 原生工作簿优势区块：kicker 为 `NATIVE XLSX OUTPUT`，H2 为 `Why native XLSX matters`；含优势段落、说明用交易表、默认列及可排除 Balance 的段落，末段含现有 CSV 比较链接。 |
| 同文件 → `ExcelContent` 其余 section | `review-xlsx-rows`、`xlsx-or-csv`、`excel-steps`、`excel-limits` 及末尾 `RelatedLinks` 都在目标区块之外，不替换。 |

**可兼容的最小范围：**后续仅替换 `ExcelContent` 中从 `<section className="p0-section" aria-labelledby="why-xlsx">` 到它对应的首个 `</section>` 内的访客说明。保留 section 容器、`aria-labelledby` 与 H2 的 `id="why-xlsx"` 对应关系，复用现有说明/示例样式，不重写整个 `ExcelContent` 或共享组件。

原首区块的表格明确标为 `Illustrative example`，说明为解释用布局而非客户数据。表内依次是入账 3,400.00、支出 412.50、支出 145.90；这只是 JSX 内容，没有驱动 `P0Tool` 的样本导入或下载功能，也没有 SUM/COUNT 公式。表格不能作为实际导出证据。

### 必须保留的转换入口、路由及其他内容

- `P0RoutePage` 的 `#tool`、hero、`P0Tool` props、工具优先于文章的 DOM 顺序保持原样。
- `SiteHeader` 的首页品牌链接 `href="/"`；`SiteFooter` 的 `Converter` 首页链接；`RelatedLinks` 中 `Bank statement converter home` 的 `href="/"` 均为现有返回转换入口，须保留。不要臆造当前不存在的返回按钮。
- 保留现有路由、导航、元数据、相关链接及目标区块之外的全部内容；目标区块原有 CSV 比较链接也应保留其目的地，不借此修改 CSV 页面。
- 不修改 `CsvContent`、`GuideContent`、`BookkeepersContent`、共享 `existingLimits`、价格、工具和导出逻辑。

## 3. Excel 工具到下载的调用链

以下均为源码事实，未执行浏览器操作：

1. `components/p0/P0Tool.tsx` → 默认 `P0Tool`：保存 `file`、`rows`、`lines` 等状态；`balance` 初始值为 `true`。
2. 同文件 → `choose`：选择文件后重置旧结果并进入 ready；上传区域支持点击、Enter/空格和拖放，实际 file input 为 hidden。
3. 同文件 → `primaryAction`：已有 rows 时调用 `download(format)`；ready 状态调用 `run`；Excel 页的 format 来自 `toolConfig.excel`。
4. 同文件 → `run`：先调用 `statementPages`，在额度路径检查后调用 `readStatement`，将 `result.rows`、`result.lines` 存入状态；无行时显示错误，不显示空成功。额度验证路径保持不动。
5. `lib/statement-engine.ts` → `readStatement`：用 PDF.js 读取文本，按页及坐标组合 `SourceLine`，调用 `parseStatement` 得到 `Transaction[]`。该结构包含字符串 date/description/debit/credit、可为 null 的 balance，以及 page/snippet/flags。
6. `P0Tool` → `edit`：修改行中的原始字符串，不自动把金额改成数值；`normalized` 在下载前处理日期顺序并对 debit、credit 和非 null balance 调用 `cents` 校验，但返回值仅替换 date，金额仍为原字符串。
7. `P0Tool` → `download(kind)`：取 `normalized()`；XLSX 分支调用 `await xlsxBytes(data, balance)`。CSV 分支独立调用 `csvBytes`，不在本轮修改范围。
8. `lib/statement-xlsx.ts` → `xlsxBytes`：动态导入 `xlsx`，构造表头和二维数组，调用 `aoa_to_sheet`、`book_new`、`book_append_sheet`、`XLSX.write`，返回 `Uint8Array`。
9. `P0Tool` → `save`：创建 Blob 和对象 URL，通过临时 anchor 下载；XLSX 名称为 `statement.xlsx`，MIME 为 `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`。此调用存在不证明实际浏览器下载已成功。

## 4. 工作簿结构：静态事实、条件推导与待核实事实

| 项目 | 源码可确定的规则 | 仍需实际工作簿确认 |
| --- | --- | --- |
| 工作表 | `statement-xlsx.ts` → `xlsxBytes` 将 sheet 以字符串 `Transactions` 传给 `book_append_sheet`；仅追加此一个 sheet。 | 实际下载文件是否确有该工作表及其名称；不能把源码字符串写成已核实的下载事实。 |
| 表头 | `xlsxBytes` 的 data 首行固定为 Date、Description、Debit、Credit；includeBalance 为 true 时追加 Balance。 | 下载文件表头、顺序、范围与设置是否相符。 |
| 列与行映射 | 静态推导：按 `aoa_to_sheet(data, ...)` 默认起点约定，表头为第 1 行，数据数组索引 i 对应第 i+2 行；A/B/C/D 分别对应 Date/Description/Debit/Credit，E 为可选 Balance。 | 实际地址、行序、总行数和两笔支出的具体地址。当前没有已核实的演算地址。 |
| 支出/入账类型 | `xlsxBytes` 对每行分别执行 `Number(r.debit)`、`Number(r.credit)`，交给库的是 JS number，而不是带货币格式的字符串。 | 实际单元格类型和值是否为可参与 SUM/COUNT 的数字，是否存在异常值及显示格式差异。 |
| 日期 | 符合 `YYYY-MM-DD` 正则的字符串被构造成 UTC 午夜 `Date`，否则保留原字符串；`aoa_to_sheet` 使用 `cellDates: true`、`dateNF: "yyyy-mm-dd"`，写入时也指定 cellDates。 | 导出后实际存储类型、日期显示和电子表格中的读取结果；不能保证每个源日期都是合法、无歧义的日期。 |
| Description | 直接传递 `r.description` 字符串。page/snippet/flags 没有进入工作簿数据数组。 | 下载内容是否与已审核行一致；警告仍在页面中，不应声称工作簿包含警告列。 |
| Balance 空值 | `r.balance === null` 时传空字符串，否则 `Number(r.balance)`；取消 includeBalance 则整列不传。 | 空字符串最终序列化为怎样的单元格、实际空值与类型，以及设置在下载文件中的表现。 |
| 公式和格式 | `xlsxBytes` 没有生成 SUM/COUNT 公式，也没有设置金额的两位小数 number format。 | 必须在电子表格中另行添加并重算公式；数值 558.4 显示成 558.40 的格式也应记录，不把格式当计算证据。 |

若把当前 JSX 三行说明数据按完全相同顺序作为导出输入，按上述默认坐标约定可推导两笔支出落在 C3、C4；**这只是条件推导，不是实际样本地址，不能据此直接发布公式。**实际采集样本的行序必须独立确认。

### 金额、空格、缺失与零的边界

- `statement-engine.ts` → `parseStatement`：没有识别出金额的日期候选行仍会生成 debit/credit 为 `"0.00"`、balance 为 null 的行，并附 `Amount columns unresolved; edit this candidate row`。普通分支也以两个 `"0.00"` 初始化，之后按识别的列或方向赋值；三金额分支会附列映射警告。这不是缺失金额已经被核实为零。
- `parseStatement` 的金额方向可取自 CR/DR、符号、余额变化或描述词，并有复核警告；示例必须对照原文确认支出方向，不能仅凭金额外观认定。
- `statement-engine.ts` → `cents` 会 trim、去掉货币符号/空格/逗号及末尾 CR/DR，再校验金额；空字符串和纯空格不通过。`P0Tool.normalized` 因此会阻止这类空白 debit/credit 经正常下载流程输出，异常被 `download` 捕获并显示导出中断消息。
- `normalized` 只验证，不用 `decimal(cents(...))` 替换原金额字符串。`xlsxBytes` 的 `Number(...)` 与 `cents` 接受的表示形式并不完全等价，例如带千位逗号或货币符号的原字符串可能通过前者之前的金额校验，却不能被 `Number` 正常转成有限数字。这里是静态兼容风险，不是已经复现的故障；本任务不修工具逻辑。
- 独立调用 `xlsxBytes` 没有 `cents` 校验，JS `Number("")` 或 `Number("   ")` 会得到零，但不能据此声称页面下载路径把空白当零，也不能建议访客用零填补未确认金额。
- 后续说明须让访客在 COUNT 不足时回查原 PDF、漏行、空格、空值和文本金额。即使 COUNT 达到预期，也不能证明没有缺失，因为候选行可能已有数字零；还须核对来源和警告。

## 5. 统计与输入布局兼容约束

- `P0RoutePage` 末尾保留 `<SiteEvents />`；当前快照未提供其组件实现，不推断加载器或同意机制的具体行为，不增加或替换统计标签。
- `P0Tool` → `track` 调用现有 `event`；`run` 记录 task_start、statement_read 和失败事件；`download` 通过 completedTask、exportedKeys、exportedTasks 去重记录 review_complete、task_complete、export；`submitUsability` 保留格式反馈去重。不得因文案修改触碰这些状态和调用。
- `lib/event-contract.mjs` → `eventFields`、`eventPaths`、`cleanEvent`、`cleanEventPath` 定义现有事件字段和 Excel 路径白名单，保持不变。没有读取 `lib/aggregate.ts` 的实现，本报告不把测试中的引用当作该文件的直接分析。
- `app/p0.css` → `.p0-container`、`.p0-upload`、`.p0-file-name`、`.p0-action-row`、`.p0-cta` 及 max-width 768px/560px 媒体查询：源码支持移动端上传区纵向排列、文件名换行、主按钮全宽；表格通过 `.p0-table-wrap` 局部横向滚动。这些只是静态样式依据，不能证明 320×568 或桌面的实际输入可见。
- 后续须在已有预览记录 320×568 与桌面（记录具体桌面尺寸）的初始输入入口、文件选择后名称和主按钮可见性、键盘可达性，以及返回入口；保留截图与行为记录。实际 file input 原本 hidden，应验证可见的上传触发区，而不是擅自改为显示原生输入。当前这些可见性结果均待核实。

## 6. 必须由 Shipsite 补齐的外部证据

### A. 复用已有最新 main 预览，不新建任务

提供已有预览 URL、版本/构建标识及与已接受基准的对应记录，附 Excel 页面现有内容、转换、审核、下载、返回入口、统计和移动/桌面输入行为记录。无需再次确认 HEAD，不重复创建预览任务；若记录不可访问，先补访问或已有记录，不用本报告代替验证。

### B. 生产实际服务来源与预览对照

生产目标保持 `bankstatementconverteronline.com`、Worker `bank-statement-converter`。Shipsite 须提供实际服务的 Worker 版本、源码/构建来源、资产版本及其对应关系，并记录生产与上述隔离预览在同一 Excel 流程中的行为对照及差异。

`wrangler.toml` 的 name/main/assets/env 声明只说明仓库意图；`worker.mjs` 默认 fetch 中的 `handleApi`、`env.ASSETS.fetch` 和可选 `X-Shipsite-Worker-Version` 响应头只说明仓库实现。两者都不是已验证的生产服务来源。即使取得版本响应头，也需关联平台版本和资产来源。当前无线上响应或平台版本记录；不能因仓库缺少其他服务代码就判断线上功能不存在。来源未核实时保留服务功能原样。

### C. 实际下载 XLSX 与同范围重算验收

以下全部为待核实条件，不是已通过的结果：

1. 从上述可追溯预览的 Excel 页面完成真实转换并下载 XLSX，使用非客户的演算输入，保留输入、审核后数据、导出设置、下载时间、文件标识及原始下载文件。
2. 实际打开文件，记录工作表名称、表头、行序、支出列和单元格地址；在已核实支出单元格中确认 412.50、145.90 与原文一致，记录值及单元格类型。
3. 选定恰好覆盖这两笔演算支出的范围 R，避免带入其他数字支出或合计单元格。记录 R 的真实地址；SUM 与 COUNT 必须引用完全相同的 R，不能用不同端点或仅手写两数计算。
4. 在范围外的单元格输入实际 `=SUM(R)` 与 `=COUNT(R)`（R 只是本报告占位符，验收记录须换成完整真实范围，必要时含工作表名），执行电子表格重算。
5. 记录软件及版本、重算方式、公式所在单元格、完整公式、实际结果及显示格式，保留计算后文件和截图。目标为 SUM **558.40**、COUNT **2**；目前仅为验收期望，没有取得实测结果。算术推导不是通过记录。
6. COUNT 不足或结果不符时，逐项核查原文、漏行、范围、空格、空值、文本金额和警告，不用零填补缺失以凑合计；修正并重新导出后重复同范围验收。若发现工具兼容问题，另行获准处理，不扩大本任务。

`checks/engine.mjs` 的现有断言涉及金额解析、方向和 CSV 等，不含上述实际 XLSX 重算验收。`checks/p0-p2-browser.py` 的下载及反馈流程针对首页，脚本写有保存 XLSX 的步骤，但没有解析工作簿或对这两笔支出执行 SUM/COUNT；脚本本身和 `Opens & calculates` 点击都不是此验收实证。`checks/p0-p2-events.mjs` 是事件契约及源码守卫，不是工作簿计算记录。本轮未运行这些检查。

## 7. 后续英文访客文案要求与放行条件

外部依据齐备且对照通过后，才可在 `why-xlsx` 单一区块实施：

- 标题为 **Can Excel add up your debits?**，保留现有 H2 id 与 section 的可访问关联。
- 使用英文，自然覆盖 **bank statement to excel** 与 **bank statement converter to excel** 的意图，不堆砌关键词。
- 明确 412.50 和 145.90 是演算支出而非客户数据；只引用实际核实的列名、工作表与单元格范围，展示同范围 SUM、COUNT 及已记录的结果。
- 说明文本金额可能不参与数值合计/计数；计数不足时先核对原文、空格、空值和文本金额，不把缺失当零，不承诺所有金额无需清理。
- 保持原返回转换入口、路由、统计、输入布局及其他内容，确认 320×568 和桌面可见输入入口后才放行。

**当前结论：**静态实现边界已定位；实际工作簿、重算、预览行为和生产来源对照仍待核实。保持产品原样，后续实施不得绕过这些证据门槛。
