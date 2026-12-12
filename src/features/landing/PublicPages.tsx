import { navigate } from '../../app/navigation'
import { CatalogActivities, CatalogPrograms } from '../planning/CatalogExplorer'
import { BackLink, PublicLayout } from './PublicLayout'
import styles from './landing.module.css'

const param = (name: string) => new URLSearchParams(window.location.search).get(name) ?? undefined

/** Todos los programas y su ficha (Figma · NUEVO PÚBLICO 02 y 03). */
export function PublicProgramsPage() {
  return (
    <PublicLayout>
      <CatalogPrograms
        initialOpenId={param('programa')}
        header={
          <div className={styles.pageHead}>
            <BackLink />
            <p className={styles.eyebrow}>Programas de voluntariado</p>
            <h1 className={styles.pageTitle}>Conoce todos los programas</h1>
            <p className={styles.blockText}>Consulta la descripción de cada programa y las actividades públicas que ofrece.</p>
          </div>
        }
        onSeeActivities={(p) => navigate(`/actividades?programa=${p.id}`)}
        onOpenActivity={(id) => navigate(`/actividades?actividad=${id}`)}
      />
    </PublicLayout>
  )
}

/** Listado público de actividades en lista o calendario (Figma · NUEVO PÚBLICO 04 y 05). */
export function PublicActivitiesPage() {
  return (
    <PublicLayout>
      <div className={styles.pageHead}>
        <BackLink />
        <p className={styles.eyebrow}>Actividades de voluntariado</p>
        <h1 className={styles.pageTitle}>Actividades disponibles</h1>
        <p className={styles.blockText}>Mira lo que viene sin iniciar sesión. Para participar, crea tu cuenta.</p>
      </div>
      <CatalogActivities
        initialProgramId={param('programa')}
        initialPeriodId={param('periodo')}
        initialFrom={param('desde')}
        onLogin={() => navigate('/acceso')}
        initialOpenId={param('actividad')}
      />
    </PublicLayout>
  )
}
