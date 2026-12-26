import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The admin panel runs beside the student app (5173) on its own port, which the API allows as ADMIN_ORIGIN.
export default defineConfig({
  plugins: [react()],
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
})
