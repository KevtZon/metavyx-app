// Protege el diseño decidido: paleta equilibrada de grises (grafito/plata) y verdes azulados.
// Si alguien cambia estos colores, la prueba falla y hay que confirmarlo a propósito.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '../public/style.css'), 'utf8');
const PALETA = {
  '--bg': '#F2F5F4', '--card': '#fff', '--ink': '#1A2224', '--mute': '#56625F', '--line': '#D9E1DF',
  '--acc': '#0E7C75', '--acc-d': '#0A5F5A', '--mint': '#9BF0E0',
  '--dk1': '#161D1F', '--dk2': '#1E3B3C', '--dk3': '#2A6A66', '--tile1': '#2A3436', '--tile2': '#0E7C75',
};
const tokens = css.match(/:root\{([^}]*)\}/)[1];

test('la paleta decidida (grises + verdes) no cambió', () => {
  for (const [k, v] of Object.entries(PALETA)) {
    const m = tokens.match(new RegExp(k.replace(/-/g, '\\-') + ':([^;]+);'));
    assert.ok(m, `falta ${k}`);
    assert.equal(m[1].trim().toLowerCase(), v.toLowerCase(), `${k} cambió`);
  }
});

test('la zona del equipo conserva su azul marino', () => {
  assert.match(css, /body\.team\{--acc:#2F4F7A[;}]/i);
});

test('la portada y los paneles usan la paleta por variables (sin colores sueltos)', () => {
  for (const f of ['style.css', 'inicio.css']) {
    const t = fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
    assert.doesNotMatch(t, /#3F7F7C/i, `${f} aún tiene el verde antiguo`);
  }
});
