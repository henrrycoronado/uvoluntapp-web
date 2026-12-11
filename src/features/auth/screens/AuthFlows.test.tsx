import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { giveReapplyHandoff } from '../reapplyHandoff'
import { readSession, setPendingEmail, setPendingNames } from '../session'
import { CompleteRegistrationPage } from './CompleteRegistrationPage'
import { CreatePasswordPage } from './CreatePasswordPage'
import { ForgotPasswordPage } from './ForgotPasswordPage'
import { OtpPage } from './OtpPage'
import { PendingReviewPage } from './PendingReviewPage'
import { ReapplyPage } from './ReapplyPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const problem = (status: number, extra: Record<string, unknown> = {}) => json({ type: 'about:blank', title: 'Error del servidor.', status, ...extra }, status)
const sentBody = (mock: ReturnType<typeof vi.fn>, index = 0) => JSON.parse((mock.mock.calls[index][1] as RequestInit).body as string)
const tokens = { accessToken: 'a', refreshToken: 'r', expiresAt: '2099-01-01T00:00:00Z' }

function typeCode(code: string) {
  const boxes = screen.getAllByRole('textbox').filter((input) => input.getAttribute('inputmode') === 'numeric')
  fireEvent.paste(boxes[0], { clipboardData: { getData: () => code } })
}

function fillApproval() {
  fireEvent.change(screen.getByLabelText('Nombres'), { target: { value: ' Eva ' } })
  fireEvent.change(screen.getByLabelText('Apellidos'), { target: { value: 'Mora' } })
  fireEvent.change(screen.getByLabelText('Teléfono'), { target: { value: '70000000' } })
  fireEvent.change(screen.getByLabelText('Relación con la Pastoral'), { target: { value: 'Exalumna' } })
}

beforeEach(() => window.history.pushState({}, '', '/'))
afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe('OtpPage (HU-M1-01)', () => {
  it('sin registro en curso pide crear la cuenta primero', () => {
    render(<OtpPage />)
    expect(screen.getByText('Primero crea tu cuenta para recibir el código.')).toBeInTheDocument()
  })

  it('una cuenta institucional verificada entra con sesión', async () => {
    setPendingEmail('ana@ucb.edu.bo')
    const fetchMock = vi.fn().mockResolvedValue(json({ accountStatus: 'ACTIVE', requiresApprovalData: false, tokens }))
    vi.stubGlobal('fetch', fetchMock)

    render(<OtpPage />)
    expect(screen.getByRole('button', { name: 'Verificar código' })).toBeDisabled()
    typeCode('123456')
    fireEvent.click(screen.getByRole('button', { name: 'Verificar código' }))

    await waitFor(() => expect(window.location.pathname).toBe('/inicio'))
    expect(sentBody(fetchMock)).toEqual({ email: 'ana@ucb.edu.bo', code: '123456' })
    expect(readSession()?.accessToken).toBe('a')
  })

  it('una cuenta externa pasa a completar sus datos sin sesión', async () => {
    setPendingEmail('eva@gmail.com')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ accountStatus: 'PENDING_APPROVAL', requiresApprovalData: true })))

    render(<OtpPage />)
    typeCode('123456')
    fireEvent.click(screen.getByRole('button', { name: 'Verificar código' }))

    await waitFor(() => expect(window.location.pathname).toBe('/completar-registro'))
    expect(readSession()).toBeNull()
  })

  it('un código incorrecto o vencido lo explica', async () => {
    setPendingEmail('ana@ucb.edu.bo')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(422)))

    render(<OtpPage />)
    typeCode('000000')
    fireEvent.click(screen.getByRole('button', { name: 'Verificar código' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El código es incorrecto o ya venció.')
  })
})

describe('ForgotPasswordPage (HU-M1-09)', () => {
  it('valida el correo sin llamar a la API', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<ForgotPasswordPage />)

    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ana@' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))

    expect(screen.getByText(/Escribe un correo válido/)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envía el correo y sigue a restablecer con el correo en el enlace', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ message: 'ok' }))
    vi.stubGlobal('fetch', fetchMock)
    render(<ForgotPasswordPage />)

    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: ' ana@ucb.edu.bo ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))

    await waitFor(() => expect(window.location.pathname).toBe('/restablecer'))
    expect(window.location.search).toBe('?correo=ana%40ucb.edu.bo')
    expect(sentBody(fetchMock)).toEqual({ email: 'ana@ucb.edu.bo' })
  })

  it('con demasiados intentos pide esperar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(429)))
    render(<ForgotPasswordPage />)

    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ana@ucb.edu.bo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos.')
  })
})

describe('CompleteRegistrationPage (HU-M1-01, HU-M1-12)', () => {
  it('sin correo verificado manda a iniciar sesión', () => {
    render(<CompleteRegistrationPage />)
    expect(screen.getByText('Primero verifica tu correo para completar tu solicitud.')).toBeInTheDocument()
  })

  it('exige los datos de la solicitud y los envía limpios', async () => {
    setPendingEmail('eva@gmail.com')
    setPendingNames({ firstName: 'Eva', lastName: '' })
    const fetchMock = vi.fn().mockResolvedValue(json({ message: 'ok' }))
    vi.stubGlobal('fetch', fetchMock)
    render(<CompleteRegistrationPage />)

    expect(screen.getByLabelText('Nombres')).toHaveValue('Eva')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    expect(fetchMock).not.toHaveBeenCalled()

    fillApproval()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))

    await waitFor(() => expect(window.location.pathname).toBe('/en-revision'))
    expect(sentBody(fetchMock)).toEqual({ email: 'eva@gmail.com', firstName: 'Eva', lastName: 'Mora', phone: '70000000', relationWithPastoral: 'Exalumna' })
  })

  it('si la verificación venció pide iniciar sesión de nuevo', async () => {
    setPendingEmail('eva@gmail.com')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(409)))
    render(<CompleteRegistrationPage />)

    fillApproval()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Tu verificación venció.')
  })
})

describe('PendingReviewPage (HU-M1-12)', () => {
  it('explica que la cuenta espera revisión y vuelve al acceso', () => {
    render(<PendingReviewPage />)
    expect(screen.getByRole('status')).toHaveTextContent('Un administrador de la Pastoral revisará tu cuenta.')
    fireEvent.click(screen.getByRole('button', { name: 'Volver al inicio de sesión' }))
    expect(window.location.pathname).toBe('/acceso')
  })
})

describe('ReapplyPage (HU-M1-12)', () => {
  it('sin cuenta en curso pide iniciar sesión', () => {
    render(<ReapplyPage />)
    expect(screen.getByText('Inicia sesión con tu cuenta para enviar una nueva solicitud.')).toBeInTheDocument()
  })

  it('muestra el motivo del rechazo y reenvía con la contraseña recibida del inicio de sesión', async () => {
    setPendingEmail('eva@gmail.com')
    giveReapplyHandoff({ password: 'Clave-Segura-1', reason: 'Faltó el teléfono' })
    const fetchMock = vi.fn().mockResolvedValue(json({ message: 'ok' }))
    vi.stubGlobal('fetch', fetchMock)
    render(<ReapplyPage />)

    expect(screen.getByText('Motivo del rechazo: Faltó el teléfono')).toBeInTheDocument()
    expect(screen.queryByLabelText('Contraseña')).toBeNull()
    fillApproval()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar nueva solicitud' }))

    await waitFor(() => expect(window.location.pathname).toBe('/en-revision'))
    expect(sentBody(fetchMock)).toMatchObject({ email: 'eva@gmail.com', password: 'Clave-Segura-1', relationWithPastoral: 'Exalumna' })
  })

  it('antes de las 12 h indica desde cuándo puede volver a postular', async () => {
    setPendingEmail('eva@gmail.com')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(409, { type: 'urn:uvoluntapp:reapply-too-early', reapplyAvailableAt: '2026-12-12T14:00:00Z' })))
    render(<ReapplyPage />)

    fillApproval()
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Clave-Segura-1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar nueva solicitud' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Todavía no puedes enviar otra solicitud. Podrás hacerlo desde el 12 de diciembre de 2026')
  })

  it('sin contraseña no envía, y con una incorrecta lo dice', async () => {
    setPendingEmail('eva@gmail.com')
    const fetchMock = vi.fn().mockResolvedValue(problem(401))
    vi.stubGlobal('fetch', fetchMock)
    render(<ReapplyPage />)

    fillApproval()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar nueva solicitud' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe tu contraseña para confirmar que eres tú.')
    expect(fetchMock).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'otra' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar nueva solicitud' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('La contraseña no es correcta.'))
  })
})

describe('CreatePasswordPage (HU-M1-08)', () => {
  it('toma el correo del enlace, admite solo dígitos en el código y abre sesión', async () => {
    window.history.pushState({}, '', '/crear-contrasena?correo=ana%40ucb.edu.bo')
    const fetchMock = vi.fn().mockResolvedValue(json({ accountStatus: 'ACTIVE', tokens }))
    vi.stubGlobal('fetch', fetchMock)
    render(<CreatePasswordPage />)

    expect(screen.getByLabelText('Correo')).toHaveValue('ana@ucb.edu.bo')
    fireEvent.change(screen.getByLabelText('Código'), { target: { value: '12a34b56' } })
    expect(screen.getByLabelText('Código')).toHaveValue('123456')
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'Nueva-Clave-2026' } })
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'Nueva-Clave-2026' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear contraseña' }))

    await waitFor(() => expect(window.location.pathname).toBe('/inicio'))
    expect(sentBody(fetchMock)).toMatchObject({ email: 'ana@ucb.edu.bo', code: '123456' })
    expect(readSession()?.refreshToken).toBe('r')
  })

  it('una cuenta externa pendiente queda en revisión, y un código vencido lo explica', async () => {
    setPendingEmail('eva@gmail.com')
    const fetchMock = vi.fn().mockResolvedValueOnce(problem(422)).mockResolvedValueOnce(json({ accountStatus: 'PENDING_APPROVAL' }))
    vi.stubGlobal('fetch', fetchMock)
    render(<CreatePasswordPage />)

    fireEvent.change(screen.getByLabelText('Código'), { target: { value: '123456' } })
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'Nueva-Clave-2026' } })
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'Nueva-Clave-2026' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear contraseña' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El código es incorrecto o ya venció.')

    fireEvent.click(screen.getByRole('button', { name: 'Crear contraseña' }))
    await waitFor(() => expect(window.location.pathname).toBe('/en-revision'))
    expect(readSession()).toBeNull()
  })

  it('no envía si las contraseñas no coinciden', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    setPendingEmail('ana@ucb.edu.bo')
    render(<CreatePasswordPage />)

    fireEvent.change(screen.getByLabelText('Código'), { target: { value: '123456' } })
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'Nueva-Clave-2026' } })
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'Otra-Clave-2026' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear contraseña' }))

    expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
