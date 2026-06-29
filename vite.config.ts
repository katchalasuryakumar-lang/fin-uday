import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.VITE_GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      allowedHosts: ['finai-n7dc.onrender.com'],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            // Separate Firebase modules into their own chunks
            'firebase-app': ['firebase/app'],
            'firebase-auth': ['firebase/auth'],
            'firebase-firestore': ['firebase/firestore'],
            // Separate Google GenAI into its own chunk
            genai: ['@google/genai'],
            // Separate charting library
            recharts: ['recharts'],
            // Separate markdown renderer
            markdown: ['react-markdown'],
            // Separate icon library
            icons: ['lucide-react'],
            // Vendor chunk for other large dependencies
            vendor: ['clsx', 'date-fns', 'tailwind-merge'],
          },
        },
      },
      chunkSizeWarningLimit: 1000, // Increase warning limit to 1000kb
    },
  };
});
