import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// https://vitejs.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@supabase/supabase-js')) return 'supabase'
          if (id.includes('react-router-dom') || id.includes('react-dom')) return 'react-vendor'
        },
      },
    },
  },
  server: {
    host: true,
    port: Number.parseInt(process.env.PORT || '5173', 10),
  },
  preview: {
    host: true,
    port: Number.parseInt(process.env.PORT || '4173', 10),
  },
})
