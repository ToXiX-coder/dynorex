<div align="center">

<a href="https://claude.ai/artifact/XEaQP5Fak4maYKxjtimZnr"><img src="docs/readme/hero.svg" width="100%" alt="Dynorex. Prove your build. Find your road." /></a>

<a href="https://claude.ai/artifact/XEaQP5Fak4maYKxjtimZnr"><img src="docs/readme/btn-demo.svg" height="52" alt="Open the live demo" /></a>

<a href="#tour"><img src="docs/readme/btn-tour.svg" height="40" alt="Take the tour" /></a>
<a href="#read"><img src="docs/readme/btn-read.svg" height="40" alt="Read a record" /></a>
<a href="#run"><img src="docs/readme/btn-run.svg" height="40" alt="Run it yourself" /></a>
<a href="#docs"><img src="docs/readme/btn-docs.svg" height="40" alt="Open the docs" /></a>

[![CI](https://github.com/ToXiX-coder/dynorex/actions/workflows/ci.yml/badge.svg)](https://github.com/ToXiX-coder/dynorex/actions/workflows/ci.yml)

</div>

**Dynorex keeps the build record for modified cars, motorcycles and e-motos.** Log each mod with its receipt, let the
shop confirm the work, and hand the whole record to the buyer when you sell.

The demo runs in your browser with sample data. No account, nothing to install.

<a id="tour"></a>

<img src="docs/readme/h-tour.svg" width="100%" alt="The tour" />

Tap a screen to open the demo.

|                                                         Garage                                                         |                                                       Build                                                        |                                                    Record                                                     |                                                 Paddock                                                 |
| :--------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------: |
| [![Garage with an e-moto and a car](docs/readme/screen-garage.jpg)](https://claude.ai/artifact/XEaQP5Fak4maYKxjtimZnr) | [![A build with estimated power](docs/readme/screen-build.jpg)](https://claude.ai/artifact/XEaQP5Fak4maYKxjtimZnr) | [![A Build Record summary](docs/readme/screen-record.jpg)](https://claude.ai/artifact/XEaQP5Fak4maYKxjtimZnr) | [![Upcoming events](docs/readme/screen-paddock.jpg)](https://claude.ai/artifact/XEaQP5Fak4maYKxjtimZnr) |

<details>
<summary><b>🏁 Selling your ride?</b></summary>
<br />

1. Log your mods and service, with receipts and dyno sheets.
2. Ask the shop that did the work to confirm it.
3. Send buyers one link to the record with your listing.
4. When it sells, transfer the record. The new owner needs your code and the VIN.

</details>

<details>
<summary><b>🔎 Buying a modified one?</b></summary>
<br />

Open the seller's link and check what backs up each entry. You can see what was edited or removed later, and what an
earlier owner logged.

</details>

<details>
<summary><b>🔧 Run a shop?</b></summary>
<br />

Customers send you the jobs you did. You confirm them or say they're wrong, and your answer shows on the record with your
shop's name.

</details>

<a id="read"></a>

<img src="docs/readme/h-read.svg" width="100%" alt="Read a record" />

Three entries from the sample WRX in the demo. What would you ask the seller? Decide first, then tap.

<details>
<summary><b>Cat-back exhaust</b> · fitted by Garage 42 Tuning · CARB EO number on file</summary>
<br />

🟩🟩🟩🟩 **Shop-confirmed.** The shop named on the entry confirmed the job two days later. Check that the EO number covers
this car.

</details>

<details>
<summary><b>Lightweight wheels</b> · no receipt · edited once</summary>
<br />

⬜⬛⬛⬛ **Owner-entered.** You have the owner's word and nothing else yet. Ask for the receipt, and ask what changed in the
edit.

</details>

<details>
<summary><b>Wheel alignment</b> · 47,500 miles · removed by the owner</summary>
<br />

🚩 **Ask about this one.** The owner took it off the record seven weeks after the date on it. Removed entries stay visible
so you can ask why.

</details>

<img src="docs/readme/h-levels.svg" width="100%" alt="Four levels of backup" />

<img src="docs/readme/ladder.svg" width="100%" alt="The four levels: owner-entered, the owner logged it. Paperwork on file, a receipt or dyno sheet was uploaded with it. Part identified, a part number or CARB EO number is recorded. Shop-confirmed, the shop named confirmed the work." />

> [!NOTE]
> "Prove" means keeping an organised record. Dynorex does not verify vehicles, parts, work or specs. Any spec numbers are
> estimates from user-reported data.

<img src="docs/readme/h-hood.svg" width="100%" alt="Under the hood" />

```mermaid
flowchart LR
  O([Owner logs the work]) --> R[(Build Record)]
  S([Shop confirms it]) --> R
  R --> L([Buyer opens the link])
  L --> T([Record moves to the new owner])
  classDef lime fill:#AAFF00,stroke:#111315,color:#111315
  classDef dark fill:#1A1D1F,stroke:#AAFF00,color:#F2EFE8
  class R lime
  class O,S,L,T dark
```

Expo, React Native and TypeScript on the phone. Supabase runs sign-in, Postgres, storage and Edge Functions.

<details>
<summary><b>🚦 Where the project stands</b></summary>
<br />

**Not released yet.** Phase 6 of 7 (hardening) is done as far as it can be without accounts and devices. Release waits on
[the go/no-go list](docs/release/go-no-go.md). Phase 7 has started: Line (drives) and Paddock (events) stay switched off in
real builds.

Reports: [Phase 1](docs/phase-1-report.md) · [2](docs/phase-2-report.md) · [3](docs/phase-3-report.md) ·
[4](docs/phase-4-report.md) · [5](docs/phase-5-report.md) · [6](docs/phase-6-report.md) · [7](docs/phase-7-report.md)

</details>

<a id="run"></a>

<img src="docs/readme/h-run.svg" width="100%" alt="Start it up" />

```bash
npm install
npm run pitch:web   # the demo with sample data, no backend needed
```

<details>
<summary><b>🛠️ More commands</b></summary>
<br />

| Command                | What it does                                           |
| ---------------------- | ------------------------------------------------------ |
| `npm run web`          | App shell in the browser                               |
| `npm run pitch`        | The sample-data demo on a phone                        |
| `npm test`             | Unit, screen and database access tests, without Docker |
| `npm run lint`         | Lint                                                   |
| `npm run typecheck`    | TypeScript check                                       |
| `npm run format:check` | Formatting check                                       |

</details>

<a id="docs"></a>

<img src="docs/readme/h-docs.svg" width="100%" alt="The glovebox" />

| 🧰 Build it                          | 🔒 Trust it                            | 🎨 Style it                            |
| ------------------------------------ | -------------------------------------- | -------------------------------------- |
| [Setup](docs/setup.md)               | [Security](docs/security.md)           | [Brand](docs/brand.md)                 |
| [Architecture](docs/architecture.md) | [Threat model](docs/threat-model.md)   | [Design tokens](docs/design-tokens.md) |
| [Pitch mode](docs/pitch-mode.md)     | [Accessibility](docs/accessibility.md) | [Decisions](docs/decisions.md)         |
| [Release](docs/release.md)           | [Performance](docs/performance.md)     | [Torq chat](docs/torq-chat.md)         |

`web-pilot/` holds the earlier web version for reference. The app doesn't use it.

<div align="center">

<img src="assets/brand/png/torq-excited@2x.png" width="150" alt="Torq, the Dynorex mascot" />

**Prove Your Build. Find Your Road.**

</div>
