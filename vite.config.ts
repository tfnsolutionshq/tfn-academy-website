import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { seoPages } from './build/seoPages.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  const apiBaseUrl = env.VITE_API_BASE_URL || 'https://api.academy.tfnsolutions.us/api/v1'

  return {
    plugins: [react(), seoPages(apiBaseUrl)],
    build: {
      cssMinify: false,
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})
