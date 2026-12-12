import { useMemo, useState } from 'react'
import type { Capabilities } from '../../../shared/session/capabilities'
import { Button, ProtectedImage, uploadImage } from '../../../shared/ui'
import { ActivityCalendar } from '../../planning/ActivityCalendar'
import { ActivityForm } from '../../planning/ActivityForm'
import { planningApi, type ActivityStatus } from '../../planning/api'
import { activityPlace, activityStatusLabels, dayRange, formatSchedule } from '../../planning/format'
import detail from '../../planning/detail.module.css'
import planning from '../../planning/planning.module.css'
import type { Access } from '../access'
import styles from '../console.module.css'
import page from '../programs.module.css'
import { ActivityDetail } from './ActivityDetail'
import { Feedback } from './Feedback'
import { useAction } from './useAction'
import { useLoad } from './useLoad'

const FREE = '__libres__'


/**
 * Actividades de la consola (SCRUM-47, 48, 50, 51, 53, 123). La lista incluye borradores solo dentro del ámbito
 * de la persona; cada actividad trae `canManage` desde el servidor, que decide siempre.
 */
export function ActivitiesSection({ token, can, access }: { token: string; can: Capabilities; access: Access }) {
  const [periodId, setPeriodId] = useState('')
  const [programId, setProgramId] = useState('')
  const [status, setStatus] = useState<ActivityStatus | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [selected, setSelected] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const { message, run } = useAction()

  const [base] = useLoad(() => Promise.all([planningApi.periods(), planningApi.programs.list(token)]))
  const [activities, reload] = useLoad(() =>
    planningApi.activities.list(token, {
      periodId: periodId || undefined,
      programId: programId && programId !== FREE ? programId : undefined,
      independent: programId === FREE ? true : undefined,
      status,
      ...dayRange(from, to),
    }),
  )

  const sorted = useMemo(() => {
    if (activities.status !== 'ready') return []
    const rank: Record<ActivityStatus, number> = { IN_PROGRESS: 0, PUBLISHED: 1, DRAFT: 2, FINISHED: 3, CANCELLED: 4 }
    return [...activities.data.items].sort((a, b) => rank[a.status] - rank[b.status] || a.startsAt.localeCompare(b.startsAt))
  }, [activities])

  if (base.status === 'loading') return <p className={styles.muted}>Cargando actividades…</p>
  if (base.status === 'error') return <p role="alert" className={styles.alert}>{base.message}</p>

  const [periods, programs] = base.data
  const manageable = programs.items.filter((p) => p.canManage && !p.archivedAt)
  const canCreate = access === 'edit' && (can.isAdmin || manageable.length > 0)
  const items = activities.status === 'ready' ? activities.data.items : []
  const current = items.find((a) => a.id === selected) ?? null

  const filter = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v)
    reload()
  }

  if (creating) {
    return (
      <div className={detail.stack}>
        <button type="button" className={detail.back} onClick={() => setCreating(false)}>← Actividades</button>
        <div>
          <h1 className={styles.heading}>Planificación y estados de actividad</h1>
          <p className={styles.summary}>Período obligatorio asignado por el sistema; programa opcional e inmutable. La configuración de asistencia es distinta de la marcación.</p>
        </div>
        <Feedback message={message?.kind === 'error' ? message : null} />
        <ActivityForm
          programs={manageable}
          canCreateFree={can.isAdmin}
          activePeriod={periods.find((p) => p.status === 'ACTIVE') ?? periods[0]}
          onCancel={() => setCreating(false)}
          checkConflicts={({ programId: target, plan }) =>
            planningApi.activities
              .checkConflicts(token, { programId: target, startsAt: plan.startsAt, endsAt: plan.endsAt, location: plan.location })
              .then((r) => r.conflicts)
          }
          onSubmit={({ programId: target, plan, image }) =>
            run(
              async () => {
                const created = await planningApi.activities.create(token, { ...plan, programId: target })
                if (image) await uploadImage(token, `/activities/${created.id}/image`, image)
                setSelected(created.id)
              },
              'Borrador creado. Revísalo y publícalo cuando esté listo.',
              () => { setCreating(false); reload() },
            )
          }
        />
      </div>
    )
  }

  const all = items
  const count = (st: ActivityStatus) => all.filter((a) => a.status === st).length
  const statusText: Record<ActivityStatus, string> = { DRAFT: 'BORRADOR', PUBLISHED: 'PUBLICADA', IN_PROGRESS: 'EN EJECUCIÓN', FINISHED: 'FINALIZADA', CANCELLED: 'CANCELADA' }
  const statusClass: Record<ActivityStatus, string> = { DRAFT: page.statusDraft, PUBLISHED: page.statusActive, IN_PROGRESS: page.statusActive, FINISHED: page.statusOther, CANCELLED: page.statusOther }

  // Ficha a página completa (Figma · CONSOLA 19): se vuelve a la lista con "← Actividades".
  if (current) {
    return (
      <div className={detail.stack}>
        <button type="button" className={detail.back} onClick={() => setSelected(null)}>← Actividades</button>
        <ActivityDetail
          key={current.id}
          token={token}
          activity={current}
          can={can}
          programs={programs.items}
          periods={periods}
          onChanged={reload}
          onRemoved={() => { setSelected(null); reload() }}
        />
      </div>
    )
  }

  return (
    <>
      <div className={page.pageHead}>
        <div>
          <h1 className={styles.heading}>Gestión de actividades</h1>
          <p className={styles.summary}>Administrar planificación, imágenes, modalidades y transiciones del ciclo de vida de cada actividad.</p>
        </div>
        {canCreate && <Button size="lg" onClick={() => { setCreating(true); setSelected(null) }}>Crear actividad</Button>}
      </div>

      <div className={page.stats} role="group" aria-label="Resumen de actividades">
        <div className={page.stat}><span className={page.statLabel}>Publicadas</span><span className={page.statValue}>{count('PUBLISHED')}</span><span className={page.statNote}>Incluidas en catálogo</span></div>
        <div className={page.stat}><span className={page.statLabel}>En ejecución</span><span className={page.statValue}>{count('IN_PROGRESS')}</span><span className={page.statNote}>Por cerrar manualmente</span></div>
        <div className={page.stat}><span className={page.statLabel}>Borradores</span><span className={page.statValue}>{count('DRAFT')}</span><span className={page.statNote}>Gestión interna</span></div>
        <div className={page.stat}><span className={page.statLabel}>Finalizadas</span><span className={page.statValue}>{count('FINISHED')}</span><span className={page.statNote}>Lotes cerrados</span></div>
      </div>

      <div className={page.filters} role="search" aria-label="Filtrar actividades">
        <label className={page.filterField}>
          Periodo
          <select className={styles.select} value={periodId} onChange={(e) => filter(setPeriodId)(e.target.value)}>
            <option value="">Todos</option>
            {periods.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label className={page.filterField}>
          Estado
          <select className={styles.select} value={status} onChange={(e) => filter(setStatus)(e.target.value as ActivityStatus | '')}>
            <option value="">Todos</option>
            {(Object.keys(activityStatusLabels) as ActivityStatus[]).map((s) => <option key={s} value={s}>{activityStatusLabels[s]}</option>)}
          </select>
        </label>
        <label className={page.filterField}>
          Programa
          <select className={styles.select} value={programId} onChange={(e) => filter(setProgramId)(e.target.value)}>
            <option value="">Todos</option>
            <option value={FREE}>Actividades libres</option>
            {programs.items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className={page.filterField}>
          Desde
          <input type="date" className={styles.select} value={from} max={to || undefined} onChange={(e) => filter(setFrom)(e.target.value)} />
        </label>
        <label className={page.filterField}>
          Hasta
          <input type="date" className={styles.select} value={to} min={from || undefined} onChange={(e) => filter(setTo)(e.target.value)} />
        </label>
        <div className={planning.segmented} role="group" aria-label="Vista">
          <button type="button" className={planning.segment} aria-pressed={view === 'list'} onClick={() => setView('list')}>Lista</button>
          <button type="button" className={planning.segment} aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>Calendario</button>
        </div>
      </div>
      <Feedback message={message?.kind === 'error' ? message : null} />

      <section aria-labelledby="by-cycle" className={styles.panel}>
        <h2 id="by-cycle" className={page.sectionTitle}>Actividades según su ciclo</h2>
        <p className={styles.muted}>Selecciona una tarjeta para abrir su ficha.</p>
        {activities.status === 'loading' && <p className={styles.muted}>Cargando actividades…</p>}
        {activities.status === 'error' && <p role="alert" className={styles.alert}>{activities.message}</p>}
        {activities.status === 'ready' && items.length === 0 && (
          <p className={styles.muted}>{canCreate ? 'No hay actividades con esos filtros. Crea una nueva.' : 'No hay actividades con esos filtros.'}</p>
        )}
        {items.length > 0 && view === 'calendar' && (
          <ActivityCalendar items={items} onOpen={(id) => { setSelected(id); setCreating(false) }} />
        )}
        {items.length > 0 && view === 'list' && (
          <ul className={page.cardGrid}>
            {sorted.map((a) => (
              <li key={a.id} className={page.pcard}>
                <ProtectedImage token={token} path={`/activities/${a.id}/image`} enabled={!!a.imageUrl} alt={`Imagen de ${a.title}`} className={page.pimg} fallbackClassName={page.pimgEmpty} />
                <div className={page.pmeta}>
                  <span className={statusClass[a.status]}>{statusText[a.status]}</span>
                  <button type="button" className={page.manage} onClick={() => { setSelected(a.id); setCreating(false) }} aria-label={`${a.canManage ? 'Gestionar' : 'Ver'} ${a.title}`}>
                    {a.canManage ? 'Gestionar' : 'Ver ficha'} →
                  </button>
                </div>
                <h3 className={page.pname}>{a.title}</h3>
                <p className={page.pnote}>{formatSchedule(a.startsAt, a.endsAt)} · {a.programName ?? (a.groupLabel ? `Libre · ${a.groupLabel}` : 'Independiente')} · {activityPlace(a)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={page.rules} aria-label="Reglas y restricciones">
        <h2 className={styles.subheading}>Reglas y restricciones</h2>
        <p className={styles.muted}>El período lo asigna el sistema; el programa es opcional e inmutable. La finalización se registra manualmente desde la consola; aquí no se crean registros de asistencia.</p>
      </section>
    </>
  )
}
