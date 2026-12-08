# Testing

1. **Product:** `lib` — shared library for fleet projects. Modules: `lib/log`, `lib/panel`.
2. **Tier 1 (smoke):** `scripts/smoke.mjs` runs `node --test "test/**/*.test.js"`. It runs on every `npm run build`.
3. **Tier 2 (unit):** `scripts/unit-check.mjs` runs smoke. It is a stub until unit cases grow beyond smoke.
4. **Tier 3 (promote):** `scripts/promote-check.mjs` runs smoke. It is a stub until a release needs promote steps.
5. **Lessons:** a repeated defect adds a test in the smallest tier that would have caught it.

Run with `npm run smoke`, `npm run unit`, or `npm run promote-check`.
