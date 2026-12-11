import { type FormEvent, useEffect, useState } from 'react'
import { navigate } from '../../app/navigation'
import { Button } from '../../shared/ui'
import { planningApi, type CatalogProgram, type Period } from '../planning/api'
import { ProgramImage } from '../planning/CatalogExplorer'
import programStyles from '../planning/programs.module.css'
import { PublicLayout } from './PublicLayout'
import styles from './landing.module.css'

const PAGE = 3

/** Portada pública (Figma · NUEVO PÚBLICO 01): mensaje, carrusel de programas y buscador de actividades. */
export function LandingPage() {
  const [programs, setPrograms] = useState<CatalogProgram[] | null>(null)
  const [periods, setPeriods] = useState<Period[]>([])
  const [slide, setSlide] = useState(0)
  const [date, setDate] = useState('')
  const [periodId, setPeriodId] = useState('')
  const [programId, setProgramId] = useState('')

  useEffect(() => {
    planningApi.catalog.programs().then((page) => setPrograms(page.items)).catch(() => setPrograms([]))
    planningApi.periods().then(setPeriods).catch(() => setPeriods([]))
  }, [])

  const pages = programs ? Math.max(1, Math.ceil(programs.length / PAGE)) : 1
  const visible = programs?.slice(slide * PAGE, slide * PAGE + PAGE) ?? []

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (date) params.set('desde', date)
    if (periodId) params.set('periodo', periodId)
    if (programId) params.set('programa', programId)
    const query = params.toString()
    navigate(`/actividades${query ? `?${query}` : ''}`)
  }

  return (
    <PublicLayout>
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>Pastoral Universitaria · UCB Santa Cruz</p>
          <h1 className={styles.title}>Tu tiempo puede transformar vidas.</h1>
          <p className={styles.lead}>Conoce programas, descubre actividades y participa en proyectos de servicio universitario.</p>
          <Button size="lg" className={styles.heroButton} onClick={() => navigate('/actividades')}>Explorar actividades</Button>
          <p className={styles.note}>Puedes explorar sin iniciar sesión.</p>
        </div>
        <img className={styles.heroImage} src="/brand/hero-voluntariado.jpg" alt="Estudiantes voluntarios de la Pastoral cargando cajas de donaciones" />
      </section>

      <section className={styles.block} aria-labelledby="programas">
        <div className={styles.blockHead}>
          <div>
            <h2 id="programas" className={styles.blockTitle}>Programas</h2>
            <p className={styles.blockText}>Explora las comunidades de servicio disponibles.</p>
          </div>
          <button type="button" className={styles.link} onClick={() => navigate('/programas')}>Ver todos →</button>
        </div>
        {programs === null && <p className={styles.blockText}>Cargando programas…</p>}
        {programs?.length === 0 && <p className={styles.blockText}>Aún no hay programas activos.</p>}
        {visible.length > 0 && (
          <ul className={styles.carousel}>
            {visible.map((p) => (
              <li key={p.id}>
                <button type="button" className={programStyles.card} onClick={() => navigate(`/programas?programa=${p.id}`)} aria-label={`Conocer programa ${p.name}`}>
                  <ProgramImage program={p} />
                  <p className={programStyles.eyebrow}>Programa de voluntariado</p>
                  <h3 className={programStyles.cardTitle}>{p.name}</h3>
                  {p.description && <p className={programStyles.cardText}>{p.description}</p>}
                  <span className={programStyles.more}>Conocer programa →</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <div className={styles.carouselControls}>
            <p className={styles.note}>{slide + 1} / {pages}</p>
            <div className={styles.headerActions}>
              <Button variant="secondary" disabled={slide === 0} onClick={() => setSlide((s) => s - 1)}>Anterior</Button>
              <Button variant="secondary" disabled={slide >= pages - 1} onClick={() => setSlide((s) => s + 1)}>Siguiente</Button>
            </div>
          </div>
        )}
      </section>

      <section className={styles.finder} aria-labelledby="buscador">
        <div className={styles.blockHead}>
          <div>
            <h2 id="buscador" className={styles.finderTitle}>Encuentra tu próxima actividad</h2>
            <p className={styles.blockText}>Filtra por fecha, periodo académico y programa.</p>
          </div>
          <span className={styles.publicTag}>Consulta pública</span>
        </div>
        <form className={styles.filters} onSubmit={search}>
          <label className={styles.field}>
            <span>Desde el día</span>
            <input type="date" className={styles.control} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>Periodo académico</span>
            <select className={styles.control} value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
              <option value="">Todos los periodos</option>
              {periods.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Programa</span>
            <select className={styles.control} value={programId} onChange={(e) => setProgramId(e.target.value)}>
              <option value="">Todos los programas</option>
              {programs?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <Button type="submit" size="lg" className={styles.finderButton}>Buscar actividades</Button>
        </form>
        <p className={styles.note}>La búsqueda muestra únicamente actividades públicas. Los filtros se aplican conjuntamente.</p>
      </section>

      <section className={styles.closing}>
        <h2 className={styles.closingTitle}>Consulta oportunidades publicadas</h2>
        <button type="button" className={styles.link} onClick={() => navigate('/actividades')}>Explorar actividades →</button>
      </section>
    </PublicLayout>
  )
}
