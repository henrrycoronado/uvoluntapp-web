import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useTheme } from './theme'

describe('tema de la interfaz', () => {
  afterEach(() => localStorage.clear())

  it('empieza en claro, como el Figma', () => {
    const { result } = renderHook(() => useTheme())
    expect(result.current[0]).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('respeta el oscuro si la persona lo eligió', () => {
    localStorage.setItem('uvoluntapp.theme', 'dark')
    const { result } = renderHook(() => useTheme())
    expect(result.current[0]).toBe('dark')
  })
})
