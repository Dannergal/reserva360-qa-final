# Informe de rendimiento – Reserva360

## Ejecución smoke

| Dato | Resultado |
|---|---|
| Perfil | Smoke, 1 VU, 1 minuto |
| Fecha | 2026-12-05 |
| Runtime | Node.js 24.19.0 |
| k6 | v2.4.0, macOS arm64 |
| Iteraciones | 8,923 |
| Solicitudes HTTP | 26,769 (446.1 solicitudes/s) |
| `http_req_failed` | 0.00% (0 de 26,769) |
| Checks | 100% (26,769 de 26,769) |
| p95 GET de habitaciones | 1.98 ms (umbral <800 ms) |
| p95 flujo de reserva | 4.22 ms (umbral <1,500 ms) |
| Resultado | **Aprobado**: todos los thresholds smoke se cumplieron. |

El escenario ejercitó listado y disponibilidad de habitaciones y solicitudes de reserva. En el conjunto semilla solo hay dos habitaciones reservables; una respuesta 409 al agotarse el inventario se trata como conflicto funcional esperado y no como fallo HTTP de infraestructura.

## Interpretación y límites

El resultado confirma que el smoke y sus aserciones funcionan en este entorno local. Los tiempos bajos son propios del loopback en una máquina de desarrollo y no representan latencia de red ni capacidad productiva. La prueba no permite extrapolar rendimiento a producción. Los perfiles load, stress, spike y soak están implementados pero no se ejecutaron para este informe; deben correrse en un ambiente aislado antes de presentar conclusiones de capacidad.

## Recomendaciones

1. Ejecutar load y comparar p95, throughput y porcentaje de error con la línea base.
2. Ejecutar stress y spike por separado, anotando cuándo crecen latencia y errores.
3. Ejecutar soak durante 15 minutos y observar tendencia de latencia/throughput.
4. Guardar y comparar `artifacts/k6-<perfil>.json`; repetir resultados anómalos y documentar recursos del host.
