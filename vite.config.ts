import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativa: o mesmo build funciona no GitHub Pages (subcaminho /repo/) e localmente.
export default defineConfig({
  base: './',
  plugins: [react()],
})
