# NeyNegar backend

- Read REFACTOR.md before each stage. Record decisions, changed behavior, verification and outstanding work in the same commit as the change.
- Preserve courses, sessions, enrollment and other educational features. Keep the application single-site and do not reintroduce tenant parameters. Review data ownership, keys and migration rollback before changing existing data.
- Use NodeNext ESM. Relative imports in TypeScript point to emitted .js files, including explicit /index.js for directories.
- Keep HTTP validation in route schemas and domain rules in shared typed functions or services. Avoid new any casts. Batch related queries and test pricing, stock and payment changes with concurrent and repeated requests.
- Run npm run typecheck and npm run build. Smoke-test npm start against /api/health with isolated settings. Test affected routes separately. Never use live credentials in tests or commit secrets, uploads or build outputs.

- Follow DATABASE.md for schema changes. Reuse src/db/shared builders, validate monetary ranges and use Tehran business dates. Keep migration history until stage 5.9.
- Prioritize performance and simplicity. Explain material alternatives and tradeoffs, recommend the smallest solution for current needs, and benchmark before adding infrastructure. Defer speculative features.
