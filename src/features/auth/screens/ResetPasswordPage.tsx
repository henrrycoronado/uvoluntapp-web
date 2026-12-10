import { type FormEvent, useState } from 'react'
import { navigate } from '../../../app/navigation'
import { ApiError } from '../../../shared/api/http'
import { Button, TextField } from '../../../shared/ui'
import { AuthLayout } from '../AuthLayout'
import { CodeBoxes } from '../CodeBoxes'
import { ResendCode } from '../ResendCode'
import { authApi } from '../api'
import styles from '../auth.module.css'
import { commonMessage } from '../messages'
import { clearSession } from '../session'
import { useFieldErrors } from '../useFieldErrors'
import { LIMITS, PASSWORD_MIN, codeError, confirmError, emailError, passwordError } from '../validation'

type Message = { kind: 'ok' | 'error'; text: string }

function failureMessage(caught: unknown): string {
  if (caught instanceof ApiError && caught.status === 422) return 'El código es incorrecto, venció o ya se usó. Revisa tu correo o pide otro.'
  if (caught instanceof ApiError && caught.status === 429) return 'Hiciste demasiados intentos. Pide un código nuevo y vuelve a intentarlo.'
  return commonMessage(caught)
}

/** Recuperación de contraseña con el código OTP que llega al correo (HU-M1-09). */
export function ResetPasswordPage() {
  const fromRequest = new URLSearchParams(window.location.search).get('correo') ?? ''
  const [form, setForm] = useState({ email: fromRequest, code: '', password: '', confirm: '' })
  const [done, setDone] = useState(false)
  const [message, setMessage] = useState<Message | null>(
    fromRequest ? { kind: 'ok', text: 'Si existe una cuenta con ese correo, te enviamos un código de seis dígitos. Vence en 10 minutos y sirve una sola vez.' } : null,
  )
  const [submitting, setSubmitting] = useState(false)
  const fields = useFieldErrors({
    email: () => emailError(form.email),
    password: () => passwordError(form.password),
    confirm: () => confirmError(form.password, form.confirm),
  })

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    if (!fields.submit(event.currentTarget)) return
    if (codeError(form.code)) {
      setMessage({ kind: 'error', text: 'Escribe los 6 dígitos del código.' })
      return
    }
    setSubmitting(true)
    try {
      await authApi.resetPassword(form.email.trim(), form.code, form.password)
      // El servidor cerró todas las sesiones de la cuenta.
      clearSession()
      setDone(true)
    } catch (caught) {
      setMessage({ kind: 'error', text: failureMessage(caught) })
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <AuthLayout title="Contraseña actualizada">
        <p className={styles.success} role="status">
          Ya puedes entrar con tu contraseña nueva. Por seguridad cerramos las sesiones abiertas en otros dispositivos.
        </p>
        <Button variant="primary" onClick={() => navigate('/acceso')}>Iniciar sesión</Button>
      </AuthLayout>
    )
  }

  const bind = (name: 'email' | 'password' | 'confirm') => ({
    name,
    value: form[name],
    error: fields.error(name),
    onBlur: fields.blur(name),
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
  })

  return (
    <AuthLayout
      variant="register"
      eyebrow="Recuperar acceso"
      title="Crea una contraseña nueva"
      description="Escribe el código que te enviamos por correo y elige una contraseña que no uses en otros sitios."
    >
      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'} className={message.kind === 'error' ? styles.alert : styles.success}>
          {message.text}
        </p>
      )}
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <TextField label="Correo" maxLength={LIMITS.email} type="email" inputMode="email" autoComplete="username" required {...bind('email')} />
        <p className={styles.codeLabel}>Código de recuperación</p>
        <CodeBoxes label="Código de recuperación" value={form.code} onChange={(code) => setForm((current) => ({ ...current, code }))} />
        <p className={styles.help}>El código es de un solo uso y caduca en 10 minutos. No lo compartas.</p>
        <TextField label="Contraseña nueva" maxLength={LIMITS.password} type="password" autoComplete="new-password" hint={`Mínimo ${PASSWORD_MIN} caracteres.`} required {...bind('password')} />
        <TextField label="Repite la contraseña" maxLength={LIMITS.password} type="password" autoComplete="new-password" required {...bind('confirm')} />
        <div className={styles.actions}>
          <Button type="submit" variant="primary" size="lg" disabled={submitting || form.code.length !== 6}>
            {submitting ? 'Guardando…' : 'Guardar contraseña'}
          </Button>
        </div>
      </form>
      {!emailError(form.email) && (
        <ResendCode send={() => authApi.forgotPassword(form.email.trim())} onMessage={setMessage} />
      )}
      <p className={styles.footnote}>
        <button type="button" className={styles.link} onClick={() => navigate('/acceso')}>
          Volver a iniciar sesión
        </button>
      </p>
    </AuthLayout>
  )
}
