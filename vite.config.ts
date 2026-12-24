import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // GitHub Pages project site: https://<user>.github.io/rollo/
  // Override with VITE_BASE_PATH=/ for a custom domain/root deployment.
  base: process.env.VITE_BASE_PATH ?? '/rollo/',
})