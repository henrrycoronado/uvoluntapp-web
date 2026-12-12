import { useState } from 'react'
import { Button, ConfirmButton } from '../../../shared/ui'
import type { Access } from '../access'
import { consoleApi, type UserSummary } from '../api'
import styles from '../console.module.css'
import page from '../programs.module.css'
import detail from '../../planning/detail.module.css'
import { Feedback } from './Feedback'
import { ChangeEmailAction } from './ChangeEmailAction'
import { ReasonAction } from './ReasonAction'
import { useAction } from './useAction'
import { useLoad } from './useLoad'
import { LIMITS } from '../../auth/validation'

const statusLabels: Record<string, string> = {
  ACTIVE: 'Activa',
  PENDING_APPROVAL: 'Pendiente de aprobación',
  PENDING_VERIFICATION: 'Pendiente de verificación',
  SUSPENDED: 'Suspendida',
  REJECTED: 'Rechazada',
  PRE_REGISTERED: 'Prerregistrada',
}

const isInstitutional = (email: string) => email.toLowerCase().endsWith('@ucb.edu.bo')

/** Gestión de usuarios (Figma · CONSOLA 10 y 26): cifras, filtros, tabla y ficha con las acciones de cuenta. */
export function UsersSection({ token, access }: { token: string; access: Access }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState('')
  const [applied, setApplied] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [users, reload] = useLoad(() => consoleApi.users.list(token, applied))
  const { message, run } = useAction()
  const canEdit = access === 'edit'

  const all = users.status === 'ready' ? users.data.items : []
  const shown = all.filter((u) => (!status || u.accountStatus === status) && (!kind || (kind === 'ucb') === isInstitutional(u.email)))
  const open = all.find((u) => u.id === openId)

  if (open) {
    return (
      <div className={detail.stack}>
        <button type="button" className={detail.back} onClick={() => setOpenId(null)}>← Usuarios</button>
        <div>
          <h1 className={styles.heading}>{open.firstName} {open.lastName}</h1>
          <p className={styles.summary}>Ficha y estado de cuenta.</p>
        </div>
        <Feedback message={message} />
        <section className={styles.panel} aria-label="Datos de la cuenta">
          <dl className={detail.facts}>
            <div><dt>Correo</dt><dd>{open.email}</dd></div>
            <div><dt>Tipo de correo</dt><dd>{isInstitutional(open.email) ? 'Institucional' : 'Externo'}</dd></div>
            <div><dt>Estado</dt><dd>{statusLabels[open.accountStatus] ?? open.accountStatus}</dd></div>
            <div><dt>Verificación</dt><dd>{open.verifiedAt ? 'Verificada' : 'Sin verificar'}</dd></div>
          </dl>
          {canEdit && <UserActions token={token} user={open} run={run} reload={reload} />}
        </section>
      </div>
    )
  }

  return (
    <>
      <div>
        <h1 className={styles.heading}>Gestión de usuarios</h1>
        <p className={styles.summary}>Consulta de perfiles, estados de cuenta, suspensión y reactivación con trazabilidad.</p>
      </div>

      <div className={page.stats} role="group" aria-label="Resumen de usuarios">
        <div className={page.stat}><span className={page.statLabel}>Cuentas activas</span><span className={page.statValue}>{all.filter((u) => u.accountStatus === 'ACTIVE').length}</span><span className={page.statNote}>Acceso habilitado</span></div>
        <div className={page.stat}><span className={page.statLabel}>Suspendidas</span><span className={page.statValue}>{all.filter((u) => u.accountStatus === 'SUSPENDED').length}</span><span className={page.statNote}>Sin acceso</span></div>
        <div className={page.stat}><span className={page.statLabel}>Externas</span><span className={page.statValue}>{all.filter((u) => !isInstitutional(u.email)).length}</span><span className={page.statNote}>Con aprobación</span></div>
        <div className={page.stat}><span className={page.statLabel}>Pendientes</span><span className={page.statValue}>{all.filter((u) => u.accountStatus.startsWith('PENDING')).length}</span><span className={page.statNote}>Por revisar</span></div>
      </div>

      <form
        className={page.filters}
        role="search"
        aria-label="Filtrar usuarios"
        onSubmit={(event) => {
          event.preventDefault()
          setApplied(search)
          reload()
        }}
      >
        <label className={page.filterField}>
          Buscar
          <input className={styles.select} maxLength={LIMITS.email} value={search} placeholder="Nombre o correo" onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className={page.filterField}>
          Estado
          <select className={styles.select} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={page.filterField}>
          Tipo de correo
          <select className={styles.select} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Todos</option>
            <option value="ucb">Institucional</option>
            <option value="ext">Externo</option>
          </select>
        </label>
        <Button type="submit">Buscar</Button>
      </form>
      <Feedback message={message} />

      <section className={styles.panel} aria-labelledby="users-records">
        <h2 id="users-records" className={page.sectionTitle}>Registros de usuarios</h2>
        {users.status === 'loading' && <p className={styles.muted}>Cargando usuarios…</p>}
        {users.status === 'error' && <p role="alert" className={styles.alert}>{users.message}</p>}
        {users.status === 'ready' && shown.length === 0 && <p className={styles.muted}>No hay usuarios con ese criterio.</p>}
        {shown.length > 0 && (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Correo</th>
                <th>Estado</th>
                <th>Verificación</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((user) => (
                <tr key={user.id}>
                  <td><strong>{user.firstName} {user.lastName}</strong></td>
                  <td>{user.email}<br /><span className={styles.muted}>{isInstitutional(user.email) ? 'Institucional' : 'Externo'}</span></td>
                  <td>{statusLabels[user.accountStatus] ?? user.accountStatus}</td>
                  <td>{user.verifiedAt ? 'Verificada' : 'Sin verificar'}</td>
                  <td>
                    <button type="button" className={page.manage} onClick={() => setOpenId(user.id)} aria-label={`${canEdit ? 'Gestionar' : 'Consultar'} ${user.email}`}>
                      {canEdit ? 'Gestionar' : 'Consultar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={page.rules} aria-label="Reglas de gestión">
        <h2 className={styles.subheading}>Reglas de gestión</h2>
        <p className={styles.muted}>No se conceden roles por autorregistro. Suspensión y reactivación administrativas auditadas. Siempre se mantienen al menos dos ADMIN activos.</p>
      </section>
    </>
  )
}

function UserActions({ token, user, run, reload }: { token: string; user: UserSummary; run: ReturnType<typeof useAction>['run']; reload: () => void }) {
  return (
    <div className={styles.actions}>
      {(user.accountStatus === 'ACTIVE' || user.accountStatus === 'SUSPENDED') && (
        <ChangeEmailAction
          currentEmail={user.email}
          onConfirm={(newEmail, reason) =>
            run(
              () => consoleApi.users.changeEmail(token, user.id, newEmail, reason),
              'Correo actualizado. La persona debe recuperar su contraseña con el correo nuevo.',
              reload,
            )
          }
        />
      )}
      {user.accountStatus === 'ACTIVE' && (
        <ReasonAction
          label="Dar de baja"
          confirmLabel="Confirmar baja"
          onConfirm={(reason) => run(() => consoleApi.users.suspend(token, user.id, reason), 'Cuenta suspendida.', reload)}
        />
      )}
      {user.accountStatus === 'SUSPENDED' && (
        <ConfirmButton
          label="Reactivar"
          confirmLabel="Confirmar reactivación"
          onConfirm={() => run(() => consoleApi.users.reactivate(token, user.id), 'Cuenta reactivada.', reload)}
        />
      )}
    </div>
  )
}
