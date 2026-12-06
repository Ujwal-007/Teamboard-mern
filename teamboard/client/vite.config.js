import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, proxy API + websocket calls so the browser sees one origin
// (this keeps the httpOnly refresh cookie simple).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:5000',
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
});
