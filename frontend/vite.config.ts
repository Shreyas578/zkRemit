import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // Exclude all Noir/bb.js packages from pre-bundling.
    // They rely on `import.meta.url` to locate WASM files relative to themselves.
    // Pre-bundling rewrites the module path and breaks WASM resolution.
    exclude: [
      '@noir-lang/backend_barretenberg',
      '@noir-lang/noir_js',
      '@noir-lang/acvm_js',
      '@noir-lang/noirc_abi',
      '@aztec/bb.js',
    ],
  },
  // Tell Vite to serve .wasm files as static assets (not transform them)
  assetsInclude: ['**/*.wasm'],
  server: {
    headers: {
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Opener-Policy": "same-origin",
    },
    fs: {
      // Allow serving files from node_modules (needed for WASM resolution)
      allow: ['..'],
    },
  },
  preview: {
    headers: {
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Opener-Policy": "same-origin",
    },
  },
})
