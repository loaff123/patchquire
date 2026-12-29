# PatchQuire

[Open PatchQuire · 在线体验](https://loaff123.github.io/patchquire/)

A 17-patch Sawtooth Star fits on **five foundations** with at most four patches per sheet. A balanced split takes six. Which seams can you move while keeping five? Select **Required joins**, pick P0 + P5, then try **Keep together** (plan 150529) and **Separate** (plan 1). Both plans use five sheets.

PatchQuire searches a rectangular quilt block for the fewest foundation paper piecing sections. It keeps every patch intact. It also identifies the joins shared by all minimum plans, shows the sewing and assembly order and makes mirrored guides. Everything runs locally. Reloading clears edits, so save a JSON report before leaving.

## Try it

Run `node cli.mjs` for the full offline example. Node 24.22.3 was tested. No packages are needed at runtime.

```sh
node cli.mjs star.json > plan.json
node cli.mjs --verify plan.json
node cli.mjs --svg plan.json > star.svg
python3 -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/ in a modern browser. Select the block title to switch designs. Stepping Stones has six compulsory joins. Pinwheel has no permitted straight split. Expand a row to see patch indices and seam coordinates. **Print** gives a reduced front key followed by a horizontally mirrored page for each section. The SVG stacks these pages vertically.

**Measure the 50 mm bar at 100% print scale.** The finished block spans 150 mm on its longer side. Add seam allowances separately. Check fabric coverage, direction, small details and bulk before sewing. This is a geometric plan. No physical sewing or printer trial has been made.

## Your own block

Paste this into **Edit JSON** or save it as a CLI input.

```json
{"width":2,"height":1,"cap":2,"patches":[[[0,0],[1,0],[1,1],[0,1]],[[1,0],[2,0],[2,1],[1,1]]]}
```

Expect one section, two orders and a contact that never separates sections. Set cap to 1 to force a join. A saved report can also be pasted into the editor. Only the input and selected rank are reused. Use `--verify` to compare all fields with a fresh solution.

- Use exactly the four fields above. Integer dimensions range from 1 to 10000. The patch count and cap range from 1 to 64. Origin is top left, y increases downwards.
- Tile the full rectangle with strictly convex polygons, 3–12 integer vertices each, either winding, no repeated closing vertex or redundant collinear point. Point contacts do not form seams.
- Each addition and each join follows a straight line across the combined unit. Partial seams, patch subdivision, fabric consumption and ease of sewing are outside the objective. A blocked result applies only to these rules.
- Plans count within-section orders and binary assembly trees. One layout can have many plans. See [the report](REPORT.md) for exact conventions, limits and measurements.

## Reproduce

```sh
sh tests/run.sh
npm ci --ignore-scripts --no-audit --no-fund
BENCH=1 BROWSER=1 SCALE=1 sh tests/run.sh
```

The first line uses only Node and Python 3.10+ standard libraries. The full run needs Linux, Chromium (set `CHROMIUM` if outside /usr/bin/chromium), Poppler pdftoppm and locked test packages. Results go to dist/. See [release gates](ACCEPTANCE.md) and [reference outputs](evidence/). [MIT licence](LICENSE).

## 简体中文

锯齿星有 17 片布，每组最多 4 片时，均衡分割需要 6 组，最少只需 **5 组**。打开“必需接缝”，选 P0 与 P5，分别查看“同组”的方案 150529 和“分组”的方案 1。两种方案都只需 5 组。

PatchQuire 在保留每块布片的前提下，寻找所需纸样最少的分组，标出所有最优方案中必须分组的接缝。点击图案名称可切换示例。“阶梯”有 6 处必需接缝，“风车”无法沿贯通直线分割。展开各行查看缝制顺序和正面坐标。计算在当前页面进行，刷新前请下载 JSON 报告。

运行 `node cli.mjs` 即可离线体验。按上方命令生成报告、校验、导出 SVG 或启动网页后，点击“中文”。在“编辑 JSON”中粘贴上面的两片示例，结果为 1 组、2 种顺序。把 cap 改成 1 后，两片必须分组。导入报告时只读取图案和方案编号，所有结果重新计算。完整校验使用 `node cli.mjs --verify plan.json`。

宽高为 1 至 10000 的整数，片数和每组上限均为 1 至 64。原点在左上角，向下为正。每片是 3 至 12 个整数顶点组成的严格凸多边形，顺逆时针均可。不要重复首点或添加共线中间点。所有布片须无重叠、无空隙地铺满矩形。每次添加一片或拼合两组都必须使用贯穿当前拼合单元的直缝。方案数计入组内缝制顺序及组间拼合树，同一种分组可以对应多个方案。

“打印”会先给出正面缩略图，再逐页输出左右镜像纸样。SVG 是连续长图。**按原尺寸打印并量取 50 毫米标尺**。成品长边 150 毫米，需另加缝份。几何模型不考虑布料覆盖、纹向、厚度、用料和操作难度，尚未实物打印或试缝。上方复现命令中的 `sh tests/run.sh` 只需 Node 与 Python 标准库，完整测试另需 Chromium、Poppler 及锁定的测试依赖。
