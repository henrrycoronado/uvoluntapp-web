import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setTokenRefresher } from '../../shared/api/http'
import { EmailSettings } from './EmailSettings'
import type { ProfileView } from './api'

const profile: ProfileView = {
  id: 'u1',
  email: 'ana@gmail.com',
  firstName: 'Ana',
  lastName: 'Pérez',
  accountStatus: 'ACTIVE',
  roles: [],
  createdAt: '2026-01-01T00:00:00Z',
}

function requestChange() {
  render(<EmailSettings token="token-vigente" profile={profile} onSaved={() => {}} />)
  fireEvent.click(screen.getAllByRole('button', { name: 'Cambiar' })[0])
  fireEvent.change(screen.getByLabelText('Correo nuevo'), { target: { value: 'ana.nueva@gmail.com' } })
  fireEvent.change(screen.getByLabelText('Contraseña actual'), { target: { value: 'incorrecta' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))
}

describe('EmailSettings · cambio de correo de acceso', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    setTokenRefresher(null)
  })

  it('con contraseña incorrecta (403 INVALID_PASSWORD) avisa sin renovar ni cerrar la sesión', async () => {
    const problem = { type: 'about:blank', title: 'Forbidden', status: 403, code: 'INVALID_PASSWORD' }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(problem), { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)
    const refresher = vi.fn().mockResolvedValue(null)
    setTokenRefresher(refresher)

    requestChange()

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('La contraseña no es correcta.'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(refresher).not.toHaveBeenCalled()
    // El formulario sigue abierto para corregir la contraseña.
    expect(screen.getByLabelText('Contraseña actual')).toBeInTheDocument()
  })

  it('un 403 sin el código INVALID_PASSWORD muestra el mensaje del servidor', async () => {
    const problem = { type: 'about:blank', title: 'No tienes permiso.', status: 403, code: 'HTTP_403' }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(problem), { status: 403 })))

    requestChange()

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso.'))
  })
})
