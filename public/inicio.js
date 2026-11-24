(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Todas las secciones se despliegan al tocarlas; solo "Cómo funciona" empieza abierta.
  const secs = [...document.querySelectorAll('details.acc')];
  secs.forEach((d, i) => { d.open = i === 0; });
  const abrir = id => { const d = document.querySelector('#' + id + ' details.acc'); if (d) d.open = true; };
  // Menú lateral
  const dr = $('drawer'), sc = $('scrim'), bg = $('burger');
  const cerrar = () => { dr.classList.remove('on'); sc.hidden = true; bg.setAttribute('aria-expanded', 'false'); };
  bg.onclick = () => { dr.classList.add('on'); sc.hidden = false; bg.setAttribute('aria-expanded', 'true'); dr.querySelector('a').focus(); };
  sc.onclick = cerrar; $('closem').onclick = cerrar;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => { abrir(a.getAttribute('href').slice(1)); cerrar(); }));
  if (location.hash.length > 1) abrir(location.hash.slice(1));
  // Datos de contacto y textos legales (vienen del servidor)
  (async () => {
    try {
      const r = await (await fetch('/api/legal')).json();
      const can = r.cfg.canales || [];
      $('wa').innerHTML = can.map(c => {
        let n = String(c.num).replace(/\D/g, ''); if (n.length === 10) n = '57' + n;
        return `<a class="btn wa full" href="https://wa.me/${n}" target="_blank" rel="noopener"><svg class="ic" viewBox="0 0 24 24"><use href="#i-chat"/></svg>WhatsApp · ${esc(c.nom)} ${esc(c.num)}</a>`;
      }).join('');
      $('canales').innerHTML = (r.cfg.correo ? esc(r.cfg.correo) + ' · ' : '') + 'o por mensaje directo en Instagram.';
      const wa = can.map(c => esc(c.nom) + ' ' + esc(c.num)).join(' · ');
      $('contacto').innerHTML = 'Contacto: ' + esc(r.cfg.correo) + (wa ? ' · WhatsApp ' + wa : '');
      $('docs').innerHTML = ['terminos', 'politica', 'informado', 'alerta'].filter(k => r.docs[k])
        .map(k => `<details class="n"><summary>${esc(r.docs[k].title)}</summary><div class="legal">${r.docs[k].html}</div></details>`).join('');
    } catch (e) { const c = $('canales'); if (c) c.textContent = 'Escríbenos por nuestros canales de atención.'; }
  })();
})();
