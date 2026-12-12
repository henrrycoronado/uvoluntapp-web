import type { ProfileView } from '../../profile/api'
import type { Capabilities } from '../../../shared/session/capabilities'
import { activeRolesByRank, roleLabels } from '../../../shared/session/roles'
import { Button } from '../../../shared/ui'
import { planningApi, type Activity } from '../../planning/api'
import { activityStatusLabels, formatSchedule } from '../../planning/format'
import type { groupedSections } from '../access'
import { consoleApi } from '../api'
import styles from '../console.module.css'
import view from './overview.module.css'
import { useLoad } from './useLoad'

interface OverviewProps {
  token: string
  can: Capabilities
  profile: ProfileView
  groups: ReturnType<typeof groupedSections>
  onOpen: (sectionId: string) => void
}

interface Summary {
  published: number
  drafts: number
  running: Activity[]
  approvals: number | null
  grants: number | null
  recent: Activity[]
}

const areaText: Record<string, string> = {
  Planificación: 'Programas, actividades y períodos.',
  Participación: 'Inscripciones y consultas de asistencia.',
  Seguimiento: 'Horas, compromisos y presupuesto operativo.',
  Administración: 'Usuarios, roles, reportes y trazabilidad.',
}

/** Inicio de la consola (Figma · CONSOLA 01): accesos por ámbito, cifras reales y pendientes según el rol. */
export function OverviewSection({ token, can, profile, groups, onOpen }: OverviewProps) {
  const manages = can.isAdmin || can.isProgramLeader
  const [data] = useLoad<Summary>(async () => {
    const [published, drafts, running, recent] = await Promise.all([
      planningApi.activities.list(token, { status: 'PUBLISHED' }),
      manages ? planningApi.activities.list(token, { status: 'DRAFT' }) : Promise.resolve(null),
      planningApi.activities.list(token, { status: 'IN_PROGRESS' }),
      planningApi.activities.list(token, {}),
    ])
    const [approvals, grants] = can.isAdmin ? await Promise.all([consoleApi.approvals.list(token), consoleApi.grants.list(token)]) : [null, null]
    return {
      published: published.meta.totalCount,
      drafts: drafts?.meta.totalCount ?? 0,
      running: running.items,
      approvals: approvals?.meta.totalCount ?? null,
      grants: grants ? grants.items.filter((g) => g.status === 'PENDING').length : null,
      recent: [...recent.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3),
    }
  })

  const roles = activeRolesByRank(profile.roles)
  const scope = can.isAdmin ? 'alcance global de ADMIN' : `tu ámbito de ${roles.map((r) => roleLabels[r.role].toLowerCase()).join(' y ')}`
  const areas = groups.filter((g) => g.feature !== 'Principal')
  const d = data.status === 'ready' ? data.data : null

  const stats = [
    { label: 'Actividades publicadas', value: d?.published, note: 'Visibles en el catálogo', section: 'actividades' },
    can.isAdmin
      ? { label: 'Solicitudes externas', value: d?.approvals, note: 'Pendientes de aprobación', section: 'aprobaciones' }
      : { label: 'Borradores', value: d?.drafts, note: 'Sin publicar', section: 'actividades' },
    { label: 'En ejecución', value: d?.running.length, note: 'Cierre manual cuando corresponda', section: 'actividades' },
    can.isAdmin
      ? { label: 'Promociones a ADMIN', value: d?.grants, note: 'Esperan segunda aprobación', section: 'administradores' }
      : { label: 'Tus roles', value: roles.length, note: roles.map((r) => roleLabels[r.role]).join(' · '), section: 'resumen' },
  ]

  const pending = [
    can.isAdmin && { title: 'Solicitudes de cuentas externas', text: 'Verificación y aprobación administrativa', count: d?.approvals, unit: 'solicitudes', section: 'aprobaciones' },
    manages && { title: 'Actividades en borrador', text: 'Completar y publicar', count: d?.drafts, unit: 'borradores', section: 'actividades' },
    { title: 'Actividades en ejecución', text: 'Finalización manual cuando corresponda', count: d?.running.length, unit: 'activas', section: 'actividades' },
  ].filter(Boolean) as { title: string; text: string; count?: number | null; unit: string; section: string }[]

  return (
    <>
      <div className={view.head}>
        <div>
          <h1 className={styles.heading}>Inicio de Consola</h1>
          <p className={styles.summary}>Vista de gestión con {scope}.</p>
        </div>
      </div>

      {areas.length > 0 && (
        <section className={view.block} aria-labelledby="areas">
          <div className={view.blockHead}>
            <h2 id="areas" className={view.blockTitle}>Accesos por ámbito de gestión</h2>
            <span className={view.tag}>Acceso sujeto a rol y recurso</span>
          </div>
          <div className={view.areas}>
            {areas.map((g) => (
              <button key={g.feature} type="button" className={view.area} onClick={() => onOpen(g.sections[0].id)}>
                <span className={view.areaTitle}>{g.feature}</span>
                <span className={view.muted}>{areaText[g.feature] ?? g.sections.map((s) => s.title).join(', ')}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className={view.banner} aria-labelledby="console-banner">
        <div className={view.bannerText}>
          <p className={view.eyebrow}>Gestión institucional</p>
          <h2 id="console-banner" className={view.bannerTitle}>Consola de Pastoral</h2>
          <p className={view.muted}>Administra operaciones autorizadas y revisa los pendientes de Pastoral en el período vigente.</p>
          <div className={view.bannerActions}>
            {manages && <Button size="lg" onClick={() => onOpen('actividades')}>Nueva actividad</Button>}
            {can.isAdmin && <Button size="lg" variant="secondary" onClick={() => onOpen('usuarios')}>Gestionar usuarios</Button>}
          </div>
        </div>
        <img className={view.bannerImage} src="/brand/hero-voluntariado.jpg" alt="" />
      </section>

      {data.status === 'error' && <p role="alert" className={styles.alert}>{data.message}</p>}

      <div className={view.stats}>
        {stats.map((s) => (
          <button key={s.label} type="button" className={view.stat} onClick={() => onOpen(s.section)}>
            <span className={view.statLabel}>{s.label}</span>
            <span className={view.statValue}>{s.value ?? '—'}</span>
            <span className={view.statNote}>{s.note}</span>
          </button>
        ))}
      </div>

      <div className={view.pair}>
        <section className={view.card} aria-labelledby="pending">
          <div className={view.blockHead}>
            <h2 id="pending" className={view.cardTitle}>Pendientes prioritarios</h2>
          </div>
          <ul className={view.list}>
            {pending.map((p) => (
              <li key={p.title} className={view.pending}>
                <div>
                  <p className={view.itemTitle}>{p.title}</p>
                  <p className={view.muted}>{p.text}</p>
                </div>
                <button type="button" className={view.link} onClick={() => onOpen(p.section)}>{p.count ?? '—'} {p.unit}</button>
              </li>
            ))}
          </ul>
        </section>
        <section className={view.card} aria-labelledby="recent">
          <div className={view.blockHead}>
            <h2 id="recent" className={view.cardTitle}>Actividad reciente</h2>
            <button type="button" className={view.link} onClick={() => onOpen('actividades')}>Ver actividades</button>
          </div>
          {d && d.recent.length === 0 && <p className={view.muted}>Aún no hay actividades.</p>}
          <ul className={view.list}>
            {d?.recent.map((a) => (
              <li key={a.id} className={view.recent}>
                <div>
                  <p className={view.itemTitle}>{a.title}</p>
                  <p className={view.muted}>{formatSchedule(a.startsAt, a.endsAt)}</p>
                </div>
                <span className={view.status}>{activityStatusLabels[a.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
