import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../app/static/dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom"],
          canvas: ["konva", "react-konva"],
          motion: ["framer-motion"],
          icons: ["lucide-react"],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/upload-template': 'http://127.0.0.1:5000',
      '/upload-excel': 'http://127.0.0.1:5000',
      '/detect-placeholders': 'http://127.0.0.1:5000',
      '/save-template': 'http://127.0.0.1:5000',
      '/saved-templates': 'http://127.0.0.1:5000',
      '/generate-certificates': 'http://127.0.0.1:5000',
      '/download-zip': 'http://127.0.0.1:5000',
      '/verify': 'http://127.0.0.1:5000'
    }
  }
})
