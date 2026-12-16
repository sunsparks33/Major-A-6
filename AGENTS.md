# Repository Guidelines

## Project Structure & Module Organization

This repository is a Next.js App Router project written in TypeScript, styled with Tailwind CSS, and designed mobile-first. Application routes and global styles belong in `src/app/`. Reusable interface pieces belong in `src/components/`; shared TypeScript interfaces belong in `src/types/`; initial mock content belongs in `src/data/`. Put static assets in `public/`. Keep route-specific UI close to its route and extract components when they are reused or have a clear independent role. No test directory or test framework is configured yet.

## Build, Test, and Development Commands

Use npm scripts defined in `package.json`:

- `npm install` installs project dependencies.
- `npm run dev` starts the local development server.
- `npm run build` creates a production build.
- `npm run start` serves the production build locally.
- `npm run lint` runs the configured linter, when available.

Run development commands from the repository root. Do not add a test command until a test framework is configured.

## Coding Style & Naming Conventions

Use TypeScript for application code, two spaces for indentation, and explicit, descriptive types for shared data. Name React components and their files in PascalCase (for example, `RunCard.tsx`); use lowercase kebab-case for route segments and utilities. Prefer small functional components, semantic HTML, accessible labels, and Tailwind utilities consistent with the existing design. Keep mock data separate from presentation. Use Lucide React icons already specified by the project rather than adding icon dependencies.

## Testing Guidelines

There is currently no testing framework or coverage requirement. Before submitting changes, run the available lint and production build commands. If tests are added, use the project's chosen framework and colocate focused tests with the feature or in a clearly named `src/__tests__/` directory.

## Commit & Pull Request Guidelines

No Git history is available to establish existing commit conventions. Write short, imperative commit subjects (for example, `Add weekly run RSVP flow`). Pull requests should explain the user-facing change, mention relevant issues, and include screenshots for visual changes at mobile and desktop widths. Note validation commands and any follow-up work.

## Product & Configuration Notes

Keep the app runnable with local mock data; do not require an external database for the core experience. Keep secrets out of source control and place any future environment-variable requirements in `.env.example` with placeholder values only.
