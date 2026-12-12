import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, lazyPlugins } from 'vite-plus';

export default defineConfig({
    lint: {
        ignorePatterns: ['dist/**', 'public/**', 'backend/**', 'forge/**', 'docs/design/**'],
        options: { denyWarnings: true, typeAware: true, typeCheck: true },
    },
    fmt: {
        printWidth: 120,
        tabWidth: 4,
        singleQuote: true,
        ignorePatterns: ['**/*.md', 'dist/**', 'backend/**', 'docs/design/**', '.claude/**'],
    },
    plugins: lazyPlugins(() => [react(), tailwindcss()]),
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
            output: {
                // Keep the framework and the 3D engine in their own chunks, shared by every page.
                manualChunks(id: string) {
                    if (/[\\/]node_modules[\\/](three)[\\/]/.test(id)) return 'three';
                    if (/[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/.test(id)) return 'react';
                },
            },
        },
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
