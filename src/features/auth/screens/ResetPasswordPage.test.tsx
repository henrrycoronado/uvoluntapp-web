import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ResetPasswordPage } from './ResetPasswordPage'

function fillForm(code: string) {
  const boxes = screen.getAllByRole('textbox').filter((input) => input.getAttribute('inputmode') === 'numeric')
  fireEvent.paste(boxes[0], { clipboardData: { getData: () => code } })
  fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'Nueva-Clave-2026' } })
  fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'Nueva-Clave-2026' } })
}

describe('ResetPasswordPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    window.history.pushState({}, '', '/')
  })

  it('envía correo, código y contraseña nueva, y confirma el cambio', async () => {
    window.history.pushState({}, '', '/restablecer?correo=ana%40ucb.edu.bo')
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'ok' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    render(<ResetPasswordPage />)
    expect(screen.getByLabelText('Correo')).toHaveValue('ana@ucb.edu.bo')
    fillForm('123456')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))

    expect(await screen.findByText('Contraseña actualizada')).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/auth/reset-password')
    expect(JSON.parse(init.body as string)).toEqual({ email: 'ana@ucb.edu.bo', code: '123456', newPassword: 'Nueva-Clave-2026' })
  })

  it('avisa cuando el código es incorrecto o venció', async () => {
    window.history.pushState({}, '', '/restablecer?correo=ana%40ucb.edu.bo')
    const problem = { type: 'about:blank', title: 'Código inválido o vencido.', status: 422 }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(problem), { status: 422 })))

    render(<ResetPasswordPage />)
    fillForm('000000')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('El código es incorrecto, venció o ya se usó.'))
  })
})
