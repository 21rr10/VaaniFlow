import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  define: {
    // Allow empty string for Docker build (Nginx handles API proxy)
    'import.meta.env.VITE_API_URL': JSON.stringify(process.env.VITE_API_URL || ''),
    'import.meta.env.VITE_WISPR_FLOW_API_KEY': JSON.stringify(process.env.VITE_WISPR_FLOW_API_KEY || ''),
  },
})
