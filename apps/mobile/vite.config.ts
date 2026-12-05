import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // En développement, l'app parle au serveur local (voir ../server).
      '/api': 'http://localhost:3001',
    },
  },
});
