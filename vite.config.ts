import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  appType: 'spa',
  test: {
    environment: 'jsdom',
    restoreMocks: true,
    clearMocks: true,
  },
});
