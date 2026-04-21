/**
 * sockjs-client expects Node's `global`. Vite pre-bundling during `ng serve` may not apply
 * build `define`; setting `window.global` fixes runtime resolution in the browser.
 */
(window as unknown as { global?: typeof globalThis }).global ??= globalThis;
