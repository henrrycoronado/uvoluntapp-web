import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { imageSrc } from '../../shared/api/http'
import { Button } from '../../shared/ui'
import { describe } from '../console/sections/useAction'
import { ActivityCalendar } from './ActivityCalendar'
import { planningApi, type CatalogActivity, type CatalogProgram, type Enrollment, type Period } from './api'
import { ActivityDetailView } from './ActivityDetailView'
import detail from './detail.module.css'
import { activityPlace, activityStatusLabels, dayRange, formatSchedule } from './format'
import consoleStyles from '../console/console.module.css'
import styles from './planning.module.css'
import programStyles from './programs.module.css'
import { fallbackCover } from './covers'

type Load<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string }

function useCatalog<T>(loader: () => Promise<T>, deps: unknown[]): Load<T> {
  const [state, setState] = useState<Load<T>>({ status: 'loading' })
  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    loader()
      .then((data) => active && setState({ status: 'ready', data }))
      .catch((caught: unknown) => active && setState({ status: 'error', message: describe(caught) }))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

/** Programas activos del catálogo público en tarjetas, con su ficha propia (SCRUM-52, prototipos 02 y 03). */
export function CatalogPrograms({ header, initialOpenId, onSeeActivities, onOpenActivity }: { header?: ReactNode; initialOpenId?: string | null; onSeeActivities?: (program: CatalogProgram) => void; onOpenActivity?: (activityId: string) => void }) {
  const programs = useCatalog(() => planningApi.catalog.programs(), [])
  const [openId, setOpenId] = useState<string | null>(initialOpenId ?? null)
  if (programs.status === 'loading') return <p className={styles.hint}>Cargando programas…</p>
  if (programs.status === 'error') return <p role="alert" className={styles.warnings}>{programs.message}</p>
  if (programs.data.items.length === 0) return <p className={styles.hint}>Aún no hay programas activos.</p>

  const open = programs.data.items.find((p) => p.id === openId)
  if (open) {
    return <ProgramDetail program={open} onBack={() => setOpenId(null)} onSeeActivities={onSeeActivities} onOpenActivity={onOpenActivity} />
  }

  const total = programs.data.items.length
  return (
    <>
      {header}
      <p className={programStyles.count}>{total} {total === 1 ? 'programa activo' : 'programas activos'}</p>
      <ul className={programStyles.grid}>
        {programs.data.items.map((p) => (
          <li key={p.id}>
            <button type="button" className={programStyles.card} onClick={() => setOpenId(p.id)} aria-label={`Conocer programa ${p.name}`}>
              <ProgramImage program={p} />
              <p className={programStyles.eyebrow}>Programa de voluntariado</p>
              <h3 className={programStyles.cardTitle}>{p.name}</h3>
              {p.description && <p className={programStyles.cardText}>{p.description}</p>}
              <span className={programStyles.more}>Conocer programa →</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function ProgramImage({ program, banner = false }: { program: CatalogProgram; banner?: boolean }) {
  const src = program.imageUrl ? imageSrc(program.imageUrl) : fallbackCover(program.id)
  return <img className={banner ? programStyles.banner : programStyles.thumb} src={src} alt={program.imageUrl ? `Portada de ${program.name}` : ''} loading="lazy" />
}

interface ProgramDetailProps {
  program: CatalogProgram
  onBack: () => void
  onSeeActivities?: (program: CatalogProgram) => void
  onOpenActivity?: (activityId: string) => void
}

/** Ficha pública del programa: presentación, datos de referencia y sus actividades abiertas. */
function ProgramDetail({ program: p, onBack, onSeeActivities, onOpenActivity }: ProgramDetailProps) {
  const activities = useCatalog(() => planningApi.catalog.activities({ programId: p.id }), [p.id])
  const related = activities.status === 'ready' ? activities.data.items.filter((a) => a.status === 'PUBLISHED' || a.status === 'IN_PROGRESS').slice(0, 3) : []
  const openActivity = onOpenActivity ?? (onSeeActivities ? () => onSeeActivities(p) : undefined)

  return (
    <article className={programStyles.detail} aria-label={`Programa ${p.name}`}>
      <button type="button" className={programStyles.back} onClick={onBack}>← Todos los programas</button>
      <div>
        <p className={programStyles.eyebrow}>Programa de voluntariado</p>
        <h2 className={programStyles.title}>{p.name}</h2>
        {p.description && <p className={programStyles.lead}>{p.description}</p>}
      </div>
      <ProgramImage program={p} banner />
      <div className={programStyles.layout}>
        <div className={programStyles.detail}>
          <section className={programStyles.panel} aria-labelledby="program-about">
            <h3 id="program-about" className={programStyles.panelTitle}>Sobre este programa</h3>
            <p className={programStyles.cardText}>{p.description || 'Este programa aún no tiene descripción.'}</p>
            {(p.referenceSchedule || p.contact) && (
              <dl className={programStyles.facts}>
                {p.referenceSchedule && <div><dt>Horario de referencia</dt><dd>{p.referenceSchedule}</dd></div>}
                {p.contact && <div><dt>Contacto</dt><dd>{p.contact}</dd></div>}
              </dl>
            )}
            <p className={programStyles.cardText}>Los programas no dependen de un único período académico.</p>
          </section>
          <section className={programStyles.panel} aria-labelledby="program-related">
            <h3 id="program-related" className={programStyles.panelTitle}>Actividades abiertas</h3>
            {activities.status === 'loading' && <p className={programStyles.cardText}>Cargando actividades…</p>}
            {activities.status === 'error' && <p role="alert" className={styles.warnings}>{activities.message}</p>}
            {activities.status === 'ready' && related.length === 0 && <p className={programStyles.cardText}>Este programa no tiene actividades abiertas por ahora.</p>}
            {related.length > 0 && (
              <ul className={programStyles.related}>
                {related.map((a) => (
                  <li key={a.id}>
                    <button type="button" className={programStyles.relatedItem} onClick={() => openActivity?.(a.id)} disabled={!openActivity}>
                      <span className={programStyles.eyebrow}>{activityStatusLabels[a.status]}</span>
                      <span className={programStyles.relatedTitle}>{a.title}</span>
                      <span className={programStyles.cardText}>{formatSchedule(a.startsAt, a.endsAt)} · {activityPlace(a)}</span>
                      {openActivity && <span className={programStyles.more}>Ver detalle de actividad →</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        {onSeeActivities && (
          <aside className={programStyles.panel} aria-labelledby="program-activities">
            <h3 id="program-activities" className={programStyles.panelTitle}>Actividades del programa</h3>
            <p className={programStyles.cardText}>Explora todas las actividades publicadas que pertenecen a este programa.</p>
            <Button variant="primary" onClick={() => onSeeActivities(p)}>Ver actividades</Button>
          </aside>
        )}
      </div>
    </article>
  )
}

const FREE = '__libres__'

/** Primero lo que está en curso y lo próximo; al final lo finalizado o cancelado. */
const rank = (a: CatalogActivity) => (a.status === 'IN_PROGRESS' ? 0 : a.status === 'PUBLISHED' ? 1 : 2)

/** Etiqueta de estado de la tarjeta (Figma: verde publicada o en curso, gris finalizada, rojo cancelada). */
const statusChip: Record<CatalogActivity['status'], string> = {
  DRAFT: styles.chip,
  PUBLISHED: styles.pillOk,
  IN_PROGRESS: styles.pillLive,
  FINISHED: styles.pillMuted,
  CANCELLED: styles.pillDanger,
}

/**
 * Actividades publicadas o en ejecución, en lista o calendario con los mismos filtros (SCRUM-52).
 * Las de programa se agrupan por programa; las libres, por su etiqueta de grupo.
 */
interface CatalogActivitiesProps {
  initialProgramId?: string
  initialPeriodId?: string
  initialFrom?: string
  /** Actividad abierta al entrar (por ejemplo desde la ficha pública de un programa). */
  initialOpenId?: string
  token?: string
  onLogin?: () => void
  /** Actividad abierta: si el padre la controla (por ejemplo desde "Mis inscripciones") se recibe aquí. */
  openId?: string | null
  onOpenChange?: (id: string | null) => void
}

export function CatalogActivities({ initialProgramId, initialPeriodId, initialFrom, initialOpenId, token, onLogin, openId, onOpenChange }: CatalogActivitiesProps) {
  const [periodId, setPeriodId] = useState(initialPeriodId ?? '')
  const [programId, setProgramId] = useState(initialProgramId ?? '')
  const [status, setStatus] = useState<'' | 'PUBLISHED' | 'IN_PROGRESS' | 'FINISHED' | 'CANCELLED'>('')
  const [from, setFrom] = useState(initialFrom ?? '')
  const [to, setTo] = useState('')
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [innerOpen, setInnerOpen] = useState<string | null>(initialOpenId ?? null)
  const controlled = onOpenChange !== undefined
  const open = controlled ? (openId ?? null) : innerOpen
  const setOpen = (id: string | null) => (controlled ? onOpenChange(id) : setInnerOpen(id))

  useEffect(() => setProgramId(initialProgramId ?? ''), [initialProgramId])

  // Inscripciones de la persona (solo con sesión); se recargan tras inscribirse o cancelar.
  const [version, setVersion] = useState(0)
  const mine = useCatalog<Enrollment[]>(() => (token ? planningApi.enrollments.mine(token) : Promise.resolve([])), [token, version])
  const enrollments = mine.status === 'ready' ? mine.data : []

  const periods = useCatalog<Period[]>(() => planningApi.periods(), [])
  const programs = useCatalog(() => planningApi.catalog.programs(), [])
  const activities = useCatalog(
    () =>
      planningApi.catalog.activities({
        periodId: periodId || undefined,
        programId: programId && programId !== FREE ? programId : undefined,
        independent: programId === FREE ? true : undefined,
        status,
        ...dayRange(from, to),
      }),
    [periodId, programId, status, from, to],
  )

  const sorted = useMemo(
    () => (activities.status === 'ready' ? [...activities.data.items].sort((a, b) => rank(a) - rank(b) || a.startsAt.localeCompare(b.startsAt)) : []),
    [activities],
  )

  if (open) {
    return (
      <OpenedActivity
        id={open}
        known={activities.status === 'ready' ? activities.data.items : []}
        periods={periods.status === 'ready' ? periods.data : []}
        token={token}
        mine={enrollments}
        onLogin={onLogin}
        onChanged={() => setVersion((v) => v + 1)}
        onBack={() => setOpen(null)}
      />
    )
  }

  return (
    <div className={styles.group}>
      <section className={styles.filterCard} aria-labelledby="activity-filters">
      <h2 id="activity-filters" className={styles.filterTitle}>Filtra las actividades disponibles</h2>
      <div className={styles.filters} role="search" aria-label="Filtrar actividades">
        <label className={consoleStyles.label}>
          <span>Periodo</span>
          <select className={consoleStyles.select} value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
            <option value="">Todos</option>
            {periods.status === 'ready' && periods.data.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label className={consoleStyles.label}>
          <span>Programa</span>
          <select className={consoleStyles.select} value={programId} onChange={(e) => setProgramId(e.target.value)}>
            <option value="">Todos</option>
            <option value={FREE}>Actividades libres</option>
            {programs.status === 'ready' && programs.data.items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className={consoleStyles.label}>
          <span>Estado</span>
          <select className={consoleStyles.select} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="">Todos los estados</option>
            <option value="PUBLISHED">Próximas</option>
            <option value="IN_PROGRESS">En ejecución</option>
            <option value="FINISHED">Finalizadas</option>
            <option value="CANCELLED">Canceladas</option>
          </select>
        </label>
        <label className={consoleStyles.label}>
          <span>Desde</span>
          <input type="date" className={consoleStyles.select} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className={consoleStyles.label}>
          <span>Hasta</span>
          <input type="date" className={consoleStyles.select} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        <div className={styles.segmented} role="group" aria-label="Vista">
          <button type="button" className={styles.segment} aria-pressed={view === 'list'} onClick={() => setView('list')}>Lista</button>
          <button type="button" className={styles.segment} aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>Calendario</button>
        </div>
      </div>
      </section>

      {activities.status === 'ready' && activities.data.items.length > 0 && (
        <div className={styles.countLine}>
          <strong>{activities.data.items.length} {activities.data.items.length === 1 ? 'actividad' : 'actividades'}</strong>
          {periods.status === 'ready' && periods.data.find((p) => p.status === 'ACTIVE') && <span>Período actual · {periods.data.find((p) => p.status === 'ACTIVE')?.label}</span>}
        </div>
      )}

      {activities.status === 'loading' && <p className={styles.hint}>Cargando actividades…</p>}
      {activities.status === 'error' && <p role="alert" className={styles.warnings}>{activities.message}</p>}
      {activities.status === 'ready' && activities.data.items.length === 0 && (
        <p className={styles.hint}>No hay actividades publicadas con esos filtros.</p>
      )}
      {activities.status === 'ready' && activities.data.items.length > 0 && view === 'calendar' && (
        <ActivityCalendar items={activities.data.items} onOpen={(id) => { setView('list'); setOpen(id) }} />
      )}
      {activities.status === 'ready' && view === 'list' && (
        <ul className={detail.cards}>
          {sorted.map((a) => (
            <li key={a.id} className={detail.row}>
              <img className={detail.thumb} src={a.imageUrl ? imageSrc(a.imageUrl) : fallbackCover(a.id)} alt="" loading="lazy" />
              <div className={detail.rowMeta}>
                <h3 className={detail.rowTitle}>{a.title}</h3>
                <span>{a.programName ?? (a.groupLabel ? `Libre · ${a.groupLabel}` : 'Sin programa asociado')} · {formatSchedule(a.startsAt, a.endsAt)} · {activityPlace(a)}</span>
                <span>{a.requiresRegistration ? (a.participation.groups.length > 0 ? 'Con inscripción previa por grupo' : a.capacity ? `Cupo: ${a.capacity}` : 'Requiere registro previo') : 'Sin registro previo'}</span>
                <button type="button" className={detail.link} onClick={() => setOpen(a.id)} aria-label={`Ver actividad ${a.title}`}>
                  Ver detalle →
                </button>
              </div>
              <span className={statusChip[a.status]}>{activityStatusLabels[a.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}


/** Carga la actividad abierta (aunque ya no esté en la lista filtrada) y muestra su detalle. */
function OpenedActivity({ id, known, periods, token, mine, onLogin, onChanged, onBack }: {
  id: string
  known: CatalogActivity[]
  periods: Period[]
  token?: string
  mine: Enrollment[]
  onLogin?: () => void
  onChanged: () => void
  onBack: () => void
}) {
  const [version, setVersion] = useState(0)
  const loaded = useCatalog<CatalogActivity>(() => planningApi.catalog.activity(id), [id, version])
  const activity = loaded.status === 'ready' ? loaded.data : known.find((a) => a.id === id)

  if (!activity) {
    return loaded.status === 'error' ? (
      <div className={styles.group}>
        <button type="button" className={detail.back} onClick={onBack}>← Actividades disponibles</button>
        <p role="alert" className={styles.warnings}>{loaded.message}</p>
      </div>
    ) : (
      <p className={styles.hint}>Cargando actividad…</p>
    )
  }
  return (
    <ActivityDetailView
      activity={activity}
      periodLabel={periods.find((p) => p.id === activity.periodId)?.label}
      token={token}
      mine={mine}
      onLogin={onLogin}
      onChanged={() => {
        setVersion((v) => v + 1)
        onChanged()
      }}
      onBack={onBack}
    />
  )
}
