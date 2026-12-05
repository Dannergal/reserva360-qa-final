# Informe de rendimiento – Reserva360

## Ejecuciones locales

Perfiles ejecutados en localhost el 2026-12-05, con Node.js 24.19.0 y k6 v2.4.0 en macOS arm64. La tasa HTTP incluye las tres solicitudes por iteración: listar habitaciones, consultar disponibilidad y enviar una reserva.

| Perfil (VUs máximos; duración) | Iteraciones | Solicitudes/s | p95 GET habitaciones | p95 reserva | Errores HTTP / checks |
|---|---:|---:|---:|---:|---:|
| Smoke (1; 1 min) | 8,923 | 446.1 | 1.98 ms | 4.23 ms | 0% / 100% |
| Load (20; 6 min) | 688,779 | 5,739.7 | 2.56 ms | 4.30 ms | 0% / 100% |
| Stress (50; 6 min) | 1,473,045 | 12,275.0 | 4.05 ms | 5.49 ms | 0% / 100% |
| Spike (40; 2 min 20 s) | 400,523 | 8,582.3 | 3.46 ms | 5.19 ms | 0% / 100% |
| Soak (10; 15 min) | 1,398,323 | 4,660.9 | 2.26 ms | 3.91 ms | 0% / 100% |

### Thresholds y resultado

Los cinco perfiles cumplieron sus límites configurados:

| Perfil | Error HTTP máximo | p95 GET máximo | p95 reserva máximo | Checks mínimos |
|---|---:|---:|---:|---:|
| Smoke y load | <1% | <800 ms | <1,500 ms | >99% |
| Stress y spike | <5% | <2,000 ms | <3,000 ms | >95% |
| Soak | <2% | <1,200 ms | <2,000 ms | >98% |

El escenario ejercitó listado, disponibilidad y solicitudes de reserva. En la semilla solo hay dos habitaciones reservables: al agotarse, las respuestas HTTP 409 se consideran conflictos funcionales esperados. El callback de k6 las acepta en la métrica HTTP y un check confirma que la respuesta sea 201 o 409; por eso los resultados de `booking_duration` miden tanto confirmaciones iniciales como conflictos posteriores.

## Interpretación y límites

No se observó degradación en estos perfiles locales: los p95 medidos quedaron muy por debajo de sus thresholds y los checks no fallaron. Estos tiempos y tasas corresponden al loopback de una máquina de desarrollo; no representan latencia de red ni capacidad productiva, y no deben usarse como SLA ni extrapolarse a producción. La cantidad pequeña de habitaciones también limita lo que se puede concluir sobre reservas exitosas concurrentes.

## Recomendaciones

1. Conservar estos resultados como línea base de laboratorio y repetir cada perfil en el mismo hardware para comparar cambios.
2. Para observar capacidad real de reservas, preparar datos renovables o una instancia de prueba con inventario suficiente; separar 409 funcionales de 5xx y timeouts.
3. En una segunda iteración del CI, considerar ejecutar load en `main` o con programación; mantener stress/soak bajo demanda.
4. Los JSON `artifacts/k6-<perfil>.json` quedan locales e ignorados por Git; el workflow publica el resultado smoke como artifact. El informe conserva aquí el resumen de los cinco perfiles.
