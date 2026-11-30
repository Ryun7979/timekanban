/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(() => {


  return {
    plugins: [react()],
    test: {
      include: ['**/*.test.ts'],
      exclude: ['node_modules/**', 'dist/**'],
      environment: 'node',
    },
  };
});
