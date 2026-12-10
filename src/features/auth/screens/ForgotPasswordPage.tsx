import { type FormEvent, useState } from 'react'
import { navigate } from '../../../app/navigation'
import { Button, TextField } from '../../../shared/ui'
import { AuthLayout } from '../AuthLayout'
import { authApi } from '../api'
import styles from '../auth.module.css'
import { commonMessage } from '../messages'
import { useFieldErrors } from '../useFieldErrors'
import { LIMITS, emailError } from '../validation'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const fields = useFieldErrors({ email: () => emailError(email) })

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!fields.submit(event.currentTarget)) return
    setSubmitting(true)
    try {
      await authApi.forgotPassword(email.trim())
      navigate(`/restablecer?correo=${encodeURIComponent(email.trim())}`)
    } catch (caught) {
      setError(commonMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      variant="register"
      eyebrow="Recuperar acceso"
      title="¿Olvidaste tu contraseña?"
      description="Indica tu correo y te enviaremos un código de seis dígitos para crear una contraseña nueva."
    >
      {error && <p role="alert" className={styles.alert}>{error}</p>}
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <TextField
          label="Correo electrónico"
          placeholder="nombre@ucb.edu.bo"
          name="email"
          maxLength={LIMITS.email}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          error={fields.error('email')}
          onBlur={fields.blur('email')}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <p className={styles.info}>Para proteger las cuentas, la respuesta de recuperación no confirma públicamente si un correo está registrado.</p>
        <div className={styles.actions}>
          <Button type="submit" variant="primary" size="lg" disabled={submitting}>
            {submitting ? 'Enviando…' : 'Enviar código'}
          </Button>
        </div>
      </form>
      <div className={styles.stackLinks}>
        <button type="button" className={styles.link} onClick={() => navigate('/acceso')}>
          Volver a inicio de sesión
        </button>
        <p className={styles.help}>Solo se enviará un correo al recuperar contraseña y al registrar manualmente.</p>
      </div>
    </AuthLayout>
  )
}
