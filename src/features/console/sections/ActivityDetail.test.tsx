import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Capabilities } from '../../../shared/session/capabilities'
import type { Activity, PlanningProgram } from '../../planning/api'
import { ActivityDetail } from './ActivityDetail'
import { TeamSection } from './TeamSection'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const page = (items: unknown[]) => ({ items, pagination: { page: 1, pageSize: 100, totalCount: items.length, totalPages: 1 } })
type Call = { url: string; method: string; body: unknown }
const calls = (mock: ReturnType<typeof vi.fn>): Call[] =>
  mock.mock.calls.map(([url, init]) => {
    const i = init as RequestInit | undefined
    return { url: String(url), method: i?.method ?? 'GET', body: i?.body ? JSON.parse(i.body as string) : undefined }
  })

const admin: Capabilities = { isAdmin: true, isProgramLeader: false, isOperationalLeader: false, ledProgramIds: [], canOpenConsole: true }
const leader: Capabilities = { isAdmin: false, isProgramLeader: true, isOperationalLeader: false, ledProgramIds: ['p1'], canOpenConsole: true }
const noParticipation = { groups: [], allowMultipleGroups: false, latitude: null, longitude: null, geofenceRadiusM: null, allowSelfCheckin: false, checkinToleranceMin: 0 }
const period = { id: 'per1', label: '2026-II', status: 'ACTIVE', startDate: '2026-08-01T00:00:00Z' }

const activity = (over: Partial<Activity> = {}): Activity =>
  ({
    id: 'a1',
    programId: 'p1',
    programName: 'Comunitario',
    periodId: 'per1',
    status: 'DRAFT',
    title: 'Colecta',
    description: null,
    modality: 'IN_PERSON',
    location: 'Aula 1',
    meetingUrl: null,
    startsAt: '2026-12-20T13:00:00Z',
    endsAt: '2026-12-20T15:00:00Z',
    requiresRegistration: false,
    capacity: null,
    expectedHours: null,
    participationConditions: null,
    participation: noParticipation,
    groupLabel: null,
    imageUrl: null,
    createdAt: '2026-12-01T00:00:00Z',
    canManage: true,
    ...over,
  }) as Activity

const team = [
  { assignmentId: 't1', userId: 'lp', fullName: 'Lía Programa', email: 'lia@ucb.edu.bo', role: 'PROGRAM_LEADER', scope: 'PROGRAM', scopeId: 'p1', grantedBy: 'adm' },
  { assignmentId: 't2', userId: 'lp2', fullName: 'Leo Programa', email: 'leo@ucb.edu.bo', role: 'PROGRAM_LEADER', scope: 'PROGRAM', scopeId: 'p1', validUntil: '2027-01-31T00:00:00Z' },
  { assignmentId: 't3', userId: 'op', fullName: 'Omar Operativo', email: 'omar@ucb.edu.bo', role: 'OPERATIONAL_LEADER', scope: 'ACTIVITY', scopeId: 'a9', activityTitle: 'Vigilia' },
]

function stub(handler: (url: string, method: string) => Response | undefined = () => undefined) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const u = String(url)
    const method = init?.method ?? 'GET'
    const custom = handler(u, method)
    if (custom) return custom
    if (u.endsWith('/reschedules') && method === 'GET') return json([])
    if (u.includes('/team')) return json(team)
    if (u.includes('/users'))
      return json(
        page([
          { id: 'adm', email: 'adm@ucb.edu.bo', firstName: 'Ada', lastName: 'Admin', accountStatus: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' },
          { id: 'lp', email: 'lia@ucb.edu.bo', firstName: 'Lía', lastName: 'Programa', accountStatus: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' },
          { id: 'eva', email: 'eva@ucb.edu.bo', firstName: 'Eva', lastName: 'Mora', accountStatus: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' },
          { id: 'off', email: 'off@ucb.edu.bo', firstName: 'Sin', lastName: 'Cuenta', accountStatus: 'SUSPENDED', createdAt: '2026-01-01T00:00:00Z' },
        ]),
      )
    if (u.includes('/role-assignments')) return json(page([]))
    return json({})
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const renderDetail = (a: Activity, can: Capabilities = leader, onChanged = vi.fn(), onRemoved = vi.fn()) =>
  render(<ActivityDetail token="t" activity={a} can={can} programs={[]} periods={[period] as never} onChanged={onChanged} onRemoved={onRemoved} />)

describe('ActivityDetail · transiciones (HU-M2-06)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('un borrador se publica con doble confirmación y se descarta', async () => {
    const fetchMock = stub()
    const onChanged = vi.fn()
    const onRemoved = vi.fn()
    renderDetail(activity(), leader, onChanged, onRemoved)

    expect(screen.getByText('Borrador')).toBeInTheDocument()
    expect(screen.getByText('Comunitario · Periodo 2026-II')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Finalizar' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Reprogramar' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar publicación' }))
    expect(await screen.findByText('Actividad publicada: ya aparece en el catálogo.')).toBeInTheDocument()
    expect(onChanged).toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Descartar borrador' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar descarte' }))
    await waitFor(() => expect(onRemoved).toHaveBeenCalled())
    expect(calls(fetchMock).find((c) => c.url.endsWith('/activities/a1/discard'))?.method).toBe('DELETE')
  })

  it('cancelar exige motivo', async () => {
    const fetchMock = stub()
    renderDetail(activity({ status: 'PUBLISHED' }))

    expect(screen.getByRole('button', { name: 'Cancelar actividad' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Motivo para cancelar actividad'), { target: { value: 'Lluvia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar actividad' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cancelación' }))

    expect(await screen.findByText('Actividad cancelada.')).toBeInTheDocument()
    expect(calls(fetchMock).find((c) => c.url.endsWith('/cancel'))?.body).toEqual({ reason: 'Lluvia' })
  })

  it('en ejecución solo se finaliza; finalizada o cancelada no se edita', async () => {
    stub()
    const { unmount } = renderDetail(activity({ status: 'IN_PROGRESS' }))
    expect(screen.getByRole('button', { name: 'Finalizar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publicar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cancelar actividad' })).toBeNull()
    unmount()

    renderDetail(activity({ status: 'CANCELLED', cancellationReason: 'Sin sede' }))
    expect(screen.getByText('Sin sede')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Subir Imagen/ })).toBeNull()
  })

  it('con grupos el registro previo indica cupo por grupo (HU-M2-05)', () => {
    stub()
    const groups = [{ id: 'g1', name: 'Mañana', startsAt: '2026-12-20T13:00:00Z', endsAt: '2026-12-20T14:00:00Z', capacity: 5 }]
    renderDetail(activity({ status: 'PUBLISHED', requiresRegistration: true, participation: { ...noParticipation, groups } } as Partial<Activity>))
    expect(screen.getByText('Sí · cupo por grupo (1 turno)')).toBeInTheDocument()
  })

  it('quien no gestiona solo consulta', () => {
    stub()
    renderDetail(activity({ canManage: false, status: 'PUBLISHED' }))
    expect(screen.getByText('Solo consulta: la gestionan un ADMIN y los líderes responsables.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Reprogramar' })).toBeNull()
  })

  it('un rechazo del servidor se explica sin cambiar el estado', async () => {
    stub((url) => (url.endsWith('/publish') ? json({ type: 'about:blank', title: 'Regla', status: 422, detail: 'Solo se publican actividades de un programa activo.' }, 422) : undefined))
    const onChanged = vi.fn()
    renderDetail(activity(), leader, onChanged)

    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar publicación' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Solo se publican actividades de un programa activo.'))
    expect(onChanged).not.toHaveBeenCalled()
  })
})

describe('ActivityDetail · reprogramación (HU-M2-07, HU-M2-10)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('revisa conflictos, los muestra y reprograma con motivo', async () => {
    const warning = { type: 'LOCATION_OVERLAP', conflictingActivityId: 'x', conflictingActivityTitle: 'Misa', message: 'El lugar "Aula 1" ya está ocupado por "Misa" el 20/12/2026 10:00 a 11:00 (hora de Bolivia).' }
    const fetchMock = stub((url, method) => {
      if (url.endsWith('/check-conflicts')) return json({ hasConflicts: true, conflicts: [warning] })
      if (url.endsWith('/reschedules') && method === 'POST') return json({ activity: activity({ status: 'PUBLISHED' }), conflicts: [warning] })
      return undefined
    })
    const onChanged = vi.fn()
    renderDetail(activity({ status: 'PUBLISHED' }), leader, onChanged)

    const group = screen.getByRole('group', { name: 'Reprogramar' })
    const review = within(group).getByRole('button', { name: 'Revisar conflictos' })
    expect(review).toBeDisabled()
    fireEvent.change(within(group).getByLabelText('Nuevo inicio'), { target: { value: '2026-12-21T09:00' } })
    fireEvent.change(within(group).getByLabelText('Nuevo fin'), { target: { value: '2026-12-21T08:00' } })
    expect(within(group).getByText('El fin debe ser posterior al inicio.')).toBeInTheDocument()
    fireEvent.change(within(group).getByLabelText('Nuevo fin'), { target: { value: '2026-12-21T11:00' } })
    fireEvent.click(within(group).getByRole('button', { name: 'Revisar conflictos' }))

    expect(await within(group).findByText(warning.message)).toBeInTheDocument()
    const check = calls(fetchMock).find((c) => c.url.endsWith('/check-conflicts'))
    // 09:00 en Bolivia son las 13:00 UTC.
    expect(check?.body).toMatchObject({ activityId: 'a1', startsAt: '2026-12-21T13:00:00.000Z', endsAt: '2026-12-21T15:00:00.000Z' })

    const confirm = () => within(group).getByRole('button', { name: 'Reprogramar' })
    expect(confirm()).toBeDisabled()
    fireEvent.change(within(group).getByLabelText('Motivo de la reprogramación'), { target: { value: ' Lluvia ' } })
    fireEvent.click(confirm())
    fireEvent.click(within(group).getByRole('button', { name: 'Reprogramar de todos modos' }))

    expect(await screen.findByText('Actividad reprogramada.')).toBeInTheDocument()
    expect(calls(fetchMock).find((c) => c.url.endsWith('/reschedules') && c.method === 'POST')?.body).toEqual({
      reason: 'Lluvia',
      newStartsAt: '2026-12-21T13:00:00.000Z',
      newEndsAt: '2026-12-21T15:00:00.000Z',
    })
    expect(onChanged).toHaveBeenCalled()
  })

  it('muestra el historial con horario anterior, nuevo y motivo', async () => {
    const history = [{ id: 'h1', activityId: 'a1', reason: 'Cambio de sede', previousStartsAt: '2026-12-19T13:00:00Z', previousEndsAt: '2026-12-19T15:00:00Z', newStartsAt: '2026-12-20T13:00:00Z', newEndsAt: '2026-12-20T15:00:00Z', rescheduledBy: 'lp', createdAt: '2026-12-10T12:00:00Z' }]
    stub((url, method) => (url.endsWith('/reschedules') && method === 'GET' ? json(history) : undefined))
    renderDetail(activity({ status: 'PUBLISHED' }))

    expect(await screen.findByText('Historial de reprogramaciones')).toBeInTheDocument()
    expect(screen.getByText('Cambio de sede')).toBeInTheDocument()
  })
})

describe('Equipo y delegaciones (HU-M2-12)', () => {
  afterEach(() => vi.unstubAllGlobals())

  const programs = [
    { id: 'p1', name: 'Comunitario', status: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z', canManage: true },
    { id: 'p2', name: 'Liturgia', status: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z', canManage: false },
  ] as PlanningProgram[]

  it('el líder ve líderes de programa y delegaciones; solo revoca delegaciones y no suma líderes', async () => {
    stub((url) => (url.includes('/programs?') || url.endsWith('/programs') ? json(page(programs)) : undefined))
    render(<TeamSection token="t" can={leader} access="edit" />)

    fireEvent.change(await screen.findByLabelText('Programa'), { target: { value: 'p1' } })
    expect(await screen.findByText('Lía Programa')).toBeInTheDocument()
    expect(screen.getByText('Leo Programa')).toBeInTheDocument()
    expect(screen.getByText('Sin vencimiento')).toBeInTheDocument()
    expect(screen.getByText('Ada Admin')).toBeInTheDocument()
    expect(screen.getByText('Omar Operativo · Vigilia')).toBeInTheDocument()
    // Solo la delegación operativa se revoca; los líderes de programa los gestiona el ADMIN.
    expect(screen.getAllByRole('button', { name: 'Revocar' })).toHaveLength(1)
    expect(screen.queryByRole('form', { name: 'Sumar líder de programa' })).toBeNull()
    expect(screen.getByText(/Los líderes operativos se delegan en cada actividad/)).toBeInTheDocument()
  })

  it('el ADMIN suma un líder de programa', async () => {
    const fetchMock = stub((url) => (url.includes('/programs?') || url.endsWith('/programs') ? json(page(programs)) : undefined))
    render(<TeamSection token="t" can={admin} access="edit" />)

    fireEvent.change(await screen.findByLabelText('Programa'), { target: { value: 'p1' } })
    const form = await screen.findByRole('form', { name: 'Sumar líder de programa' })
    const select = within(form).getByLabelText('Persona')
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Elige una persona', 'Ada Admin · adm@ucb.edu.bo', 'Eva Mora · eva@ucb.edu.bo'])
    expect(screen.getAllByRole('button', { name: 'Revocar' })).toHaveLength(3)
    fireEvent.change(select, { target: { value: 'eva' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Sumar líder de programa' }))

    expect(await screen.findByText('Líder de programa sumado al programa.')).toBeInTheDocument()
    expect(calls(fetchMock).find((c) => c.url.endsWith('/role-assignments') && c.method === 'POST')?.body).toEqual({ userId: 'eva', role: 'PROGRAM_LEADER', scope: 'PROGRAM', scopeId: 'p1' })
  })

  it('en un programa ajeno solo consulta', async () => {
    stub((url) => (url.includes('/programs?') || url.endsWith('/programs') ? json(page(programs)) : undefined))
    render(<TeamSection token="t" can={leader} access="edit" />)

    fireEvent.change(await screen.findByLabelText('Programa'), { target: { value: 'p2' } })
    expect(await screen.findByText('Solo consulta: el equipo lo gestionan un ADMIN y los líderes de este programa.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Revocar' })).toBeNull()
    expect(screen.queryByRole('form', { name: 'Sumar al equipo' })).toBeNull()
  })

  it('en una actividad del programa se delega como líder operativo a una cuenta activa', async () => {
    const fetchMock = stub()
    renderDetail(activity({ status: 'PUBLISHED' }))

    const group = await screen.findByRole('group', { name: 'Líderes operativos delegados' })
    expect(within(group).getByText(/Nadie delegado todavía/)).toBeInTheDocument()
    const select = within(group).getByLabelText('Persona a delegar')
    // Ni los líderes del programa ni las cuentas suspendidas son candidatos.
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Elige una persona activa', 'Ada Admin · adm@ucb.edu.bo', 'Eva Mora · eva@ucb.edu.bo'])
    fireEvent.change(select, { target: { value: 'eva' } })
    fireEvent.click(within(group).getByRole('button', { name: 'Delegar' }))

    expect(await within(group).findByText('Líder operativo delegado.')).toBeInTheDocument()
    expect(calls(fetchMock).find((c) => c.url.endsWith('/role-assignments') && c.method === 'POST')?.body).toEqual({ userId: 'eva', role: 'OPERATIONAL_LEADER', scope: 'ACTIVITY', scopeId: 'a1' })
  })

  it('en una actividad libre el ADMIN asigna un líder responsable', async () => {
    const fetchMock = stub()
    renderDetail(activity({ programId: null, programName: null, groupLabel: 'Navidad', status: 'PUBLISHED' }), admin)

    expect(screen.getByText('Actividad libre · Navidad · Periodo 2026-II')).toBeInTheDocument()
    const group = await screen.findByRole('group', { name: 'Líderes responsables' })
    fireEvent.change(within(group).getByLabelText('Asignar líder de programa'), { target: { value: 'adm' } })
    fireEvent.click(within(group).getByRole('button', { name: 'Asignar' }))

    expect(await within(group).findByText('Líder asignado a la actividad.')).toBeInTheDocument()
    expect(calls(fetchMock).find((c) => c.method === 'POST')?.body).toEqual({ userId: 'adm', role: 'PROGRAM_LEADER', scope: 'ACTIVITY', scopeId: 'a1' })
  })
})
