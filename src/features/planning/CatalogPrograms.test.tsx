import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CatalogPrograms } from './CatalogExplorer'

const page = (items: unknown[]) => ({ items, meta: { page: 1, pageSize: 100, totalCount: items.length, totalPages: 1 } })
const program = { id: 'p1', name: 'Plan 3000', description: 'Voluntariado de apoyo en el Plan 3000.', contact: null, referenceSchedule: 'Sábados', imageUrl: null }
const activity = {
  id: 'a1', programId: 'p1', programName: 'Plan 3000', periodId: 'per1', status: 'PUBLISHED', title: 'Apoyo escolar', description: null,
  modality: 'IN_PERSON', location: 'Unidad educativa', startsAt: '2026-12-12T13:00:00Z', endsAt: '2026-12-12T17:00:00Z',
  requiresRegistration: true, capacity: 20, expectedHours: 4, participationConditions: null,
  participation: { groups: [], allowMultipleGroups: false, latitude: null, longitude: null, geofenceRadiusM: null, allowSelfCheckin: false, checkinToleranceMin: 0 }, groupLabel: null,
}

describe('programas del catálogo', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('abre la ficha del programa desde su tarjeta y lleva a sus actividades', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(String(url).includes('/catalog/activities') ? page([activity]) : page([program])))))
    const onSeeActivities = vi.fn()
    const onOpenActivity = vi.fn()
    render(<CatalogPrograms onSeeActivities={onSeeActivities} onOpenActivity={onOpenActivity} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Conocer programa Plan 3000' }))
    expect(screen.getByRole('heading', { name: 'Plan 3000' })).toBeInTheDocument()
    expect(screen.getByText('Sábados')).toBeInTheDocument()

    await userEvent.click(await screen.findByRole('button', { name: /Apoyo escolar/ }))
    expect(onOpenActivity).toHaveBeenCalledWith('a1')
    await userEvent.click(screen.getByRole('button', { name: 'Ver actividades' }))
    expect(onSeeActivities).toHaveBeenCalledWith(program)

    await userEvent.click(screen.getByRole('button', { name: '← Todos los programas' }))
    expect(screen.getByRole('button', { name: 'Conocer programa Plan 3000' })).toBeInTheDocument()
  })
})
