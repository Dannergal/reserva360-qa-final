# Reserva360 – Proyecto final de QA Automation

Aplicación académica funcional con estrategia de pruebas, suites automatizadas y pipeline CI/CD para evaluar la calidad del flujo de reservas.

## Arquitectura
- Frontend + Gateway: `http://localhost:3000`
- Inventory API: `http://localhost:4001`
- Booking API: `http://localhost:4002`
- Booking API consume Inventory API para comprobar y reservar la habitación.
- Gateway enruta las llamadas del navegador a los dos servicios.

## Requisitos
- Node.js 20 o superior
- npm

## Ejecución
```bash
npm ci
npm start
```
Abrir http://localhost:3000

El comando inicia los tres procesos. Detener con Ctrl+C.

## Endpoints

### Inventory API (puerto 4001)
| Método | Endpoint | Comportamiento |
|---|---|---|
| GET | `/health` | Estado del servicio |
| GET | `/rooms` | Lista habitaciones |
| GET | `/rooms/:id` | Detalle; 404 si no existe |
| GET | `/rooms/:id/availability` | Disponibilidad |
| POST | `/rooms/:id/reserve` | Marca habitación como no disponible; 409 si ya no está disponible |

### Booking API (puerto 4002)
| Método | Endpoint | Comportamiento |
|---|---|---|
| GET | `/health` | Estado del servicio |
| GET | `/bookings` | Lista reservas |
| POST | `/bookings` | Valida datos, consulta Inventory y solicita reservar |

Ejemplo de creación:
```json
{
  "customerName": "Ana Pérez",
  "roomId": "R101",
  "nights": 2
}
```
Respuesta exitosa: HTTP 201 con `data` y una reserva `CONFIRMED`.
Errores esperados: HTTP 400 `VALIDATION_ERROR`; HTTP 404 `ROOM_NOT_FOUND`; HTTP 409 `ROOM_UNAVAILABLE`; HTTP 503 `INVENTORY_SERVICE_UNAVAILABLE`.

### Gateway (puerto 3000)
- `GET /api/inventory/rooms`
- `GET /api/inventory/rooms/:id`
- `GET /api/inventory/rooms/:id/availability`
- `POST /api/inventory/rooms/:id/reserve`
- `GET /api/bookings/bookings`
- `POST /api/bookings/bookings`
- `GET /api/health`

## Datos iniciales
- R101 – Suite Andina – disponible
- R102 – Habitación Ejecutiva – disponible
- R103 – Habitación Familiar – no disponible

Los datos son en memoria y se reinician al reiniciar los procesos. La aplicación es una base de laboratorio, no un sistema productivo.

## Entregables incluidos
1. Estrategia de pruebas y análisis de riesgos.
2. Ocho pruebas de integración, incluyendo Booking API contra Inventory API real, doble reserva simultánea y escenarios aislados con proveedor controlado.
3. Cinco verificaciones de contrato de Inventory API.
4. Cinco escenarios UI con Playwright.
5. Suite k6 con perfiles smoke, load, stress, spike y soak; el resumen de las ejecuciones está en `docs/performance-report.md`.
6. Pipeline GitHub Actions con Quality Gates y reportes como artifacts.

Se permite usar Playwright, Pact, Jest/Vitest, Supertest, k6 y GitHub Actions, u otras herramientas justificadas.

## Suites implementadas

La estrategia detallada y sus riesgos, criterios de aceptación y trazabilidad están en [`docs/test-strategy.md`](docs/test-strategy.md). El informe de los cinco perfiles k6 está en [`docs/performance-report.md`](docs/performance-report.md).

```bash
npm ci
npx playwright install chromium
npm test
```

- `npm run test:integration`: colaboración Booking API–Inventory API con un proveedor controlado.
- `npm run test:contract`: verificaciones HTTP de rutas, métodos, estados y estructuras de Inventory API.
- `npm run test:ui`: cinco flujos UI en Chromium; Playwright inicia la aplicación automáticamente en puertos dedicados para evitar conflictos con el puerto de desarrollo.
- `npm run test:perf:smoke` (o `load`, `stress`, `spike`, `soak`): ejecuta un perfil k6 local. Requiere tener `k6` instalado; el script inicia y detiene los servicios automáticamente.

Los perfiles k6 usan exclusivamente localhost y tienen thresholds por perfil. Reinicia los servicios entre perfiles para recuperar el inventario inicial. Los VUs de load/stress/spike/soak son referencias de laboratorio, no capacidad garantizada; R101/R102 solo permiten dos reservas confirmadas por ejecución.

El workflow `.github/workflows/ci.yml` ejecuta pruebas funcionales y smoke k6 en pull requests; al integrar en `main`, también ejecuta el perfil load. Guarda los reportes Playwright y resultados k6 como artifacts.
