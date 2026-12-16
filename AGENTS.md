# Repository Guidelines

## Project Structure & Module Organization
- `src/`: Application source (React + TypeScript). Key areas:
  - `src/pages/`: screen-level components (`HomeScreen`, `EditorScreen`).
  - `src/components/`: reusable UI components (canvas, panels, nodes).
  - `src/db/`: IndexedDB access via Dexie (`treeService`, `database`).
  - `src/utils/`: layout, import/export utilities (`treeLayout`, GEDCOM, exporters).
  - `src/types/`: shared TypeScript types.
- `public/`: static assets.
- `dist/`: build output (generated).
- No tests currently present.

## Build, Test, and Development Commands
- `npm run dev`: start dev server at `http://localhost:5173`.
- `npm run build`: type-check (`tsc -b`) and build for production (Vite).
- `npm run lint`: run ESLint.
- `npm run preview`: serve the production build locally.

## Coding Style & Naming Conventions
- TypeScript + React. Prefer functional components and hooks.
- Indentation: 2 spaces (match existing files).
- Naming: `PascalCase` for components/types, `camelCase` for functions/vars.
- Linting: ESLint via `npm run lint`. Keep code warning-free.
- Layout code lives in `src/utils/treeLayout.ts`; treat it as the source of truth for graph positioning.

## Testing Guidelines
- No automated tests are configured. If adding tests, document the framework and add a `npm run test` script.

## Commit & Pull Request Guidelines
- No explicit commit message convention found in this repository. Use clear, imperative messages (e.g., `Fix spouse layout crash`).
- PRs should include a short summary, steps to test, and screenshots for UI changes.

## Architecture Notes
- Frontend-only SPA. Data is stored in IndexedDB via Dexie.
- `treeService` is the only module that should touch IndexedDB directly.
- GEDCOM import is handled in `src/utils/gedcomImporter.ts`.
- Export features live in `src/utils/exporters.ts`.
