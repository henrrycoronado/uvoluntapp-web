import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminGrantsSection } from './AdminGrantsSection'
import { ApprovalsSection } from './ApprovalsSection'
import { AuditSection } from './AuditSection'

const page = (items: unknown[]) => ({ items, pagination: { page: 1, pageSize: 100, totalCount: items.length, totalPages: 1 } })
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const calls = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls.map(([url, init]) => ({ url: String(url), init: init as RequestInit | undefined }))

const users = [
  { id: 'me', email: 'yo@ucb.edu.bo', firstName: 'Yo', lastName: 'Admin', accountStatus: 'ACTIVE', createdAt: '2026-11-01T00:00:00Z' },
  { id: 'ana', email: 'ana@ucb.edu.bo', firstName: 'Ana', lastName: 'Paz', accountStatus: 'ACTIVE', createdAt: '2026-11-01T00:00:00Z' },
  { id: 'luis', email: 'luis@gmail.com', firstName: 'Luis', lastName: 'Rojas', accountStatus: 'SUSPENDED', createdAt: '2026-11-01T00:00:00Z' },
]

describe('ApprovalsSection (HU-M1-12)', () => {
  afterEach(() => vi.unstubAllGlobals())

  const request = { id: 'r1', userId: 'u1', email: 'eva@gmail.com', firstName: 'Eva', lastName: 'Mora', phone: '70000000', relationWithPastoral: 'Exalumna', status: 'PENDING_APPROVAL', createdAt: '2026-12-01T00:00:00Z' }

  it('muestra los datos de la solicitud y aprueba con doble confirmación', async () => {
    const fetchMock = vi.fn(async (url: string) => (String(url).endsWith('/approve') ? json({ message: 'ok' }) : json(page([request]))))
    vi.stubGlobal('fetch', fetchMock)

    render(<ApprovalsSection token="t" />)
    expect(await screen.findByText('Eva Mora')).toBeInTheDocument()
    expect(screen.getByText('eva@gmail.com · 70000000')).toBeInTheDocument()
    expect(screen.getByText('Exalumna')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
    expect(calls(fetchMock).some((c) => c.url.endsWith('/approve'))).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar aprobación' }))

    expect(await screen.findByText('Cuenta aprobada.')).toBeInTheDocument()
    expect(calls(fetchMock).find((c) => c.url.endsWith('/accounts/approval-requests/r1/approve'))?.init?.method).toBe('POST')
  })

  it('el rechazo exige motivo y lo envía', async () => {
    const fetchMock = vi.fn(async (url: string) => (String(url).endsWith('/reject') ? json({ message: 'ok' }) : json(page([request]))))
    vi.stubGlobal('fetch', fetchMock)

    render(<ApprovalsSection token="t" />)
    await screen.findByText('Eva Mora')
    expect(screen.getByRole('button', { name: 'Rechazar' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Motivo para rechazar'), { target: { value: '  Sin vínculo  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar rechazo' }))

    expect(await screen.findByText('Solicitud rechazada.')).toBeInTheDocument()
    const reject = calls(fetchMock).find((c) => c.url.endsWith('/reject'))
    expect(JSON.parse(reject?.init?.body as string)).toEqual({ reason: 'Sin vínculo' })
  })

  it('avisa si la solicitud ya fue resuelta por otro ADMIN', async () => {
    const conflict = { type: 'about:blank', title: 'Conflicto', status: 409, detail: 'La solicitud ya fue resuelta.' }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (String(url).endsWith('/approve') ? json(conflict, 409) : json(page([request])))))

    render(<ApprovalsSection token="t" />)
    await screen.findByText('Eva Mora')
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar aprobación' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Conflicto con el estado actual. La solicitud ya fue resuelta.'))
  })

  it('sin solicitudes lo dice', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(page([]))))
    render(<ApprovalsSection token="t" />)
    expect(await screen.findByText('No hay solicitudes pendientes.')).toBeInTheDocument()
  })
})

describe('AdminGrantsSection (HU-M1-11)', () => {
  afterEach(() => vi.unstubAllGlobals())

  const grant = (over: Record<string, unknown>) => ({ id: 'g1', beneficiaryId: 'ana', requestedBy: 'me', status: 'PENDING', approvals: [], createdAt: '2026-12-01T00:00:00Z', ...over })

  function stub(grants: unknown[], extra?: (url: string, init?: RequestInit) => Response | undefined) {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const custom = extra?.(String(url), init)
      if (custom) return custom
      if (String(url).includes('/admin-grants')) return json(page(grants))
      return json(page(users))
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('solo ofrece promover a cuentas activas distintas de la propia y crea la solicitud', async () => {
    const fetchMock = stub([], (url, init) => (url.endsWith('/admin-grants') && init?.method === 'POST' ? json(grant({}), 201) : undefined))

    render(<AdminGrantsSection token="t" selfId="me" />)
    const select = await screen.findByLabelText('Persona a promover')
    const options = within(select).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['Elige una persona activa', 'Ana Paz · ana@ucb.edu.bo'])
    expect(screen.getByRole('button', { name: 'Solicitar promoción' })).toBeDisabled()

    fireEvent.change(select, { target: { value: 'ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar promoción' }))

    expect(await screen.findByText('Solicitud creada. Falta la aprobación de dos administradores.')).toBeInTheDocument()
    const create = calls(fetchMock).find((c) => c.init?.method === 'POST')
    expect(JSON.parse(create?.init?.body as string)).toEqual({ beneficiaryId: 'ana' })
  })

  it('cuenta las aprobaciones y no deja aprobar dos veces al mismo ADMIN', async () => {
    stub([grant({ approvals: [{ adminId: 'me', approvedAt: '2026-12-02T00:00:00Z' }] }), grant({ id: 'g2', beneficiaryId: 'luis', status: 'APPROVED', approvals: [{ adminId: 'me' }, { adminId: 'ana' }] })])

    render(<AdminGrantsSection token="t" selfId="me" />)
    expect(await screen.findByText('1 de 2')).toBeInTheDocument()
    expect(screen.getByText('2 de 2')).toBeInTheDocument()
    expect(screen.getByText('Pendiente')).toBeInTheDocument()
    expect(screen.getByText('Aprobada')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Aprobar' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Rechazar' })).toHaveLength(1)
  })

  it('otro ADMIN registra su aprobación', async () => {
    const fetchMock = stub([grant({ requestedBy: 'ana', approvals: [{ adminId: 'ana', approvedAt: '2026-12-02T00:00:00Z' }] })], (url) =>
      url.endsWith('/approve') ? json(grant({ status: 'APPROVED' })) : undefined,
    )

    render(<AdminGrantsSection token="t" selfId="me" />)
    await screen.findByText('1 de 2')
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar aprobación' }))

    expect(await screen.findByText('Aprobación registrada.')).toBeInTheDocument()
    expect(calls(fetchMock).some((c) => c.url.endsWith('/admin-grants/g1/approve'))).toBe(true)
  })
})

describe('AuditSection (HU-M1-06)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('traduce operación, recurso, responsable y motivo', async () => {
    const events = [
      { id: 'e1', actorId: 'me', action: 'ADMIN_GRANT_REJECTED', entityType: 'ADMIN_GRANT', entityId: 'g1', details: { reason: 'No corresponde' }, createdAt: '2026-12-02T15:00:00Z' },
      { id: 'e2', actorId: null, action: 'FOUNDER_ADMIN_PROVISIONED', entityType: 'USER', entityId: 'me', details: null, createdAt: '2026-12-01T15:00:00Z' },
      { id: 'e3', actorId: 'ana', action: 'ACCOUNT_STATUS_CHANGED', entityType: 'USER', entityId: 'luis', details: { previousStatus: 'ACTIVE', newStatus: 'SUSPENDED' }, createdAt: '2026-12-03T15:00:00Z' },
      { id: 'e4', actorId: 'nadie', action: 'NUEVA_ACCION', entityType: 'OTRO', entityId: 'x', details: { fields: ['phone', 'career'] }, createdAt: '2026-12-04T15:00:00Z' },
    ]
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (String(url).includes('/audit-events') ? json(page(events)) : json(page(users)))))

    render(<AuditSection token="t" />)
    expect(await screen.findByText('Promoción a ADMIN rechazada')).toBeInTheDocument()
    expect(screen.getByText('Motivo: No corresponde')).toBeInTheDocument()
    expect(screen.getByText('Yo Admin')).toBeInTheDocument()
    expect(screen.getByText('Sistema')).toBeInTheDocument()
    expect(screen.getByText('ACTIVE → SUSPENDED')).toBeInTheDocument()
    // Sin traducción se muestra el código y una persona desconocida no se identifica.
    expect(screen.getByText('NUEVA_ACCION')).toBeInTheDocument()
    expect(screen.getByText('Persona')).toBeInTheDocument()
    expect(screen.getByText('Campos: phone, career')).toBeInTheDocument()
  })

  it('las acciones de planificación de M2 también se leen en español (PUCB-125)', async () => {
    const events = [
      { id: 'e1', actorId: 'ana', action: 'PLANNING_OPERATION_REJECTED', entityType: 'PROGRAM', entityId: 'p1', details: { reason: 'Sin permiso' }, createdAt: '2026-12-02T15:00:00Z' },
      { id: 'e2', actorId: 'ana', action: 'ACTIVITY_RESCHEDULED', entityType: 'ACTIVITY', entityId: 'a1', details: { reason: 'Lluvia' }, createdAt: '2026-12-02T16:00:00Z' },
      { id: 'e3', actorId: 'me', action: 'PERIOD_CLOSED', entityType: 'AcademicPeriod', entityId: 'per1', details: null, createdAt: '2026-12-02T17:00:00Z' },
    ]
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (String(url).includes('/audit-events') ? json(page(events)) : json(page(users)))))

    render(<AuditSection token="t" />)
    expect(await screen.findByText('Operación de planificación rechazada')).toBeInTheDocument()
    expect(screen.getByText('Actividad reprogramada')).toBeInTheDocument()
    expect(screen.getByText('Periodo académico cerrado')).toBeInTheDocument()
    expect(screen.getByText('Periodo académico')).toBeInTheDocument()
    expect(screen.getByText('Motivo: Lluvia')).toBeInTheDocument()
  })

  it('sin permiso muestra el error del servidor', async () => {
    const forbidden = { type: 'about:blank', title: 'Permiso denegado.', status: 403 }
    vi.stubGlobal('fetch', vi.fn(async () => json(forbidden, 403)))
    render(<AuditSection token="t" />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
