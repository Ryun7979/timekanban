/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';

// https://vitejs.dev/config/
export default defineConfig(() => {


  return {
    plugins: [react()],
    css: {
      postcss: {
        plugins: [tailwindcss()],
      },
    },
    test: {
      include: ['**/*.test.ts'],
      exclude: ['node_modules/**', 'dist/**'],
      environment: 'node',
    },
  };
});
