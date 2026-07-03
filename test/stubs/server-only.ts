// Empty stub for the `server-only` marker package. Its real export map only
// resolves under Next.js's server condition, which Vitest/jsdom can't satisfy.
// Aliased in vitest.config.ts so service-layer modules (which all `import
// 'server-only'`) can be unit-tested.
export {}
