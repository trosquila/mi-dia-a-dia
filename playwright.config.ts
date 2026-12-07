import { defineConfig, devices } from '@playwright/test'

// E2E de humo del flujo que costó horas depurar: guardar una posición y pedir el histórico.
// El servidor se levanta desde el build de producción para no medir la lentitud del dev.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3960',
    // perfil nuevo por ejecución: sin esto, el estado de IndexedDB de pruebas enmascara bugs
    storageState: undefined,
    ...devices['Desktop Chrome'],
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npx next start -p 3960',
        url: 'http://127.0.0.1:3960/finance',
        reuseExistingServer: false,
        timeout: 120_000,
      },
})
