# Krikbuzz Live interface

A fan should be able to read the match situation, make a pick and get back to the ball they missed without leaving the match. Keep the live data, its connection state and the fan's actions in that order. The header separates wicket Alerts, the Offline Scoreboard and account access. The compact version uses labelled icon buttons. On a phone the next pick follows the score. On a wide display it sits alongside the score.

## Design decisions

- Use DM Sans for controls, tables and body text, with tabular figures. Use bold tabular DM Sans for the live total and Barlow Condensed Bold for over totals and explorer results. The Latin subsets are bundled through Fontsource. The original license texts ship under public/. Use system fonts for unsupported glyphs.
- Ink #132e29 and green #0b3029 sit on ivory #f4f5ef. Lime #eaff82 marks wickets in the total and selected highlights. Events use both labels and color.
- src/client/Leather.tsx renders a lit, stitched sphere with a deterministic surface. Pointer movement turns its seam. The ball is decorative, so the team names and match situation remain accessible without canvas. Motion respects reduced motion and stops offscreen.
- The explorer opens a snapshot while the live feed continues. Its match number and overs describe that snapshot. Closing and reopening selects the latest match. Wides and no-balls stay in the next legal slot. An innings can end on an extra. The three stumps select recent dismissals. All dismissals have numbered buttons. The ten score sheets show totals and deliveries, with future overs explicitly marked.
- Base panels use 18 px corners on desktop, 14 px on small phones, with consistent dividers and at least 44 px targets on major controls. Avoid introducing cards within cards. Keep tables aligned and use sparse decoration in high-frequency updates.
- On the scorecard use a ten-slot over chart. Numbers are runs, red markers count wickets and blank slots are unplayed. The text alternative includes legal balls. Compare heights within one innings only. The chart is not a projection.
- On predictions distinguish draft selection, explicit lock, server acceptance and settlement. The draft is scoped to the match cycle, innings and over. Never submit automatically after login. A new over invalidates an old draft.
- Show 18 recent deliveries initially. Opening older deliveries freezes the displayed feed. The live score continues. Resume returns to the newest 18. Catch-up stays chronological and uses its own sequence cursor.
- Keep the default experience still. Under no motion preference use short feedback for actions, newly filled balls and opening panels. Avoid animating scores through false values. Honor reduced motion. Keyboard focus should stay visible and each device panel should be reachable without crossing the commentary list.

## Review of the eleven supplied links

These are documentation references and design decisions. The original review was revisited for Phase 16. The approved design incorporates Hairline and uses design review guidance from Unslop, Taste and Web Design Guidelines. No product source, credentials or fan records were sent to design services.

| Resource | Capability and project fit | Decision |
|---|---|---|
| [Astryx](https://github.com/meta/astryx) | React 19 component system, theme properties and StyleX. The app already uses React 19 and CSS variables. | Use the theme separation principle. A beta component migration adds tooling and regression work to a working PWA. |
| [Hallmark](https://github.com/Nutlope/hallmark/tree/main/skills/hallmark) | Redesign and audit workflows, theme exploration and browser linting. | Apply its custom-direction and multi-width review ideas. Keep match data and existing controls. No Hallmark lint run is claimed. |
| [21st Dev MCP](https://github.com/21st-dev/magic-mcp) | The Magic repository describes its replacement by the unified 21st server. It can retrieve real UI examples and code. | Skip remote generation. External authentication and component provenance would complicate an original solo entry. |
| [Hairline](https://github.com/lucasmarkes/hairline) | Lightweight pointer-reactive isometric figures for React or the DOM. | Use purpose-built over, wicket and scorebook figures with numbered alternatives for touch and keyboard. |
| [Unslop](https://github.com/heydamir/unslop/tree/main/skills/unslop) | Reviews existing screens by spacing, typography, copy, controls, detail and motion. | Use successive passes across views. Replace repetitive labels, distant actions and undifferentiated ranks with contextual controls. |
| [Taste Skill](https://www.tasteskill.dev/) | Task-led dashboard composition, phone reading order and visual checks. | Primary layout method. Put the score and prediction together, expose chase math and keep the evidence in the scorecard. |
| [21st MCP](https://github.com/21st-dev/magic-mcp) | The second URL resolves to the same repository. Its current service requires OAuth or a key. | Count once. No duplicate installation or assumption about remote quotas. |
| [Web Design Guidelines](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/references/command.md) | Focus, semantic controls, live feedback, numeric typography, touch and motion guidance. | Apply to the actual React controls, check zoom-sensitive layouts and preserve labels and real form behavior. |
| [Image to Code](https://github.com/Leonxlnx/imagegen-skills/blob/main/skills/image-to-code/SKILL.md) | The supplied path returned 404. The [maintainer's moved-skills list](https://github.com/Leonxlnx/taste-skill#moved-skills) links to the new image-first workflow. | Inspect real browser renders for spacing and visual hierarchy. Skip mockup generation because the moving data and existing states need direct testing. |
| [Awesome docs/DESIGN.md](https://github.com/VoltAgent/awesome-design-md) | Catalog of design systems expressed in Markdown. | Use this file to record our own system and constraints. No other product's design file was imported. |
| [Playwright CLI](https://github.com/microsoft/playwright-cli) | Browser sessions, snapshots, screenshots, resizing and interaction checks. | Use the project's existing Playwright Core and Chromium image for repeatable steps and assertions. No additional CLI required. |

## Figure implementation

The MIT-licensed [Hairline kernel](https://github.com/lucasmarkes/hairline/tree/034f4bf9902c6adcf3cf39d82f85e6010cb4e094/skills/hairline-create) is vendored unmodified as public/hairline-034f4bf.js. See public/hairline-license.txt. Our src/client/figures.js shares a camera, motion scheduler and stable hit regions between the three illustrations. Numbered controls expose the data even without drawing support. src/client/studio.css contains the stroke rules so the site can keep its same-origin content security policy. When upgrading the kernel, update its versioned filename in both index.html and build-worker.mjs.

## Verification

Run pnpm test and pnpm build. With the browser image described in README, run the following in PowerShell against a deployment you control. The design test creates a synthetic account and locks a real demo pick. The offline test simulates speech and push events.

    $site = 'https://krikbuzz-13-205-161-132.sslip.io'
    Get-Content tests/browser/explorer.browser.mjs -Raw -Encoding utf8 | docker run --rm -i -e TEST_ORIGIN=$site krikbuzz-browser-test node --input-type=module
    Get-Content tests/browser/design.browser.mjs -Raw -Encoding utf8 | docker run --rm -i -e TEST_ORIGIN=$site krikbuzz-browser-test node --input-type=module
    Get-Content tests/browser/offline.browser.mjs -Raw -Encoding utf8 | docker run --rm -i -e TEST_ORIGIN=$site krikbuzz-browser-test node --input-type=module

Inspect both innings, guest and signed-in states, a fresh match with an empty leaderboard, a completed pick and a long team total. Review the device test procedure in the [verification guide](verification.md#physical-device-checks). Browser emulation cannot establish native push delivery or real speech recognition.
