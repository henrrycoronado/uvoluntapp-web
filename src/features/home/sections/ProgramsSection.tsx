import { CatalogPrograms } from '../../planning/CatalogExplorer'
import type { CatalogProgram } from '../../planning/api'
import styles from '../home.module.css'

/** Programas activos en tarjetas y su ficha (SCRUM-52, prototipos 02 y 03 del voluntario). */
export function ProgramsSection({ onSeeActivities, onOpenActivity }: { onSeeActivities: (program: CatalogProgram) => void; onOpenActivity: (activityId: string) => void }) {
  return (
    <CatalogPrograms
      header={
        <div>
          <h1 className={styles.heading}>Programas</h1>
          <p className={styles.summary}>Conoce las iniciativas de la Pastoral. Cada programa agrupa sus actividades disponibles.</p>
        </div>
      }
      onSeeActivities={onSeeActivities}
      onOpenActivity={onOpenActivity}
    />
  )
}
