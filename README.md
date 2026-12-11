# Uvoluntapp Web

Portal web de voluntariado de la Pastoral Universitaria de la UCB Santa Cruz: catálogo público, espacio del voluntario y consola de administración y liderazgo. Consume la API de `uvoluntapp-backend` mediante un cliente generado desde su contrato OpenAPI.

## Arranque local

Necesitas Node 22 o superior y la API en marcha (en `uvoluntapp-backend`, `docker compose up -d --build`).

```bash
npm ci
cp .env.example .env   # VITE_API_BASE_URL y VITE_GOOGLE_CLIENT_ID
npm run dev
```

Para levantar todo en contenedores (base de datos, API y esta web en http://localhost:8080), usa desde `uvoluntapp-backend` `docker compose up -d --build` y bájalo con `docker compose down`. Con la API en contenedor también puedes correr la web con `npm run dev` (http://localhost:5173).

## Contrato de la API

`contracts/openapi.yaml` es copia del contrato del backend y `src/api/generated/` se genera desde él; ninguno se edita a mano.

```bash
npm run gen:api         # copia el contrato del backend hermano y regenera el cliente
npm run gen:api:check   # regenera desde el contrato registrado y falla si hay diferencias
```

## Pruebas

Pruebas de componentes con Vitest y Testing Library, agrupadas por módulo del producto:

```bash
npm test                    # todas
npm run test:module -- M1   # también M2, M4 y Core
```

## Hooks y pipelines

- Hooks de Git: pre-commit corre oxlint sobre los archivos preparados y la comprobación de tipos; commit-msg exige `tipo(PUCB-n): descripción`; pre-push compila y corre las pruebas.
- CI (`.github/workflows/ci.yml`) en pull requests hacia `develop` y `main`: setup, lint, build, audit, test-unit, contract (cliente frente al contrato vigente de la API) y ci-gate, único control requerido para fusionar.
- CD (`.github/workflows/cd.yml`) al fusionar en `develop` o con una etiqueta `v*`: CI sobre el commit, imagen, escaneo con Trivy y publicación en `ghcr.io/henrrycoronado/uvoluntapp-web`.

La imagen sirve la compilación con nginx sin privilegios en el puerto 8080. La configuración del entorno se inyecta al arrancar con `API_BASE_URL` y `GOOGLE_CLIENT_ID`, así que la misma imagen sirve para cada entorno.
