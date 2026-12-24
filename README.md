# Gowaak Operations

**An Arabic-first operations workspace for an Egyptian print-on-demand brand.**

Designed by Fares Karam for Gowaak (جواك). This public portfolio edition presents the product design and a runnable local demonstration with fictional records.

![Gowaak Operations dashboard on a laptop in a print workshop](docs/media/Gowaak-Behance-Cover-1920x1080.png)

[Arabic case study — PDF, 16 boards](docs/media/Gowaak-Behance-Case-Study.pdf) · [Walkthrough — 1:58, 1080p, MP4](docs/media/Gowaak-Operations-Walkthrough.mp4) · [Run the demo](#run-the-demo)

## The design challenge

A print-on-demand brand works across design files, product variants, supplier wallets, shipping, returns and settlements. Gowaak Operations brings these workflows into a right-to-left workspace so a small team can see what an order needs, where its money is and what is ready to close. The interface uses Gowaak's yellow and charcoal identity, Rubik typography, live search, an expandable sidebar, and light and dark themes.

## From wireframes to the product

The wireframes below were reconstructed from the implemented interface to explain its structure. The UI and Studio visuals are captured from the functioning demo.

![Reconstructed wireframes for orders, order detail and the product Studio](docs/media/case-study/02-wireframes.png)

![Current work cycle and archive eligibility](docs/media/case-study/05-orders.png)

## What the workspace does

| Area | Workflow |
| --- | --- |
| Orders | Current round, manual archive, status dropdowns, customer and product details, bulk actions, deposits and outstanding collection |
| Inventory | SKU and variant matching, stock allocation, return disposition and stock valuation |
| Suppliers | Manual supplier choice, fulfilment tracking, configurable wallet models and shipping costs |
| Product Studio | PSD-derived template inspection, design areas, live mockup preview, alignment, layers, pattern and colour controls, PNG/JPG/WebP export and batch ZIP |
| Sticker Maker | Image or text input, print size, outline thickness and colour, transparent PNG/WebP output |
| Finance | Cash and external wallets, pending collections, withdrawals and fees, transfers and ledger |
| Round close | Open-order review, trading result, funding terms, configurable partner allocation and brand reserve |
| Workspace | Global search, profile, role permissions, reports, notices and team tools |

### A practical order

A fictional tote bag order totals EGP 425. Record EGP 25 as a bank deposit and EGP 400 remains collectible. Select a supplier and a matching stock unit, mark delivery, then confirm collection. The outstanding collection is recorded at the selected recipient and the closed order can be archived.

![Order detail and deposit calculation](docs/media/case-study/06-deposit.png)

Supplier fulfilment is intentionally manual. The workspace records the selection and execution details. EasyOrders integration code is included for context, while live configuration, lookups and inbound callbacks are disabled in this portfolio runtime.

### Product Studio

The included mouse pad template demonstrates an extracted design region from a layered mockup. Upload the example artwork, place it on the artboard, inspect the layer tree, review the preview and export the product image. More complex PSD warp or layer effects require visual review.

![The print file and actual exported product image](docs/media/case-study/08-studio-output.png)

![Working editor with canvas, layer controls, alignment and live product preview](docs/media/case-study/09-studio-workbench.png)

![Sticker Maker with text, print dimensions and outline](docs/media/case-study/11-sticker-workshop.png)

### Money and round management

Delivery creates a pending collection. Confirmed collection records the balance at the designated source. Internal transfers move money between accounts and fees are modelled separately. Stock returned in sellable condition retains a recorded value, while shipping and damaged or missing units are accounted for separately. The round review gathers remaining work, recorded results and applicable allocation terms.

![Account summary and balance categories](docs/media/case-study/12-finance.png)

![Round closure and review steps](docs/media/case-study/14-round-close.png)

## Run the demo

Requirements: Node.js 24 or later (the local adapter uses the built-in node:sqlite module).

~~~sh
npm ci
npm run dev
~~~

Open http://127.0.0.1:4173/. No external API credentials are needed.

- The local adapter provides a fictional administrator and an in-memory SQLite database. Browser preferences and some Studio state can also persist locally.
- Find **GW-1039** in the order desk. In the preparation dialog, a fictional UUID such as 00000000-0000-4000-8000-000000000039 can be used in this demonstration.
- Open **المنتجات والمخزون → استوديو المنتجات**, select the mouse pad mockup and upload [the sample print design](examples/print-study.png).
- For a clean session, restart the demo server and clear this localhost site's storage if needed.

The server is bound to loopback and supplies development-only simulated authentication. Use a real identity provider and durable data storage for a production deployment. The portfolio configuration disables EasyOrders credentials, lookups and webhooks.

## Implementation

The project uses native JavaScript modules, HTML/CSS, an RTL interface, a Worker-compatible application server and SQL migrations. The local adapter emulates the database and object storage interfaces. The Studio uses Fabric, ag-psd and browser canvas rendering, bundled with esbuild.

~~~text
dist/         Arabic UI modules, styles, fonts, fictional workbook
src/studio/   Editor, template inspection, PSD parsing and rendering
worker/       Application API, operations and studio storage
drizzle/      SQL migrations
scripts/      Build and local demo adapter
examples/     Sample print artwork
tests/        Order, finance, rendering and catalogue regression tests
docs/media/   Case study, demo video and subtitles
~~~

Amounts are represented in integer piastres in the transaction model. Order transitions are checked before committing, stock allocation is tracked and operation revisions guard concurrent changes.

~~~sh
npm test
npm run build
~~~

All 47 regression tests passed in this portfolio edition. These checks cover functionality; they do not establish production business outcomes.

## Watch the walkthrough

[![Watch the two-minute Arabic visual tour](docs/media/case-study/09-studio-workbench.png)](docs/media/Gowaak-Operations-Walkthrough.mp4)

The silent film combines captured stages of real demo interaction with concise Arabic on-screen captions. [English captions](docs/media/en.vtt) and [Arabic captions](docs/media/ar.vtt) are included for WebVTT-supported players. Download the MP4 or open the [local video page](docs/walkthrough.html).

| Time | Chapter |
| --- | --- |
| 00:00 | Introduction and home |
| 00:08 | Order workflow |
| 00:13 | Deposit |
| 00:19 | Supplier and inventory allocation |
| 00:26 | Delivery and collection |
| 00:37 | Archive |
| 00:42 | Returns and inventory |
| 00:53 | Product Studio and export |
| 01:14 | Sticker Maker |
| 01:20 | Wallets and finance |
| 01:28 | Withdrawal and fees |
| 01:38 | Round close and allocation |
| 01:44 | Reports and roles |

## Credits and public data

Design and product direction: **Fares Karam — Gowaak**.

All orders, customers, amounts and opening balances in this repository are demonstration fixtures. The presentation uses reconstructed wireframes, captured demo screens, rendered product assets and an illustrative cover mockup. Production customer records, original account data, hosting identity and integration credentials are excluded. Gowaak brand artwork and the sample mockup are supplied for this case study. No open-source license is asserted for brand artwork. Third-party fonts and libraries retain their respective licenses.

