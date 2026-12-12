import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Las pruebas reproducen la hora de quien usa el sistema (Bolivia, UTC-4), igual en local y en la CI.
process.env.TZ = 'America/La_Paz'

/**
 * Pruebas de componentes agrupadas por módulo del producto, para ejecutar solo una parte:
 *   npm run test:module -- M1      (equivale a vitest run --project M1)
 * Cada archivo de prueba pertenece a un único proyecto; "npm test" ejecuta todos.
 */
const modules: Record<string, string[]> = {
  // M1 · Usuarios y roles contextuales
  M1: [
    'src/features/auth/**/*.test.{ts,tsx}',
    'src/features/console/access.test.ts',
    'src/features/console/sections/AdminSections.test.tsx',
    'src/features/console/sections/RolesSection.test.tsx',
    'src/features/console/sections/UsersSection.test.tsx',
    'src/features/profile/**/*.test.{ts,tsx}',
    'src/shared/session/**/*.test.{ts,tsx}',
  ],
  // M2 · Programas, actividades, periodos y catálogo
  M2: [
    'src/features/console/sections/ActivitiesSection.test.tsx',
    'src/features/console/sections/ActivityDetail.test.tsx',
    'src/features/console/sections/PeriodsSection.test.tsx',
    'src/features/console/sections/ProgramsSection.test.tsx',
    'src/features/planning/ActivityForm.test.tsx',
    'src/features/planning/CatalogExplorer.test.tsx',
    'src/features/planning/PlanningViews.test.tsx',
  ],
  // M4 · Inscripción previa y participación
  M4: [
    'src/features/console/sections/ParticipationForm.test.tsx',
    'src/features/planning/EnrollmentPanel.test.tsx',
  ],
  // Transversal: cliente HTTP y componentes de interfaz compartidos
  Core: ['src/shared/api/**/*.test.{ts,tsx}', 'src/shared/ui/**/*.test.{ts,tsx}'],
}

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
    // Cobertura: npm run test:coverage (informe de texto y HTML en coverage/).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/api/generated/**', 'src/main.tsx', 'src/**/*.d.ts'],
      reporter: ['text-summary', 'html'],
    },
    projects: [
      ...Object.entries(modules).map(([name, include]) => ({
        extends: true as const,
        test: { name, include },
      })),
      // Pruebas nuevas aún sin módulo: se ejecutan igual con "npm test" hasta asignarlas.
      {
        extends: true as const,
        test: {
          name: 'SinModulo',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: Object.values(modules).flat(),
        },
      },
    ],
  },
})
