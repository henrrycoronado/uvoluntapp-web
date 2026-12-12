import styles from './LocationPicker.module.css'
import { googleMapsUrl } from './mapsUrl'

/** Coordenadas del lugar que, al tocarlas, abren Google Maps en otra pestaña. */
export function MapsLink({ latitude, longitude }: { latitude: number; longitude: number }) {
  return (
    <a
      className={styles.mapsLink}
      href={googleMapsUrl(latitude, longitude)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Abrir ${latitude}, ${longitude} en Google Maps`}
    >
      {latitude}, {longitude} · Ver en Google Maps
    </a>
  )
}
