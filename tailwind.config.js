/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './*.{ts,tsx}',
    './{components,hooks,utils}/**/*.{ts,tsx}',
  ],
};
