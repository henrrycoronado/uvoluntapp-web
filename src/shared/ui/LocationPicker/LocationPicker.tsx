import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import styles from './LocationPicker.module.css'

/** Centro por defecto: Santa Cruz de la Sierra. */
const DEFAULT_CENTER: L.LatLngTuple = [-17.7833, -63.1821]
const round = (value: number) => Math.round(value * 1e6) / 1e6

export interface LocationPickerProps {
  latitude: number | null
  longitude: number | null
  /** Radio de marcación en metros, solo para dibujarlo. */
  radiusM?: number | null
  /** Sin onChange el mapa es solo de consulta: no se puede mover el punto. */
  onChange?: (latitude: number, longitude: number) => void
  /** Alto del mapa en rem (18 por defecto). */
  height?: number
}

/** Mapa de OpenStreetMap para elegir el punto del lugar con un clic; el punto también se puede arrastrar. */
export function LocationPicker({ latitude, longitude, radiusM, onChange, height }: LocationPickerProps) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const circle = useRef<L.Circle | null>(null)
  const change = useRef(onChange)
  change.current = onChange

  useEffect(() => {
    if (!container.current) return
    const hasPoint = latitude != null && longitude != null
    const instance = L.map(container.current).setView(hasPoint ? [latitude, longitude] : DEFAULT_CENTER, hasPoint ? 16 : 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; colaboradores de OpenStreetMap',
    }).addTo(instance)
    instance.on('click', (e: L.LeafletMouseEvent) => change.current?.(round(e.latlng.lat), round(e.latlng.lng)))
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      marker.current = null
      circle.current = null
    }
    // El mapa se crea una vez; los cambios de punto se aplican en el efecto siguiente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    if (latitude == null || longitude == null || Number.isNaN(latitude) || Number.isNaN(longitude)) {
      marker.current?.remove()
      circle.current?.remove()
      marker.current = null
      circle.current = null
      return
    }
    const point: L.LatLngTuple = [latitude, longitude]
    if (!marker.current) {
      const icon = L.divIcon({
        className: styles.pin,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      })
      marker.current = L.marker(point, { icon, draggable: !!change.current, keyboard: false }).addTo(instance)
      marker.current.on('dragend', () => {
        const at = marker.current?.getLatLng()
        if (at) change.current?.(round(at.lat), round(at.lng))
      })
    } else {
      marker.current.setLatLng(point)
    }
    circle.current?.remove()
    circle.current = radiusM && radiusM > 0
      ? L.circle(point, { radius: radiusM, className: styles.radius }).addTo(instance)
      : null
    if (!instance.getBounds().contains(point)) instance.panTo(point)
  }, [latitude, longitude, radiusM])

  return (
    <div
      ref={container}
      className={styles.map}
      style={height ? { height: `${height}rem` } : undefined}
      role={onChange ? 'application' : 'img'}
      aria-label={onChange ? 'Mapa para elegir la ubicación: haz clic en el lugar del evento' : 'Mapa con la ubicación del evento'}
    />
  )
}
