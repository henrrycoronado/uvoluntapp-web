import { lazy, Suspense } from 'react'
import styles from './LocationPicker.module.css'
import { googleMapsUrl } from './mapsUrl'

const LocationPicker = lazy(() => import('./LocationPicker').then((m) => ({ default: m.LocationPicker })))

/** Mapa de consulta con el punto del evento y el enlace "Abrir en Google Maps" (Figma · VOLUNTARIO 05A). */
export function LocationPreview({ latitude, longitude, radiusM }: { latitude: number; longitude: number; radiusM?: number | null }) {
  return (
    <div className={styles.preview}>
      <Suspense fallback={<p className={styles.dialogText}>Cargando mapa…</p>}>
        <LocationPicker latitude={latitude} longitude={longitude} radiusM={radiusM} height={9} />
      </Suspense>
      <a className={styles.mapsLink} href={googleMapsUrl(latitude, longitude)} target="_blank" rel="noopener noreferrer">
        Abrir en Google Maps →
      </a>
    </div>
  )
}
