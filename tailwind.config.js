/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
      fontFamily: {
        // 環境ごとに、その OS の日本語フォントを使う
        sans: ['system-ui', '-apple-system', '"Hiragino Sans"', '"Yu Gothic UI"', 'Meiryo', '"Noto Sans JP"', 'sans-serif'],
      },
    },
  },
  content: [
    './index.html',
    './*.{ts,tsx}',
    './{components,hooks,utils}/**/*.{ts,tsx}',
  ],
};
