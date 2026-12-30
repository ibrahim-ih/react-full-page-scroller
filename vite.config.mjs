import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'baseline-widely-available',
    lib: {
      entry: { index: 'src/index.tsx', controls: 'src/controls.tsx' },
      formats: ['es', 'cjs'],
      fileName: (format, name) =>
        format === 'es' ? name + '.modern.mjs' : name + '.js'
    },
    rollupOptions: {
      external: (id) => /^(react|react-dom)(\/|$)/.test(id),
      output: {
        exports: 'named',
        // Compact ESM whitespace while keeping Vite's library annotations.
        minify: true
      }
    }
  }
})
