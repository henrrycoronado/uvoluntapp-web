import { type FormEvent, useState } from 'react'
import { activeRolesByRank, roleLabels } from '../../shared/session/roles'
import { useTheme } from '../../shared/theme/theme'
import { Button, ImageField, TextField } from '../../shared/ui'
import { logout } from '../auth/logout'
import { describe } from '../console/sections/useAction'
import { profileApi, type ProfileView } from './api'
import { EmailSettings } from './EmailSettings'
import styles from './profile.module.css'
import { LIMITS } from '../auth/validation'

const statusLabels: Record<string, string> = {
  ACTIVE: 'Activa',
  PENDING_APPROVAL: 'Pendiente de aprobación',
  SUSPENDED: 'Suspendida',
  REJECTED: 'Rechazada',
}

const phonePattern = /^\+?[0-9\s-]{7,20}$/

interface ProfileSectionProps {
  token: string
  profile: ProfileView
  onSaved: () => void
}

/** Perfil compartido por el espacio general y la consola: datos, tema y cierre de sesión. */
export function ProfileSection({ token, profile, onSaved }: ProfileSectionProps) {
  const [theme, toggleTheme] = useTheme()
  const [form, setForm] = useState({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone ?? '' })
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const activeRoles = activeRolesByRank(profile.roles)
  const initials = `${profile.firstName.trim().charAt(0)}${profile.lastName.trim().charAt(0)}`.toUpperCase() || 'U'

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setMessage({ kind: 'error', text: 'Nombres y apellidos son obligatorios.' })
      return
    }
    if (form.phone.trim() && !phonePattern.test(form.phone.trim())) {
      setMessage({ kind: 'error', text: 'Escribe un teléfono válido, solo números.' })
      return
    }
    setSaving(true)
    try {
      await profileApi.update(token, { firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone.trim() || null })
      setMessage({ kind: 'ok', text: 'Datos actualizados.' })
      onSaved()
    } catch (caught) {
      setMessage({ kind: 'error', text: describe(caught) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.layout}>
      <div className={styles.stack}>
        <div className={styles.top}>
        <section className={styles.card} aria-labelledby="profile-photo">
          <h2 id="profile-photo" className={styles.title}>Fotografía de perfil</h2>
          <ImageField token={token} path="/me/profile-image" label="Foto de perfil" hasImage={!!profile.imageUrl} canEdit onChanged={onSaved} avatarInitials={initials} />
        </section>
        <section className={styles.card} aria-labelledby="profile-data">
          <h2 id="profile-data" className={styles.title}>Información personal</h2>
          <dl className={styles.facts}>
            <div><dt>Cuenta</dt><dd>{statusLabels[profile.accountStatus] ?? profile.accountStatus}</dd></div>
            <div>
              <dt>Verificación</dt>
              <dd>{profile.verifiedAt ? 'Verificada' : 'Pendiente: un administrador la revisará'}</dd>
            </div>
            <div>
              <dt>Roles</dt>
              <dd>{activeRoles.length === 0 ? 'Voluntario' : ['Voluntario', ...activeRoles.map((r) => roleLabels[r.role] ?? r.role)].join(', ')}</dd>
            </div>
          </dl>
          {message && (
            <p role={message.kind === 'error' ? 'alert' : 'status'} className={message.kind === 'error' ? styles.alert : styles.success}>
              {message.text}
            </p>
          )}
          <form className={styles.form} onSubmit={save} aria-label="Editar mis datos">
            <div className={styles.pair}>
              <TextField label="Nombres" maxLength={LIMITS.personName} autoComplete="given-name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
              <TextField label="Apellidos" maxLength={LIMITS.personName} autoComplete="family-name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
            </div>
            <TextField label="Teléfono" maxLength={LIMITS.phone} type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <p className={styles.hint}>El teléfono debe cumplir el formato y mantenerse único; los permisos dependen del ámbito autorizado.</p>
            <Button type="submit" variant="primary" className={styles.save} disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</Button>
          </form>
        </section>
        </div>
        <EmailSettings token={token} profile={profile} onSaved={onSaved} />
      </div>

      <section className={styles.card} aria-labelledby="profile-preferences">
        <h2 id="profile-preferences" className={styles.title}>Preferencias</h2>
        <div className={styles.themeRow} role="group" aria-label="Tema">
          <button type="button" className={theme === 'dark' ? styles.optionActive : styles.option} aria-pressed={theme === 'dark'} onClick={() => theme !== 'dark' && toggleTheme()}>
            Oscuro
          </button>
          <button type="button" className={theme === 'light' ? styles.optionActive : styles.option} aria-pressed={theme === 'light'} onClick={() => theme !== 'light' && toggleTheme()}>
            Claro
          </button>
        </div>
        <h2 className={styles.title}>Sesión</h2>
        <Button variant="secondary" onClick={() => void logout()}>Cerrar sesión</Button>
      </section>
    </div>
  )
}
