import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MapsLink } from './MapsLink'
import { googleMapsUrl } from './mapsUrl'

describe('MapsLink', () => {
  it('arma el enlace de Google Maps con las coordenadas', () => {
    expect(googleMapsUrl(-17.7833, -63.1821)).toBe('https://www.google.com/maps/search/?api=1&query=-17.7833,-63.1821')
  })

  it('abre Google Maps en otra pestaña al tocar las coordenadas', () => {
    render(<MapsLink latitude={-17.8235} longitude={-63.1305} />)
    const link = screen.getByRole('link', { name: /Google Maps/ })
    expect(link).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=-17.8235,-63.1305')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
