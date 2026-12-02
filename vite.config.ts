import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 1100, // three.js chunk is lazy-loaded with the 3D scenes
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return
          if (/[\/](three|three-stdlib|@react-three|troika[^\/]*|camera-controls|maath|meshline)[\/]/.test(id)) return 'three'
          if (id.includes('gsap')) return 'gsap'
          if (/[\/](react|react-dom|scheduler)[\/]/.test(id)) return 'react'
        },
      },
    },
  },
})
