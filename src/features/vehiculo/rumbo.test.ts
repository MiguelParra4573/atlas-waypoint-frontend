import { expect, it } from 'vitest'
import { rumboCardinal } from './rumbo'

it('convierte grados en punto cardinal', () => {
  expect(rumboCardinal(0)).toBe('N')
  expect(rumboCardinal(90)).toBe('E')
  expect(rumboCardinal(200)).toBe('S')
  expect(rumboCardinal(280)).toBe('O')
  expect(rumboCardinal(359)).toBe('N')
  expect(rumboCardinal(-90)).toBe('O')
  expect(rumboCardinal(null)).toBe('—')
})
