export default {
  server: {
    port: 5190,
    proxy: {
      '/api': process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000',
    },
    warmup: {
      clientFiles: [
        './src/main.jsx',
        './src/Workspace.jsx',
      ],
    },
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom/client',
      'lucide-react',
      'axios',
      'marked',
      'dompurify',
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('/react/') || id.includes('/react-dom/')) return 'vendor-react';
          if (id.includes('/lucide-react/')) return 'vendor-icons';
          if (id.includes('/@univerjs/')) return 'vendor-univer';
          if (id.includes('/chart.js/') || id.includes('/react-chartjs-2/')) return 'vendor-charts';
        },
      },
    },
  },
};
