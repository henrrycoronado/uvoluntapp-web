import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChangeEmailAction } from '../console/sections/ChangeEmailAction'
import type { ProfileView } from './api'
import { ProfileSection } from './ProfileSection'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const profile: ProfileView = {
  id: 'u1',
  email: 'ana@ucb.edu.bo',
  firstName: 'Ana',
  lastName: 'Paz',
  phone: '70000000',
  accountStatus: 'ACTIVE',
  verifiedAt: '2026-11-02T00:00:00Z',
  roles: [
    { id: 'r1', role: 'OPERATIONAL_LEADER', scope: 'PROGRAM', scopeId: 'p1' },
    { id: 'r2', role: 'PROGRAM_LEADER', scope: 'PROGRAM', scopeId: 'p2' },
    { id: 'r3', role: 'ADMIN', scope: 'GLOBAL', revokedAt: '2026-11-03T00:00:00Z' },
  ],
  createdAt: '2026-11-01T00:00:00Z',
}

describe('ProfileSection (HU-M1-05)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('muestra estado, verificación y roles vigentes por jerarquía', () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({})))
    render(<ProfileSection token="t" profile={profile} onSaved={() => {}} />)

    expect(screen.getByText('Activa')).toBeInTheDocument()
    expect(screen.getByText('Verificada')).toBeInTheDocument()
    expect(screen.getByText('Voluntario, Líder de programa, Líder operativo')).toBeInTheDocument()
    expect(screen.getByLabelText('Nombres')).toHaveValue('Ana')
  })

  it('guarda solo los campos autorizados, limpios, y avisa al terminar', async () => {
    const fetchMock = vi.fn(async (..._args: unknown[]) => json(profile))
    vi.stubGlobal('fetch', fetchMock)
    const onSaved = vi.fn()
    render(<ProfileSection token="t" profile={profile} onSaved={onSaved} />)

    fireEvent.change(screen.getByLabelText('Nombres'), { target: { value: ' Ana María ' } })
    fireEvent.change(screen.getByLabelText('Teléfono'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Datos actualizados.')).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls.find(([, i]) => (i as RequestInit | undefined)?.method === 'PATCH') as unknown as [string, RequestInit]
    expect(url).toContain('/profile')
    expect(JSON.parse(init.body as string)).toEqual({ firstName: 'Ana María', lastName: 'Paz', phone: null })
    expect(onSaved).toHaveBeenCalled()
  })

  it('valida nombres y teléfono antes de llamar a la API', () => {
    const fetchMock = vi.fn(async (..._args: unknown[]) => json({}))
    vi.stubGlobal('fetch', fetchMock)
    render(<ProfileSection token="t" profile={{ ...profile, verifiedAt: null }} onSaved={() => {}} />)

    expect(screen.getByText('Pendiente: un administrador la revisará')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Teléfono'), { target: { value: 'abc' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe un teléfono válido, solo números.')

    fireEvent.change(screen.getByLabelText('Apellidos'), { target: { value: ' ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Nombres y apellidos son obligatorios.')
    expect(fetchMock.mock.calls.some(([, i]) => (i as RequestInit | undefined)?.method === 'PATCH')).toBe(false)
  })

  it('un error del servidor se muestra legible', async () => {
    const problem = { type: 'about:blank', title: 'Regla', status: 422, detail: 'El teléfono es demasiado largo.' }
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => (init?.method === 'PATCH' ? json(problem, 422) : json({}))))
    render(<ProfileSection token="t" profile={profile} onSaved={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('La operación no cumple una regla. El teléfono es demasiado largo.'))
  })
})

describe('ChangeEmailAction · cambio de correo por ADMIN (HU-M1-13)', () => {
  it('exige un correo válido distinto del actual y un motivo', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    render(<ChangeEmailAction currentEmail="ana@gmail.com" onConfirm={onConfirm} />)

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar correo' }))
    const email = screen.getByLabelText('Correo nuevo para ana@gmail.com')
    const reason = screen.getByLabelText('Motivo del cambio de correo')
    const change = () => screen.getByRole('button', { name: 'Cambiar' })

    fireEvent.change(email, { target: { value: 'ANA@gmail.com' } })
    fireEvent.change(reason, { target: { value: 'Perdió el acceso' } })
    expect(change()).toBeDisabled()
    fireEvent.change(email, { target: { value: 'ana.nueva@' } })
    expect(change()).toBeDisabled()
    fireEvent.change(email, { target: { value: ' ana.nueva@gmail.com ' } })
    fireEvent.change(reason, { target: { value: '  ' } })
    expect(change()).toBeDisabled()

    fireEvent.change(reason, { target: { value: ' Perdió el acceso ' } })
    fireEvent.click(change())
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cambio' }))

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('ana.nueva@gmail.com', 'Perdió el acceso'))
    expect(await screen.findByRole('button', { name: 'Cambiar correo' })).toBeInTheDocument()
  })
})
