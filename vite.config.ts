import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 15373: bloque del proyecto y origen que el CORS del backend permite.
  server: { port: 15373, strictPort: true },
  preview: { port: 15373, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    // Las hojas con iconos se leen de verdad (una prueba comprueba que cada uno tenga su dibujo), y
    // todas como texto, para vigilar las duraciones. Importadas en pantalla, las demás van vacías.
    css: { include: [/\/(atlas|iconos\w*)\.css/, /\.css\?raw/] },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // El scaffold de Vite y el arranque no son codigo a cubrir: main.tsx
      // solo monta el arbol, y App.tsx se borra con la primera pantalla real.
      exclude: [
        'src/main.tsx',
        'src/setupTests.ts',
        'src/**/testing.ts',
        'src/**/testingMovimiento.ts',
        'src/**/*.d.ts',
      ],
      // Sin thresholds todavia: hoy src/ es scaffold y un umbral aca pinearia
      // un numero que mide codigo condenado. Entra con la primera pantalla.
    },
  },
})
