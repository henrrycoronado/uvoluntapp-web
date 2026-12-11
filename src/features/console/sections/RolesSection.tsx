import { type FormEvent, useEffect, useMemo, useState } from 'react'
import type { ProfileView } from '../../profile/api'
import type { Capabilities } from '../../../shared/session/capabilities'
import { activeRolesByRank } from '../../../shared/session/roles'
import { Button, ConfirmButton } from '../../../shared/ui'
import type { Access } from '../access'
import { planningApi } from '../../planning/api'
import { consoleApi, type NewRoleAssignment, type Program, type RoleAssignment, type UserSummary } from '../api'
import styles from '../console.module.css'
import page from '../programs.module.css'
import { Field } from './Field'
import { Feedback } from './Feedback'
import { useAction } from './useAction'
import { useLoad } from './useLoad'

const roleLabels: Record<string, string> = {
  ADMIN: 'Administrador',
  PROGRAM_LEADER: 'Líder de programa',
  OPERATIONAL_LEADER: 'Líder operativo',
}

interface RolesSectionProps {
  token: string
  access: Access
  can: Capabilities
  profile: ProfileView
}

export function RolesSection({ token, access, can, profile }: RolesSectionProps) {
  if (access === 'review') {
    return <OwnRoles profile={profile} />
  }
  if (!can.isAdmin && can.ledProgramIds.length === 0) {
    return (
      <div className={styles.panel}>
        <p className={styles.muted}>
          Eres líder de programa, pero todavía no tienes programas asignados. Cuando un administrador te asigne uno, aquí podrás gestionar sus líderes operativos.
        </p>
      </div>
    )
  }
  return <ManageRoles token={token} can={can} />
}

/** El líder operativo revisa sus propios roles; no gestiona asignaciones. */
function OwnRoles({ profile }: { profile: ProfileView }) {
  return (
    <div className={styles.panel}>
      <p className={styles.muted}>Como líder operativo puedes revisar tus roles. La gestión la hacen el ADMIN y el líder de programa.</p>
      <ul>
        {activeRolesByRank(profile.roles).map((r) => (
          <li key={r.id}>{roleLabels[r.role] ?? r.role} · {r.scope === 'GLOBAL' ? 'Sin programa asignado' : 'Programa'}</li>
        ))}
      </ul>
    </div>
  )
}

function ManageRoles({ token, can }: { token: string; can: Capabilities }) {
  const [data, reload] = useLoad(() =>
    Promise.all([consoleApi.roles.list(token), consoleApi.users.list(token), consoleApi.programs.list(token), planningApi.activities.list(token, {})]),
  )
  const { message, run } = useAction()
  const [roleFilter, setRoleFilter] = useState('')
  const [stateFilter, setStateFilter] = useState('active')

  if (data.status === 'loading') return <div className={styles.panel}><p className={styles.muted}>Cargando roles…</p></div>
  if (data.status === 'error') return <div className={styles.panel}><p role="alert" className={styles.alert}>{data.message}</p></div>

  const [roles, users, programs, activities] = data.data
  const activityName = (id?: string | null) => activities.items.find((a) => a.id === id)?.title ?? 'Actividad'
  const shown = roles.items.filter((r) => (!roleFilter || r.role === roleFilter) && (stateFilter === 'all' || (stateFilter === 'active' ? !r.revokedAt : !!r.revokedAt)))
  const userName = (id: string) => {
    const user = users.items.find((u) => u.id === id)
    return user ? `${user.firstName} ${user.lastName}` : 'Persona'
  }
  const programName = (id?: string | null) => programs.items.find((p) => p.id === id)?.name ?? 'Programa'
  const canRevoke = (r: RoleAssignment) =>
    !r.revokedAt && (can.isAdmin || (r.role === 'OPERATIONAL_LEADER' && !!r.scopeId && (r.scope === 'ACTIVITY' ? can.isProgramLeader : can.ledProgramIds.includes(r.scopeId))))

  return (
    <>
      <section className={styles.panel} aria-labelledby="scopes">
        <h2 id="scopes" className={page.sectionTitle}>Responsabilidades por ámbito</h2>
        <p className={styles.muted}>Los permisos se conceden por recurso y se evalúan en cada acción. Voluntario es la capacidad automática de toda cuenta activa.</p>
        <div className={page.stats}>
          <div className={page.statInset}><span className={page.statLabel}>ADMIN · Global</span><span className={page.pname}>Gestión institucional completa</span><span className={page.statNote}>Nueva cuenta ADMIN: doble autorización.</span></div>
          <div className={page.statInset}><span className={page.statLabel}>Líder de programa · Programa</span><span className={page.pname}>Gestiona programas asignados</span><span className={page.statNote}>Solo delega liderazgo operativo de su ámbito.</span></div>
          <div className={page.statInset}><span className={page.statLabel}>Líder operativo · Actividad</span><span className={page.pname}>Opera una actividad autorizada</span><span className={page.statNote}>No gestiona programas ni usuarios.</span></div>
        </div>
      </section>

      <section className={styles.panel} aria-labelledby="assign">
        <h2 id="assign" className={page.sectionTitle}>Asignar responsabilidad</h2>
        <AssignForm
          token={token}
          can={can}
          users={users.items.filter((u) => u.accountStatus === 'ACTIVE')}
          programs={can.isAdmin ? programs.items : programs.items.filter((p) => can.ledProgramIds.includes(p.id))}
          onAssign={(body) => run(() => consoleApi.roles.create(token, body), 'Rol asignado.', reload)}
        />
      </section>
      <Feedback message={message} />

      <div className={page.filters} role="search" aria-label="Filtrar asignaciones">
        <label className={page.filterField}>
          Rol
          <select className={styles.select} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={page.filterField}>
          Estado
          <select className={styles.select} value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
            <option value="active">Vigentes</option>
            <option value="revoked">Revocadas</option>
            <option value="all">Todas</option>
          </select>
        </label>
      </div>

      <section className={styles.panel} aria-labelledby="role-records">
        <h2 id="role-records" className={page.sectionTitle}>Registros de asignaciones</h2>
        {shown.length === 0 ? (
          <p className={styles.muted}>{roles.items.length === 0 ? 'Todavía no hay asignaciones.' : 'Ninguna asignación coincide con los filtros.'}</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Responsabilidad</th>
                <th>Recurso</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td><strong>{userName(r.userId)}</strong></td>
                  <td>{roleLabels[r.role] ?? r.role}</td>
                  <td>{r.scope === 'GLOBAL' ? (r.role === 'ADMIN' ? 'Global' : 'Sin programa asignado') : r.scope === 'ACTIVITY' ? activityName(r.scopeId) : programName(r.scopeId)}</td>
                  <td>{assignmentState(r)}</td>
                  <td>
                    {canRevoke(r) && (
                      <ConfirmButton
                        label="Revocar"
                        confirmLabel="Confirmar revocación"
                        onConfirm={() => run(() => consoleApi.roles.revoke(token, r.id), 'Rol revocado.', reload)}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={page.rules} aria-label="Reglas de gestión">
        <h2 className={styles.subheading}>Reglas de gestión</h2>
        <p className={styles.muted}>ADMIN requiere doble aprobación de dos administradores distintos entre sí y del beneficiario. El líder de programa solo delega líderes operativos en su ámbito. La revocación es inmediata y auditada.</p>
      </section>
    </>
  )
}

function assignmentState(r: RoleAssignment): string {
  if (r.revokedAt) return 'Revocado'
  if (!r.validUntil) return 'Vigente'
  const until = new Date(r.validUntil)
  const date = until.toLocaleDateString('es-BO')
  return until < new Date() ? `Vencido el ${date}` : `Vigente hasta el ${date}`
}

interface AssignFormProps {
  token: string
  can: Capabilities
  users: UserSummary[]
  programs: Program[]
  onAssign: (body: NewRoleAssignment) => Promise<void>
}

function AssignForm({ token, can, users, programs, onAssign }: AssignFormProps) {
  const roleOptions = useMemo(
    () => (can.isAdmin ? (['PROGRAM_LEADER', 'OPERATIONAL_LEADER'] as const) : (['OPERATIONAL_LEADER'] as const)),
    [can.isAdmin],
  )
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState<NewRoleAssignment['role']>(roleOptions[0])
  const [programId, setProgramId] = useState('')
  const [until, setUntil] = useState('')
  const [activityId, setActivityId] = useState('')
  const [activities, setActivities] = useState<{ id: string; title: string }[]>([])

  // El líder operativo se delega sobre una actividad concreta del programa, no sobre el programa entero.
  const needsActivity = role === 'OPERATIONAL_LEADER'
  useEffect(() => {
    setActivityId('')
    if (!needsActivity || !programId) {
      setActivities([])
      return
    }
    let active = true
    planningApi.activities
      .list(token, { programId })
      .then((page) => active && setActivities(page.items.filter((a) => a.canManage && a.status !== 'FINISHED' && a.status !== 'CANCELLED').map((a) => ({ id: a.id, title: a.title }))))
      .catch(() => active && setActivities([]))
    return () => {
      active = false
    }
  }, [needsActivity, programId, token])

  const allowNoProgram = can.isAdmin && role === 'PROGRAM_LEADER'
  const today = new Date().toISOString().slice(0, 10)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await onAssign({
      userId,
      role,
      scope: needsActivity ? 'ACTIVITY' : programId ? 'PROGRAM' : 'GLOBAL',
      scopeId: needsActivity ? activityId : programId || null,
      // La vigencia cubre el día elegido completo.
      validUntil: until ? new Date(`${until}T23:59:59`).toISOString() : null,
    })
  }

  return (
    <form className={styles.formRow} onSubmit={submit} aria-label="Asignar rol">
      <Field label="Persona">
        {(id) => (
          <select id={id} className={styles.select} value={userId} onChange={(e) => setUserId(e.target.value)} required>
            <option value="">Elige una persona</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.firstName} {u.lastName} · {u.email}</option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Rol">
        {(id) => (
          <select id={id} className={styles.select} value={role} onChange={(e) => setRole(e.target.value as NewRoleAssignment['role'])}>
            {roleOptions.map((r) => (
              <option key={r} value={r}>{roleLabels[r]}</option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Programa">
        {(id) => (
          <select id={id} className={styles.select} value={programId} onChange={(e) => setProgramId(e.target.value)} required={!allowNoProgram}>
            <option value="">{allowNoProgram ? 'Sin programa por ahora' : 'Elige un programa'}</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
      </Field>
      {needsActivity && (
        <Field label="Actividad">
          {(id) => (
            <select id={id} className={styles.select} value={activityId} onChange={(e) => setActivityId(e.target.value)} required>
              <option value="">{programId ? (activities.length ? 'Elige una actividad' : 'Sin actividades disponibles') : 'Elige primero un programa'}</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>{a.title}</option>
              ))}
            </select>
          )}
        </Field>
      )}
      <Field label="Vigente hasta (opcional)">
        {(id) => <input id={id} type="date" className={styles.select} min={today} value={until} onChange={(e) => setUntil(e.target.value)} />}
      </Field>
      <Button type="submit" variant="primary" disabled={!userId || (!allowNoProgram && !programId) || (needsActivity && !activityId)}>
        Asignar
      </Button>
    </form>
  )
}
