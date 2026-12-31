import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative paths let the built site work at /Perennial/ on GitHub Pages.
export default defineConfig({ base: './', plugins: [react()] })
