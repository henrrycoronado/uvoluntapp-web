import type { ReactNode } from 'react'
import { navigate } from '../../app/navigation'
import { Button } from '../../shared/ui'
import styles from './landing.module.css'

/** Cabecera y pie de las páginas públicas (Figma · Encabezado público y Pie de sitio público). */
export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.brand} onClick={() => navigate('/')} aria-label="U-VOLUNTAPP, inicio">
          <img src="/brand/logo-small.svg" alt="" width={43} height={51} />
          <span>U-VOLUNTAPP</span>
        </button>
        <div className={styles.headerActions}>
          <Button variant="secondary" size="lg" className={styles.headerButton} onClick={() => navigate('/registro')}>Registrarse</Button>
          <Button variant="primary" size="lg" className={styles.headerButton} onClick={() => navigate('/acceso')}>Iniciar sesión</Button>
        </div>
      </header>
      <main className={styles.content}>{children}</main>
      <footer className={styles.footer}>
        <div>
          <p className={styles.footerBrand}>U-VOLUNTAPP</p>
          <p className={styles.footerText}>Pastoral Universitaria · UCB Santa Cruz</p>
        </div>
        <p className={styles.footerText}>Programas y actividades de voluntariado social universitario.</p>
      </footer>
    </div>
  )
}

/** "← Volver" de las páginas públicas internas. */
export function BackLink({ to = '/', label = 'Volver' }: { to?: string; label?: string }) {
  return (
    <button type="button" className={styles.back} onClick={() => navigate(to)}>
      ← {label}
    </button>
  )
}
