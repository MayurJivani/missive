import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/socket.io': { target: 'http://localhost:4451', ws: true },
      '/api': { target: 'http://localhost:4451' },
      '/auth/club': { target: 'http://localhost:4451' },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
} as any);
