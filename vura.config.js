import { defineConfig } from '@celsian/vura-core';

// Ember runs on the platform's default multi-target build (static + serverless
// + hot). No adapter is wired locally — the Vura Platform reads dist/manifest.json
// and places each route by its `kind`.
export default defineConfig({});
