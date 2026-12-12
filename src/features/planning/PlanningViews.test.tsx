import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LandingPage } from '../landing/LandingPage'
import { PublicActivitiesPage } from '../landing/PublicPages'
import { ActivityCalendar } from './ActivityCalendar'
import { ActivityDetailView } from './ActivityDetailView'
import type { CatalogActivity } from './api'

const page = (items: unknown[]) => ({ items, meta: { page: 1, pageSize: 200, totalCount: items.length, totalPages: 1 } })
const noParticipation = { groups: [], allowMultipleGroups: false, latitude: null, longitude: null, geofenceRadiusM: null, allowSelfCheckin: false, checkinToleranceMin: 0 }

const activity = (over: Partial<CatalogActivity> = {}): CatalogActivity =>
  ({
    id: 'a1',
    programId: 'p1',
    programName: 'Comunitario',
    periodId: 'per1',
    status: 'PUBLISHED',
    title: 'Colecta',
    description: 'Recolección de víveres',
    modality: 'IN_PERSON',
    location: 'Campus Santa Cruz',
    startsAt: '2026-12-20T13:00:00Z',
    endsAt: '2026-12-20T15:00:00Z',
    requiresRegistration: false,
    capacity: null,
    expectedHours: 2,
    participationConditions: null,
    participation: noParticipation,
    groupLabel: null,
    ...over,
  }) as CatalogActivity

describe('ActivityCalendar (HU-M2-08)', () => {
  it('ubica cada actividad en su día en hora de Bolivia y abre su detalle', () => {
    const onOpen = vi.fn()
    // 02:30 UTC del 21 es todavía el 20 a las 22:30 en Bolivia.
    render(
      <ActivityCalendar
        items={[
          { id: 'late', title: 'Vigilia', startsAt: '2026-12-21T02:30:00Z', status: 'PUBLISHED' },
          { id: 'live', title: 'Colecta', startsAt: '2026-12-20T13:00:00Z', status: 'IN_PROGRESS' },
        ]}
        onOpen={onOpen}
      />,
    )

    expect(screen.getByText('Diciembre de 2026')).toBeInTheDocument()
    const day20 = screen.getAllByRole('gridcell').find((cell) => cell.textContent?.startsWith('20'))!
    const events = within(day20).getAllByRole('button').map((b) => b.textContent)
    expect(events).toEqual(['09:00 a. m. Colecta', '10:30 p. m. Vigilia'])

    fireEvent.click(within(day20).getByTitle('Vigilia'))
    expect(onOpen).toHaveBeenCalledWith('late')
  })

  it('navega entre meses', () => {
    render(<ActivityCalendar items={[{ id: 'a', title: 'Misa', startsAt: '2026-12-08T14:00:00Z', status: 'PUBLISHED' }]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    expect(screen.getByText('Enero de 2027')).toBeInTheDocument()
    expect(screen.queryByTitle('Misa')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }))
    expect(screen.getByText('Noviembre de 2026')).toBeInTheDocument()
  })
})

describe('ActivityDetailView (HU-M2-05, HU-M2-08)', () => {
  const view = (a: CatalogActivity, props: Partial<Parameters<typeof ActivityDetailView>[0]> = {}) =>
    render(<ActivityDetailView activity={a} periodLabel="2026-II" mine={[]} onChanged={() => {}} onBack={() => {}} {...props} />)

  it('una actividad SIMPLE no muestra cupos ni inscripción, y los requisitos vacíos dicen "Ninguna"', () => {
    view(activity())
    expect(screen.getByRole('heading', { name: 'Colecta' })).toBeInTheDocument()
    expect(screen.getByText('Comunitario · Presencial')).toBeInTheDocument()
    expect(screen.getByText('Sin inscripción previa')).toBeInTheDocument()
    expect(screen.getByText('No aplica')).toBeInTheDocument()
    expect(screen.getByText('Ninguna')).toBeInTheDocument()
    expect(screen.getByText('2026-II')).toBeInTheDocument()
    expect(screen.getByText('2 h (informativas)')).toBeInTheDocument()
    expect(screen.getByText('No necesitas inscripción previa: llega en el horario indicado.')).toBeInTheDocument()
    expect(screen.queryByText('Multi-registro')).toBeNull()
  })

  it('con grupos muestra disponibilidad por grupo y el multi-registro; sin sesión invita a iniciarla', () => {
    const onLogin = vi.fn()
    const groups = [{ id: 'g1', name: 'Mañana', startsAt: '2026-12-20T13:00:00Z', endsAt: '2026-12-20T14:00:00Z', capacity: 5, enrolledCount: 1 }]
    view(activity({ requiresRegistration: true, participation: { ...noParticipation, groups, allowMultipleGroups: true }, participationConditions: 'Traer gorra' } as Partial<CatalogActivity>), { onLogin })

    expect(screen.getByText('Con inscripción previa')).toBeInTheDocument()
    expect(screen.getByText('Disponibilidad por grupo')).toBeInTheDocument()
    expect(screen.getByText('Habilitado')).toBeInTheDocument()
    expect(screen.getByText('Traer gorra')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    expect(onLogin).toHaveBeenCalled()
  })

  it('una actividad cancelada solo se consulta, y la virtual no muestra lugar', () => {
    view(activity({ status: 'CANCELLED', modality: 'VIRTUAL', programName: null, groupLabel: 'Navidad' }))
    expect(screen.getByText('Cancelada')).toBeInTheDocument()
    expect(screen.getByText('Actividad libre · Navidad · Virtual')).toBeInTheDocument()
    expect(screen.getByText('Actividad virtual')).toBeInTheDocument()
    expect(screen.getByText('Actividad cancelada: solo consulta.')).toBeInTheDocument()
  })
})

describe('LandingPage · catálogo público sin sesión (HU-M2-08)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    window.history.pushState({}, '', '/')
  })

  it('muestra actividades y programas publicados sin enviar token y lleva al registro', async () => {
    const program = { id: 'p1', name: 'Comunitario', description: null, status: 'ACTIVE', imagePresent: false }
    const fetchMock = vi.fn(async (url: string) => {
      const u = String(url)
      if (u.includes('/catalog/activities')) return new Response(JSON.stringify(page([activity()])))
      if (u.includes('/catalog/programs')) return new Response(JSON.stringify(page([program])))
      if (u.includes('/catalog/periods')) return new Response(JSON.stringify([]))
      return new Response(JSON.stringify(page([])))
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<LandingPage />)
    expect((await screen.findAllByText('Comunitario')).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Tu tiempo puede transformar vidas.' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Encuentra tu próxima actividad' })).toBeInTheDocument()
    cleanup()

    // El listado público (Figma · NUEVO PÚBLICO 04) muestra las actividades publicadas sin sesión.
    render(<PublicActivitiesPage />)
    expect(await screen.findByText('Colecta')).toBeInTheDocument()
    for (const [, init] of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect(new Headers(init?.headers).has('Authorization')).toBe(false)
    }

    fireEvent.click(screen.getByRole('button', { name: 'Registrarse' }))
    expect(window.location.pathname).toBe('/registro')
  })
})
