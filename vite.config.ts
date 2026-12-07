import tailwindcss from '@tailwindcss/vite';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';
import react from '@vitejs/plugin-react';
import { defineConfig, lazyPlugins } from 'vite-plus';

export default defineConfig({
    lint: {
        ignorePatterns: ['dist/**', 'public/**', 'backend/**', 'forge/**'],
        options: { denyWarnings: true, typeAware: true, typeCheck: true },
    },
    fmt: {
        printWidth: 120,
        tabWidth: 4,
        singleQuote: true,
        ignorePatterns: ['**/*.md', 'dist/**'],
    },
    plugins: lazyPlugins(() => [react(), tailwindcss(), wgslVitePlugin()]),
    build: {
        outDir: 'dist',
        emptyOutDir: true,
    },
    server: {
        host: 'localhost',
        port: 5173,
        strictPort: true,
        // The Spring Boot backend serves /api in local development.
        proxy: {
            '/api': 'http://localhost:8080',
            '/oauth2': 'http://localhost:8080',
            '/login/oauth2': 'http://localhost:8080',
        },
        // The backend and Forge are not frontend sources; their builds would only trigger reloads.
        watch: { ignored: ['**/.claude/**', '**/backend/**', '**/forge/**', '**/dist/**', '**/target/**'] },
    },
});
