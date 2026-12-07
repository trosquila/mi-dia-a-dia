import { expect, test } from '@playwright/test'

// El flujo que se rompió de verdad: guardar una posición y abrir el histórico.
// Si esto pasa, el guardado no se queda colgado y el gráfico termina de cargar.

test('guardar una posición crea la cartera, la simulación y cierra el modal', async ({ page }) => {
  await page.goto('/finance')
  await page.getByRole('button', { name: 'Cartera' }).click()
  await expect(page.getByText('Sin posiciones')).toBeVisible()

  await page.getByRole('button', { name: '+ Posición' }).click()
  await page.getByPlaceholder('AAPL o BTC').fill('BTC')
  await page.locator('select').first().selectOption('crypto')
  await page.locator('input[type=number]').first().fill('0.01')
  await page.locator('input[type=number]').nth(1).fill('40000')
  await page.getByRole('button', { name: 'Guardar' }).click()

  // el modal se cierra: si no, el guardado se quedó esperando (el bug de esta sesión)
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 })
  // la fila está y la simulación se creó sola
  await expect(page.getByRole('cell', { name: 'BTC' }).first()).toBeVisible()
  await expect(page.getByText(/simulación · [1-9]/i)).toBeVisible()
})

test('el histórico termina de cargar y no deja el botón en «Cargando…»', async ({ page }) => {
  await page.goto('/finance')
  await page.getByRole('button', { name: 'Cartera' }).click()

  const agregar = page.getByRole('button', { name: '+ Posición' })
  if (await agregar.isVisible()) {
    await agregar.click()
    await page.getByPlaceholder('AAPL o BTC').fill('BTC')
    await page.locator('select').first().selectOption('crypto')
    await page.locator('input[type=number]').first().fill('0.01')
    await page.locator('input[type=number]').nth(1).fill('40000')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 })
  }

  await page.getByRole('button', { name: 'Ver histórico' }).click()

  // con red: dos series dibujadas. sin red: estado vacío explícito.
  // No se usa toBeVisible: el SVG puede medir 0×0 en headless aunque tenga los datos.
  await expect
    .poll(
      async () => {
        const series = await page.locator('.recharts-line-curve').count()
        const vacio = await page.getByText('Sin histórico todavía').count()
        return series > 0 || vacio > 0
      },
      { timeout: 30_000, message: 'ni gráfico ni estado vacío: el histórico no terminó' },
    )
    .toBe(true)

  if ((await page.locator('.recharts-line-curve').count()) > 0) {
    const d = await page.locator('.recharts-line-curve').first().getAttribute('d')
    expect(d?.length ?? 0).toBeGreaterThan(20) // una serie con datos tiene path
  }
})
