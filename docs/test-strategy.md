# Estrategia integral de aseguramiento de calidad – Reserva360

## 1. Propósito y descripción del sistema

Reserva360 permite consultar habitaciones, comprobar disponibilidad y registrar reservas. El gateway sirve la interfaz y enruta solicitudes; Booking API valida la solicitud y consume Inventory API para consultar y reservar la habitación.

| Componente | Responsabilidad | Puerto local |
|---|---|---:|
| Frontend + Gateway | Interfaz web y proxy de APIs | 3000 |
| Inventory API | Consulta y reserva de habitaciones | 4001 |
| Booking API | Validación y registro de reservas | 4002 |

El estado de las APIs reside en memoria y se restablece al reiniciar. Datos iniciales: R101 y R102 disponibles; R103 no disponible.

### Alcance

- Flujo de reserva de extremo a extremo desde UI hasta inventario.
- Validaciones y respuestas funcionales de Booking API.
- Contrato HTTP de Inventory API consumido por Booking API.
- Disponibilidad de la UI, validación de formularios y actualización de listados.
- Rendimiento de consulta de habitaciones, disponibilidad y solicitud de reserva.
- Automatización de controles obligatorios y publicación de evidencia en CI.

### Fuera de alcance

- Persistencia, autenticación, pagos, despliegue productivo, seguridad ofensiva y compatibilidad exhaustiva entre navegadores.
- Pruebas contra servicios compartidos/productivos o datos reales.
- Capacidad productiva: los resultados solo describen el entorno académico utilizado.

## 2. Riesgos priorizados

Escala: probabilidad e impacto de 1 (bajo) a 5 (alto); prioridad = producto. Mitigar primero riesgos de prioridad 15 o superior.

| Riesgo | Prob. | Impacto | Prioridad | Mitigación y evidencia |
|---|---:|---:|---:|---|
| Reserva confirmada sin que inventario la haya reservado | 3 | 5 | 15 | Pruebas de integración para éxito, conflicto y fallo; comprobar lista de reservas después de cada rechazo. |
| Doble intento produce reservas inconsistentes | 3 | 5 | 15 | Enviar dos reservas simultáneas a la misma habitación con ambas APIs reales; exigir un solo 201, un 409 y una única reserva registrada. |
| Cambio incompatible en respuesta/ruta del inventario | 3 | 4 | 12 | Contratos verifican método, ruta, códigos, campos obligatorios y estructura de errores en cada CI. |
| UI permite seleccionar una habitación no disponible o muestra datos obsoletos | 3 | 4 | 12 | Pruebas UI verifican opción de selección, confirmación y recarga de disponibilidad/listado. |
| Caída/timeout de Inventory API genera éxito falso o error opaco | 3 | 4 | 12 | Integración simula proveedor desconectado; exigir 503 con código estable y sin reserva persistida. |
| Saturación degrada consultas o creación de reservas | 2 | 4 | 8 | Smoke en PR; load/stress/spike/soak controlados en laboratorio y análisis de p95/errores. |
| Estado en memoria contamina los resultados entre pruebas | 4 | 3 | 12 | Servicios aislados en integración/contrato; reiniciar el proceso antes de ejecuciones UI y perfiles k6. |

## 3. Enfoque por nivel

| Nivel | Enfoque | Criterio de calidad |
|---|---|---|
| Integración | Ejecutar Booking API contra un proveedor HTTP controlado para fallos deterministas y contra Inventory API real para confirmar reserva y doble intento simultáneo. | Mínimo 5 comportamientos; pruebas aisladas, repetibles y con aserciones de estado, cuerpo y llamadas. |
| Contrato | Ejecutar solicitudes HTTP contra Inventory API y comprobar método/ruta, códigos y campos requeridos/tipos para éxito y error. Los casos expresan el contrato consumidor-proveedor en la suite `tests/contract`. | Mínimo 5 verificaciones; cualquier cambio incompatible falla CI. |
| UI | Playwright con Chromium y gateway/servicios locales. Validar visualización, selección, validación del formulario, confirmación y actualización. Selectores por roles/texto o IDs estables; aserciones autoesperadas. | Mínimo 5 escenarios; nada de sleeps fijos; datos restablecidos por proceso nuevo. |
| Rendimiento | k6 mide `http_req_duration`, `http_req_failed`, `http_reqs`, `checks` y tendencia propia `booking_duration`; perfiles smoke, load, stress, spike y soak. | Smoke es gate en PR; load se ejecuta en push a `main`. Stress, spike y soak se ejecutan bajo demanda. |

## 4. Herramientas y justificación

- **Node.js `node:test` y `assert`**: pruebas de integración/contrato sin incorporar framework adicional; control explícito de servidores y aserciones.
- **Playwright Test**: automatiza flujos de navegador con selectores mantenibles, auto-waiting, Chromium y reporte HTML/trazas.
- **k6**: carga concurrente configurable, escenarios por perfil, thresholds y métricas exportables.
- **GitHub Actions**: ejecuta los controles en pull requests y en `main`, aplica gates y conserva reportes como artifacts.

## 5. Ambientes, datos y aislamiento

- **Local/CI**: Node.js 20+, dependencias bloqueadas por `package-lock.json`; puertos 3000/4001/4002. CI usa un runner aislado.
- **Integración**: Booking API se inicia en un puerto libre y se conecta a un stub local por prueba. Cada caso crea estado y llamadas desde cero; no usa servicios externos.
- **Contrato**: Inventory API se inicia en un puerto libre para la ejecución. Datos semilla conocidos; cada archivo de pruebas corre en proceso nuevo.
- **UI**: Playwright inicia los tres procesos mediante `npm start` en puertos de prueba dedicados (3100/4101/4102), separados de los puertos de desarrollo. Mantener el orden serial: los casos que reservan habitaciones modifican estado en memoria.
- **Rendimiento**: exclusivamente ambiente de laboratorio en localhost, en puertos dedicados (3200/4201/4202). Reiniciar la aplicación entre perfiles. El conjunto solo trae dos habitaciones reservables: las solicitudes posteriores pueden recibir 409 esperado, que se mide y se distingue de errores inesperados. No interpretar este dataset como capacidad de producción.
- Reiniciar los servicios restablece el inventario y los bookings; nunca compartir una instancia con pruebas manuales concurrentes.

## 6. Criterios de gestión de pruebas

### Entrada

- Código y dependencias instalables desde lockfile; Node.js compatible.
- Ambiente local aislado y puertos requeridos libres.
- Datos semilla conocidos y herramientas disponibles (`npx playwright install chromium`; k6 para rendimiento).
- Pruebas identificadas y revisadas antes de ejecutar gates.

### Salida

- Todas las suites obligatorias de integración, contrato y UI pasan.
- Smoke k6 en PR y load k6 en push a `main` cumplen errores <1%, p95 de GET <800 ms y p95 de reservas <1500 ms.
- Reportes y logs están disponibles; fallos no resueltos se documentan y se aceptan explícitamente antes de liberar.
- No existen errores funcionales críticos abiertos en los flujos de reserva.

### Suspensión y reanudación

- Suspender si el ambiente no está aislado, servicios base no están saludables, hay contaminación de datos o se detecta riesgo de afectar sistemas compartidos.
- Suspender performance si el host presenta carga anormal, recursos insuficientes o resultados no reproducibles.
- Reanudar al restablecer datos/servicios, documentar la causa, confirmar salud y repetir desde el último gate afectado.

## 7. Quality Gates y métricas

| Gate | Condición de aprobación | Acción ante incumplimiento |
|---|---|---|
| Instalación/validación | `npm ci` termina correctamente; `npm test` y pruebas UI pasan. | Bloquear merge; publicar logs/reporte. |
| Integración | 100% de casos obligatorios pasan, incluyendo 503 controlado, una sola reserva confirmada ante dos solicitudes simultáneas y ausencia de reserva fantasma. | Bloquear merge. |
| Contrato | 100% de verificaciones de método/ruta/respuesta pasan. | Bloquear merge y revisar compatibilidad. |
| UI | 100% de escenarios críticos pasan con Chromium. | Bloquear merge; conservar reporte/traza. |
| Rendimiento PR | Smoke: `http_req_failed < 1%`, p95 GET <800 ms, p95 reserva <1500 ms, checks >99%. | Bloquear merge; revisar logs, estado de servicios y recursos. |
| Rendimiento main | Load: `http_req_failed < 1%`, p95 GET <800 ms, p95 reserva <1500 ms, checks >99%. | Fallar el workflow de `main`; analizar ambiente, recursos y regresiones. |
| Tendencia no bloqueante | Comparar stress/spike/soak bajo demanda; registrar p95, tasa de errores, throughput y punto de degradación. | Abrir análisis/acción correctiva; no atribuir automáticamente al código si hay evidencia de limitación del host. |

## 8. Trazabilidad de riesgos

| Riesgo | Pruebas relacionadas | Gate |
|---|---|---|
| Reserva inconsistente/doble intento | Integración: éxito, no disponible, error al reservar y dos solicitudes simultáneas; UI: confirmación y disponibilidad | Integración + UI |
| Contrato incompatible | Contrato: disponibilidad, not found, conflicto, reserva y error | Contrato |
| Selección/datos obsoletos | UI: habitaciones y actualización tras reservar | UI |
| Indisponibilidad de inventario | Integración: proveedor caído y respuesta controlada | Integración |
| Degradación de rendimiento | k6: perfiles smoke/load/stress/spike/soak | Smoke bloqueante; otros perfiles informativos |

## 9. Ejecución y análisis

```bash
npm ci
npx playwright install chromium
npm test
npm run test:perf:smoke
npm run test:perf:load
npm run test:perf:stress
npm run test:perf:spike
npm run test:perf:soak
```

Los perfiles k6 son deliberadamente configurables. Los valores propuestos son objetivos de laboratorio, no SLA de producción. Revisar `http_req_failed`, p95, `http_reqs`, checks y `booking_duration`; separar errores inesperados (4xx/5xx fuera de los esperados), conflictos de inventario (409 esperados tras agotar las habitaciones), saturación y límites del host. Cada ejecución exporta `artifacts/k6-<perfil>.json`; el workflow conserva el resultado del smoke como artifact.

## 10. Criterio de release

Una versión solo puede avanzar si supera todos los gates obligatorios del pipeline. Load se ejecuta en pushes a `main`; stress, spike y soak se ejecutan bajo demanda o con programación, nunca contra producción. Cualquier excepción a un umbral debe incluir evidencia, causa, responsable y aceptación documentada.
