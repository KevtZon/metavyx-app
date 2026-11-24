# Metavyx · sistema de diseño (v14)

Identidad «Equilibrada»: grafito y verde azulado para pacientes (/app), azul marino para el equipo (/equipo). Todo vive en `public/style.css`, organizado en 8 secciones (tokens, base, componentes, acceso, panel, vistas, movimiento, móvil y accesibilidad).

## Principios
- Una acción principal por pantalla. Color solo con función (estado, acción, alerta).
- Tarjetas planas con borde; la sombra se reserva para lo que flota (tarjeta de acceso, menú móvil).
- Lo frecuente casi no se mueve: cambiar de sección es un fundido de 150 ms; el movimiento con transform se usa solo para dar respuesta al toque (botón `scale(.97)`) y para el menú móvil.

## Tokens
| Grupo | Valores |
|---|---|
| Superficie | `--bg #F2F5F4` · `--card #fff` · `--surface-2 #F8FAF9` · `--line #D9E1DF` · `--line-2 #C3CFCC` |
| Texto | `--ink #1A2224` · `--mute #56625F` · `--faint #66726F` |
| Acento | `--acc #0E7C75` / `--acc-d #0A5F5A` (equipo: `#2F4F7A` / `#223C5E`) |
| Estados | `--warn #B3412F` · `--warn-tint #FBEEEA` · `--amber #F5B14A` |
| Tipografía | Inter (interfaz) y Jost solo en títulos y cifras grandes · escala `--t-xs .75` a `--t-2xl 2rem` |
| Espacio | base 4: `--s1 4` · `--s2 8` · `--s3 12` · `--s4 16` · `--s5 24` · `--s6 32` · `--s7 48` |
| Forma | radios `--r-sm 8` · `--r-md 12` · `--r-lg 16`; sombras `--sh-1` y `--sh-2` |
| Movimiento | `--ease-out cubic-bezier(.23,1,.32,1)` · `--ease-drawer cubic-bezier(.32,.72,0,1)` |

## Componentes y estados
Botón (principal, `.alt` secundario, `.sm`), campos, chips y opciones, pestañas, tablas (en ≤640 px pasan a tarjetas con `table.stack`), etiquetas (`.pill`, `.ok`, `.warn`), avisos (`.alarm`, `.urg`), estado vacío (`.empty`), esqueleto (`.sk`), barra de carga (`#ld`) y botón ocupado (`aria-busy`).
Estados: hover (solo con puntero fino), active, `:focus-visible`, disabled y loading.

## Movimiento
Solo `transform` y `opacity`. Menú móvil con curva de cajón y gesto de deslizar para cerrar (sigue el dedo 1:1, decide por distancia o velocidad). `prefers-reduced-motion` deja solo fundidos; `prefers-reduced-transparency` quita el desenfoque de la cabecera móvil.
