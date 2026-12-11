/**
 * Configuración que la imagen de contenedor inyecta al arrancar (public/config.js generado por
 * docker/entrypoint.sh), para usar la misma imagen en cada entorno. En desarrollo con Vite se
 * usan las variables VITE_* del archivo .env.
 */
interface RuntimeConfig {
  apiBaseUrl?: string
  googleClientId?: string
}

declare global {
  interface Window {
    __UVOLUNTAPP_CONFIG__?: RuntimeConfig
  }
}

const runtime: RuntimeConfig = (typeof window !== 'undefined' && window.__UVOLUNTAPP_CONFIG__) || {}

export const API_BASE_URL: string = runtime.apiBaseUrl || import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const GOOGLE_CLIENT_ID: string | undefined =
  runtime.googleClientId || (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || undefined
