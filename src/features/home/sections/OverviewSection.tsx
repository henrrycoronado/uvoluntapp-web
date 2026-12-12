import type { ProfileView } from '../../profile/api'
import { useLoad } from '../../console/sections/useLoad'
import { planningApi } from '../../planning/api'
import { activityPlace, formatSchedule } from '../../planning/format'
import { Button } from '../../../shared/ui'
import styles from '../home.module.css'

interface OverviewProps {
  token: string
  profile: ProfileView
  onOpen: (sectionId: string) => void
}

/** Inicio del voluntario (Figma · VOLUNTARIO 01): bienvenida, cifras propias y próximas actividades. */
export function OverviewSection({ token, profile, onOpen }: OverviewProps) {
  const [programs] = useLoad(() => planningApi.catalog.programs())
  const [upcoming] = useLoad(() => planningApi.catalog.activities({ status: 'PUBLISHED' }))
  const [mine] = useLoad(() => planningApi.enrollments.mine(token))
  const activeEnrollments = mine.status === 'ready' ? mine.data.filter((e) => e.status === 'ENROLLED').length : '—'
  const activePrograms = programs.status === 'ready' ? programs.data.meta.totalCount : '—'
  const openActivities = upcoming.status === 'ready' ? upcoming.data.meta.totalCount : '—'

  const stats = [
    { label: 'Mis inscripciones', value: activeEnrollments, note: 'Vigentes', section: 'inscripciones' },
    { label: 'Programas activos', value: activePrograms, note: 'Para sumarte', section: 'programas' },
    { label: 'Actividades abiertas', value: openActivities, note: 'Publicadas', section: 'actividades' },
  ]

  return (
    <>
      <div>
        <h1 className={styles.heading}>Inicio</h1>
        <p className={styles.summary}>Un vistazo a tu participación.</p>
      </div>

      <section className={styles.welcome} aria-labelledby="welcome-title">
        <div className={styles.welcomeText}>
          <p className={styles.eyebrow}>Tu espacio de voluntariado</p>
          <h2 id="welcome-title" className={styles.welcomeTitle}>¡Qué bueno verte, {profile.firstName || 'voluntario'}!</h2>
          <p className={styles.muted}>Sigue participando en nuestra comunidad. Explora actividades y mantén tus avances organizados.</p>
          <Button onClick={() => onOpen('actividades')} className={styles.welcomeButton}>Explorar actividades</Button>
        </div>
        <img className={styles.welcomeImage} src="/brand/hero-voluntariado.jpg" alt="" />
      </section>

      <div className={styles.stats}>
        {stats.map((s) => (
          <button key={s.label} type="button" className={styles.stat} onClick={() => onOpen(s.section)}>
            <span className={styles.statLabel}>{s.label}</span>
            <span className={styles.statValue}>{s.value}</span>
            <span className={styles.statNote}>{s.note}</span>
          </button>
        ))}
      </div>

      <article className={styles.card}>
        <h2 className={styles.cardTitle}>Próximas actividades</h2>
        {upcoming.status === 'ready' && upcoming.data.items.length > 0 ? (
          <ul className={styles.upcoming}>
            {[...upcoming.data.items]
              .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
              .slice(0, 3)
              .map((a) => (
                <li key={a.id}>
                  <strong>{a.title}</strong>
                  <span className={styles.muted}>{formatSchedule(a.startsAt, a.endsAt)} · {activityPlace(a)}</span>
                </li>
              ))}
          </ul>
        ) : (
          <p className={styles.muted}>{upcoming.status === 'loading' ? 'Cargando…' : 'Aún no hay actividades publicadas.'}</p>
        )}
        <button type="button" className={styles.link} onClick={() => onOpen('actividades')}>Ver todas las actividades →</button>
      </article>
    </>
  )
}
