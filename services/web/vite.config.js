import { defineConfig } from 'vite';

// The page always calls /api/... on its own origin. While developing, Vite forwards those calls to
// API_URL. In production the proxy does the same job (proxy/nginx.conf) and this file is not used.
const apiUrl = process.env.API_URL || 'http://localhost:3000';

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: apiUrl,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
