'use strict';
// Protege las reglas del rediseño v2 «Instrumento»: sin red externa, movimiento sobrio, móvil y colores por espacio.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const pub = f => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
const CSS = ['style.css', 'inicio.css', 'instalar.css'].map(pub).join('\n');

test('sin fuentes ni hojas de estilo de afuera (todo funciona sin red externa)', () => {
  for (const f of ['index.html', 'inicio.html', 'instalar.html']) assert.doesNotMatch(pub(f), /fonts\.googleapis|fonts\.gstatic|<link[^>]+href="https?:/i, f);
  assert.doesNotMatch(CSS, /@import|url\(\s*['"]?https?:/i);
});

test('movimiento: las transiciones solo usan transform, opacity, visibility o trazos y colores simples', () => {
  assert.doesNotMatch(CSS, /transition:\s*all/i);
  for (const m of CSS.matchAll(/transition:([^;}]+)/g)) for (const part of m[1].split(',')) {
    const prop = part.trim().split(/\s+/)[0];
    assert.ok(['transform', 'opacity', 'visibility', 'none', 'stroke-dashoffset', 'background-color', 'border-color', 'color'].includes(prop) || /^\.?\d/.test(prop), `transición no permitida: ${part.trim()}`);
  }
  assert.match(CSS, /prefers-reduced-motion:\s*reduce/);
});

test('móvil: los :hover viven dentro de (hover:hover) and (pointer:fine)', () => {
  const sin = CSS.replace(/@media\s*\(hover:hover\) and \(pointer:fine\)\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  assert.doesNotMatch(sin, /:hover/);
});

test('móvil: campos de 16 px o más, gutter estable y sin bloquear el zoom', () => {
  assert.match(pub('style.css'), /input,textarea,select\{[^}]*font:400 max\(16px,1rem\)/);
  assert.match(pub('style.css'), /scrollbar-gutter:stable/);
  for (const f of ['index.html', 'inicio.html']) assert.doesNotMatch(pub(f), /user-scalable=no|maximum-scale/);
});

test('cada espacio conserva su color: Doctora azul marino, Entrenador verde azulado', () => {
  const css = pub('style.css');
  assert.match(css, /body\.team\{--acc:#2F4F7A/i);
  assert.match(css, /body\.team\.coach\{--acc:#0E7C75/i);
  assert.match(pub('app.js'), /classList\.toggle\('coach', u\.role === 'asesor'\)/);
});

test('el dial de 30 marcas es accesible (tiene nombre) y la portada lo muestra', () => {
  assert.match(pub('inicio.html'), /class="dial"[^>]*role="img"[^>]*aria-label="30 días de acompañamiento"/);
  assert.match(pub('app.js'), /<svg class="dial"[^`]*role="img" aria-label=/);
});
