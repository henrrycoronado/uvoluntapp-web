import { lazy, Suspense, useEffect, useState } from 'react'
import { Button } from '../Button'
import styles from './LocationPicker.module.css'

const LocationPicker = lazy(() => import('./LocationPicker').then((m) => ({ default: m.LocationPicker })))

export interface LocationFieldProps {
  latitude: number | null
  longitude: number | null
  radiusM?: number | null
  onChange: (latitude: number, longitude: number) => void
}

/** Botón "Cambiar ubicación seleccionada en mapa" que abre el mapa en un diálogo (prototipo de alta y edición). */
export function LocationField({ latitude, longitude, radiusM, onChange }: LocationFieldProps) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const hasPoint = latitude != null && longitude != null
  return (
    <>
      <button type="button" className={styles.pickButton} onClick={() => setOpen(true)}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
        {hasPoint ? 'Cambiar ubicación seleccionada en mapa' : 'Seleccionar ubicación en mapa'}
      </button>
      {open && (
        <div className={styles.backdrop} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="location-dialog-title">
            <h2 id="location-dialog-title" className={styles.dialogTitle}>Seleccionar ubicación del evento</h2>
            <p className={styles.dialogText}>Haz clic en el mapa para marcar el lugar o arrastra el punto.</p>
            <Suspense fallback={<p className={styles.dialogText}>Cargando mapa…</p>}>
              <LocationPicker latitude={latitude} longitude={longitude} radiusM={radiusM} onChange={onChange} />
            </Suspense>
            <p className={styles.dialogText} aria-live="polite">
              {hasPoint ? `Punto elegido: ${latitude}, ${longitude}` : 'Aún no elegiste un punto.'}
            </p>
            <div className={styles.dialogActions}>
              <Button type="button" variant="primary" onClick={() => setOpen(false)}>Listo</Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
