import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'tbs-logo.png', 'hero-teacher.jpg', 'ex_test.sty', 'favicon.svg'],
      manifest: {
        name: 'Cổng Giáo Dục Toán Học ĐTH — TBS v5.0',
        short_name: 'Toán Học ĐTH',
        description: 'Hệ Sinh Thái Học Tập, Khảo Thí GDPT 2018, MathForge 3D, 14 Gameshow, BankQ & LaTeX Pro — Trường Thanh Bình',
        theme_color: '#0284c7',
        background_color: '#eef7ff',
        display: 'standalone',
        lang: 'vi',
        icons: [
          {
            src: './icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: './icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff2,sty}'],
        globIgnores: ['huong-dan/**'],
        // Multi-Page App (MPA): never fallback sub-app navigations (e.g. arena.html?mode=3d, exam.html?code=..., huong-dan/*.html) to index.html
        navigateFallback: null,
        ignoreURLParametersMatching: [/.*/]
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@core': path.resolve(__dirname, './src/core'),
      '@math': path.resolve(__dirname, './src/engines/math'),
      '@data': path.resolve(__dirname, './src/data'),
      '@modules': path.resolve(__dirname, './src/modules'),
      '@stores': path.resolve(__dirname, './src/stores'),
      '@components': path.resolve(__dirname, './src/components')
    }
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        lms: path.resolve(__dirname, 'lms.html'),
        exam: path.resolve(__dirname, 'exam.html'),
        library: path.resolve(__dirname, 'library.html'),
        arena: path.resolve(__dirname, 'arena.html'),
        bankq: path.resolve(__dirname, 'bankq.html'),
        dept: path.resolve(__dirname, 'dept.html')
      },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('three') || id.includes('@react-three')) return 'vendor-three';
          if (id.includes('@codemirror') || id.includes('@lezer')) return 'vendor-editor';
          if (id.includes('firebase')) return 'vendor-firebase';
          if (id.includes('@cortex-js') || id.includes('katex') || id.includes('marked') || id.includes('dompurify')) return 'vendor-math';
          if (id.includes('xlsx') || id.includes('jszip') || id.includes('qrcode') || id.includes('dexie') || id.includes('pdfjs-dist') || id.includes('zod')) return 'vendor-tools';
          if (id.includes('react') || id.includes('zustand') || id.includes('lucide-react')) return 'vendor-react';
          return undefined;
        }
      }
    }
  },
  server: {
    port: 5173,
    open: false
  }
});
