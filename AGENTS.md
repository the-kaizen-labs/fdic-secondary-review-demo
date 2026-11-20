# Prototype

A throwaway BD demo prototype made with the build-prototype skill. Next.js 16 (App Router), React 19, Tailwind 4 and
Taproot UDS. There is no backend, database or auth: all data is synthetic and lives in the browser.

## Commands

- `pnpm dev`: run at http://localhost:3000 (`pnpm dev -p <port>` when 3000 is taken; use that URL everywhere)
- `pnpm build`, `pnpm typecheck`, `pnpm lint`: all three must pass before recording

## Where things go

- `src/demo/config.ts`: app name, customer, `seedVersion` (bump it whenever fixtures change)
- `src/demo/types.ts`: entity types. Replace `SampleRecord` with the domain's entities; keep `Persona`, `Integration`
  and `AuditEvent`.
- `src/demo/fixtures/`: seeded personas, integrations and domain data, written from `prototype/BRIEF.md`
- `src/demo/fixtures/scenes.ts`: named mid-story starting points, opened with `?reset=1&scene=<name>`
- `src/demo/search.ts`: what the ⌘K palette searches, one group per entity
- `src/demo/store.ts`: the one store (zustand, persisted to localStorage). `update()` changes data, `log()` appends an
  audit event as the current persona.
- `src/app/(app)/`: every screen. Add each page to `src/lib/navigation.ts` (with `personas` to limit who sees it).
- `src/components/shell/`, `list/`, `detail/`, `record-dialog/`, `status/`: the Kaizen admin shell and page patterns,
  including `TabbedPage` for pages with tabs.
  `records/` is the reference list, detail and create-dialog trio. Add an entity with the build-prototype plugin's
  `scripts/add-entity.mjs` rather than copying it by hand.
- Removing the sample: delete `src/app/(app)/records/`, `src/demo/fixtures/records.ts`, `SampleRecord` and `records`
  in `src/demo/types.ts` and `fixtures/index.ts`, the Records item in `src/lib/navigation.ts`, and the Records group
  in `src/demo/search.ts`. `pnpm typecheck` and `pnpm lint` flag anything that still points at it, including now-unused icon imports.
- The first persona in `fixtures/personas.ts` is who the demo opens as after a reset, and `/` goes to their home.
- `src/lib/format.ts`: money (integer cents) and date formatting
- `prototype/`: BRIEF.md, HANDOFF.md and `videos/`

## Rules

- Use Taproot UDS (`@the-kaizen-labs/taproot/uds`, `@the-kaizen-labs/taproot/datatable`) for every UI element it
  exports. Its catalog is `node_modules/@the-kaizen-labs/taproot/dist/client/uds/component-catalog.yaml`.
- Store selectors return what is already in the store (`state.data.cases`), never a new array or object
  (`state.data.cases.filter(...)`). A fresh value on every read loops React forever. Select, then derive with
  `useMemo`.
- Every action that changes data in a scenario (approve, publish, roll back, send) calls `log()`, so Activity and
  record history show it.
- Keep the demo chrome: the persona menu with Reset demo data, and the Integrations page.
  List every outside system in `fixtures/integrations.ts` as `mocked` unless it is really called.
- `?reset=1` restores the seed, `?scene=<name>` applies a scene, and `?as=<persona id>` switches persona. Recording
  scripts use them so every take starts in the same state.
- Label content that is not from the customer's material as illustrative.
- Taproot's Tailwind theme replaces Tailwind's defaults: there is no default palette (`bg-red-100`) and no `max-w-3xl`
  scale, and both silently render nothing. Use the UDS tokens (`bg-surface-*`, `text-on-surface-*`,
  `border-stroke-*`) and arbitrary values such as `max-w-[768px]`.
- A DataTable column's `href` must return a string for every row.
- Every table is full bleed: `DataTable layout="full-page"` in `TablePageBody` (copy `records/records-table.tsx`),
  or directly as the content of a `layout: "table"` tab in `TabbedPage`, which supplies the page content itself.
  This includes read-only, computed and report tables. Spread `FULL_PAGE_TABLE` (from `components/list/table-page.tsx`) into every
  `createDataTableConfig` call: without it the pagination footer floats under the last row. No plain `Table` inside a padded `PageBody`, and no card or border
  around a table.
- Page-level tabs sit on the header, not in the body: use `TabbedPage` (`src/components/shell/tabbed-page.tsx`), which
  puts line tabs in `PageHeader`'s `navigation` slot. A tab holding a table uses `layout: "table"` so the table sits
  flush under the tab strip. One view means no tabs.
- `AiTextBlock` footnotes are buttons that open a popover with the source, not links, and its Sources list starts
  collapsed.
- After adding or deleting routes, a running `pnpm dev` can keep serving 404s: stop it, delete `.next`, start again.
- `InlineMessage` variants are `neutral`, `positive`, `negative` and `subtle`; there is no warning variant.
- The lint config rejects setState inside an effect. To reset a dialog's form on open, render the dialog only while
  it is open, or remount it with a new `key`.
