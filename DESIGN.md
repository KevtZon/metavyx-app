# Metavyx · sistema de diseño v2 «Instrumento»

**Una sola idea visual:** Metavyx acompaña un mes. Ese mes es un **dial de 30 marcas**, una por día, inspirado en el metal cepillado y las mayúsculas espaciadas del logotipo. El dial aparece en la portada, en el fondo del acceso y en la tarjeta «Estado de tu plan» (la dibuja `ring()` en `public/app.js`). Todo lo demás es sobrio: superficies grafito y plata, y el color de acento solo para señalar.

Todo vive en `public/style.css` (9 secciones: tokens, base, componentes, acceso, panel, vistas, dial, movimiento, móvil y accesibilidad), `public/inicio.css` (portada e /instalar) y `public/instalar.css`.

## Principios
- Una acción principal por pantalla. El color solo cumple una función: estado, acción o alerta.
- Un único objeto oscuro por pantalla: el héroe de la portada, la tarjeta del plan activo o el panel lateral. El resto son tarjetas claras con capas de sombra suaves.
- Cifras grandes y finas (300, tabulares) y rótulos en mayúsculas monoespaciadas, como en un instrumento.
- Lo frecuente casi no se mueve.

## Tokens
| Grupo | Valores |
|---|---|
| Paleta aprobada (intacta) | `--bg #F2F5F4` · `--card #fff` · `--ink #1A2224` · `--mute #56625F` · `--line #D9E1DF` · `--acc #0E7C75` · `--acc-d #0A5F5A` · `--mint #9BF0E0` · `--dk1/2/3` · `--tile1/2` |
| Espacios | Paciente: verde azulado sobre grafito · **Doctora**: `#2F4F7A` sobre azul marino (`body.team`) · **Entrenador**: verde azulado sobre grafito (`body.team.coach`) |
| Tipografía | Solo fuentes del sistema (Segoe UI Variable / SF Pro / Roboto) y monoespaciada del sistema para rótulos; sin Google Fonts ni red externa |
| Forma | radios 10 · 14 · 20 · 28; sombras `--sh-1` reposo · `--sh-2` elevado · `--sh-3` flotante |
| Movimiento | `--ease-out cubic-bezier(.23,1,.32,1)` · `--ease-drawer cubic-bezier(.32,.72,0,1)` |

## Movimiento
Solo `transform` y `opacity` (lo vigila `test/rediseno.test.js`). Botones: `scale(.97)` en 120 ms. Cambiar de sección o de pestaña: fundido de 150 ms o nada. Momentos destacados, uno por pantalla: la entrada escalonada de la portada (rótulo → título → texto → acciones, y las marcas del dial en orden), la tarjeta de acceso que sube al llegar y las marcas del dial que se encienden al abrir «Mi plan», en menos de 300 ms. Los `:hover` van solo dentro de `(hover:hover) and (pointer:fine)`. Con `prefers-reduced-motion` todo queda en fundidos cortos y se conserva la respuesta al toque.

## Móvil y accesibilidad
Diseñado primero para 360–430 px. Campos de 16 px o más (iOS no hace zoom), áreas táctiles de 44 px o más, `100dvh`, safe-area, `scrollbar-gutter: stable` y `overscroll-behavior`. Selector de tamaño de texto (100/115/130 %) conservado: todo en `rem`. Las tablas pasan a filas-tarjeta por debajo de 640 px. Las listas largas usan `content-visibility`. Todos los pares de texto revisados cumplen WCAG AA (el más justo: los rótulos del panel lateral, 5,1:1).
