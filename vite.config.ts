/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { feedbackPlugin } from './dev/feedback-plugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), feedbackPlugin()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    // Load real CSS, so tests can check computed styles.
    css: true,
  },
})
