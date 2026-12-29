# What a minimum plan means

The [Electric Quilt printing guide](https://support.electricquilt.com/articles/print-a-foundation-piecing-pattern/) describes sectioning and numbering. [Bridges 2022](https://archive.bridgesmathart.org/2022/bridges2022-347.html) discusses paper piecing with patch subdivision. The question here is narrower. Given a fixed drawing and a per-sheet patch limit, how many foundations are necessary, and which neighbours have to end up on different sheets? No comparison with a commercial optimiser or claim about user demand is implied.

The [traditional Sawtooth Star layout](https://www.scrapish.com/star-quilt-pattern.html) is a centre square, four corners and four flying geese units. The coordinates, test designs, textures and artwork here were constructed for this project. The star is a design calculation. The numbers below are software measurements.

## Method

- **engine.mjs** checks every directed edge against every other vertex of its polygon. After winding normalisation, strictly positive turns exclude duplicate vertices, self-intersections and flat corners. Pairwise separating axes allow touching. Containment, disjoint interiors and the exact area sum establish coverage. Integer cross products and even the sum of 768 absolute determinants stay below 2^53. Supporting lines have primitive integer directions and a fixed sign. Intersecting collinear edge intervals gives positive-length contacts, including partial overlaps at T junctions.
- A state is a convex union of whole patches, indexed by a BigInt mask. Every legal split is supported by at least one contact. Precomputed side masks reject lines with a straddling patch or an empty side. Both children are convex by half-plane intersection. A non-singleton with no legal split is a certificate of failure even inside a larger block. The first ancestor cut that separates any two of its patches would have to be a legal split of that subset.
- A singleton has cost and count one. Within capacity, try removing each final singleton across a full seam, retaining cost one if the remainder is one section. Both orientations are possible for a pair. Also consider each split into two assemblies at the sum of their costs. This exhausts the last operations allowed by the model. Optimal substructure follows because a cheaper child could replace the original one without moving its boundary.
- For a join, multiply the two child counts. For a final singleton, inherit the remainder count. Sum over tied minimum choices. The final line is unique given the two resulting regions, and its orientation is fixed. Exchanging two assembly children or interleaving independent tasks adds no plan. Reversing the first pair within a foundation changes its base patch and counts separately.
- Mark contacts across a join and inherit both children's marks. Over tied choices take union for possible and intersection for necessary joins. A one-section solution has no such marks. Rank intervals follow supporting-line discovery order with the second child varying fastest. A contact query skips incompatible subtrees, descends into the child containing both neighbours, and picks the first admissible rank. Ranks depend on input ordering. Counts and ranks are decimal strings.
- **app.mjs** uses the same synchronous solver as **cli.mjs**. For example, `solve(input,"150529")` returns a plan with zero-based patch IDs in each section's order. Seam j attaches entry j+1. In the postorder join list, IDs below minimum refer to sections. ID minimum+j refers to join j. Contact sameRank and crossRank are the first one-based witnesses, null when absent. A blocked report has count "0", null minimum and rank placeholder "1". Replay recomputes the report, so independent testing matters.
- **guide.mjs** maps points to millimetres, flips horizontal position only on foundation sheets and keeps labels readable. Pages are 190 × 200 mm. The reduced front view is for assembly. Fine-detail warnings are heuristic. Use the numeric report on narrow pieces where strokes or labels may merge.

The search can grow exponentially in the patch count. It aborts above 30,000 visited states, 150,000 candidate splits or 2,500,000 line tests without returning a partial optimum. These counters bound search work, not peak memory or browser latency. A difficult input can occupy the UI thread. Inputs are limited to 64 patches and ranks to 200 digits. The CLI reads complete JSON files into memory.

## Checks and results

The Python oracle grows groups **forward**. It checks that the convex hull area equals the sum of member areas. Two disjoint convex children filling a convex hull meet across a full straight seam by separation. It enumerates covers and deduplicates legal merge trees. This avoids sharing the production line catalogue or its last-operation recurrence.

| Test | Observed |
|---|---|
| Star, cap 4 | Lower bound ceil(17/4) = 5 attained. 99 feasible section subsets, 82 five-group covers, 64 assemblable partitions, 128 trees and 704,512 plans. Each of the 20 contacts is optional. |
| Small designs | 360 generated from seed 70313 plus four fixtures. Agreement on minimum, exact counts and 2,400 contact classifications including 79 blocked designs. All 3,179 returned ranks distinct within each design and checked, including first witnesses. |
| Negative controls | Independent checker rejected seven corruptions. CLI rejected the stored damaged seam. Five further mutations failed replay. Low thresholds injected individually exercised all three work limits. |
| Output | 304 SVG pages checked for membership, mirror coordinates, size and scale bar. Chromium printed six pages per paper size. Rasterised at 254 dpi, all 12 bars span 503 pixels including the 0.32 mm stroke, within the 495–505 range. |
| Interaction | English and Simplified Chinese, keyboard, import, blocked case, witness jumps, 64-patch input, refresh, seven downloads per width and resource checks. Six axe scans per viewport found no violations. Phone widths are emulated. No physical device or screen reader trial. |

The baseline chooses the first least-imbalanced legal split by patch count, stopping whenever one section suffices. It is sensitive to ties. Reversing the six patches of the 2 × 4 counterexample in tests/core.mjs changes its cost from 3 to 4. The optimum stays 3 with 8 plans.

| Design | Cap | Minimum | Balanced | Full solver ms | Balanced ms |
|---|---:|---:|---:|---:|---:|
| Star | 4 | 5 | 6 | 4.628 | 1.374 |
| Stepping Stones | 4 | 4 | 4 | 0.553 | 0.133 |
| Pinwheel | 5 | blocked | blocked | 0.098 | 0.027 |
| 8 × 8 | 8 | 8 | 8 | 15.697 | 5.828 |
| 16 × 4 | 8 | 8 | 16 | 18.358 | 9.919 |
| 64 × 1 | 8 | 8 | 8 | 57.814 | 8.210 |

Same inputs, CPU process and 128 MiB V8 old-space setting. Seven timed runs after warm-up, alternating order, medians above. Peak Linux RSS across both methods was 205.51 MiB. The standalone baseline computes only a cost on prevalidated data. The full solver includes validation, baseline cost, counting, witness ranks and plan reconstruction. It took longer in every row. Savings in sections vary and have no demonstrated translation to sewing time. Raw runs and hardware are in evidence/bench.json.

Tested with Linux x64, Node 24.22.3, Python 3.12.14, Chromium 156.0.8078.79 and Poppler 26.05.0. Test dependencies only, Playwright and playwright-core 1.62.1 (Apache-2.0), axe-core 4.11.0 (MPL-2.0), optional macOS fsevents 2.3.2 (MIT). None are shipped in the static site. The source and original examples are MIT licensed.
