import { defineConfig } from 'vite'

export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? '/TEKU-CAR-GAME/' : '/',
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
      },
      '/socket.io': {
        target: 'http://127.0.0.1:3001',
        ws: true,
      },
    },
  },
})
