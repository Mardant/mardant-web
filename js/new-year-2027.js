const motion = matchMedia('(prefers-reduced-motion: reduce)');
const home = document.querySelector('#vista-inicio');

function prepareHome() {
  const menu = home.querySelector('.menu-visual');
  const catalog = menu?.querySelector('a[href$="/catalogo.html"]');
  if (catalog) {
    menu.classList.remove('menu-visual--black-friday', 'menu-visual--christmas');
    menu.classList.add('ny-menu');
    catalog.classList.remove('bf-catalog', 'christmas-catalog');
    catalog.classList.add('ny-catalog');
    catalog.setAttribute('aria-label', 'Catálogo, especial de Año Nuevo 2027');
    catalog.querySelectorAll('.bf-label, .christmas-label').forEach(label => label.remove());
    const badge = document.createElement('span');
    badge.className = 'ny-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = '✦ 2027 ✦';
    catalog.append(badge);
  }

  const banner = home.querySelector('.carrusel-enlace--christmas, .carrusel-enlace--black-friday');
  if (banner) {
    banner.classList.remove('carrusel-enlace--christmas', 'carrusel-enlace--black-friday');
    banner.classList.add('ny-slide');
    banner.parentElement.classList.add('ny-carousel');
    banner.setAttribute('aria-label', 'Estrena tu colección en 2027. Ver catálogo');
    banner.innerHTML = `
      <img class="ny-art" src="/assets/banners/ano-nuevo-2027.webp" alt="" fetchpriority="high">
      <span class="ny-hero-copy">
        <span class="ny-eyebrow">AÑO NUEVO OTAKU</span>
        <span class="ny-headline">ESTRENA TU <span>COLECCIÓN</span></span>
        <span class="ny-hero-bottom"><strong>2027</strong><span class="ny-hero-cta">VER CATÁLOGO <b aria-hidden="true">→</b></span></span>
      </span>`;
  }

  const title = home.querySelector('.seccion-ofertas .section-title');
  const kicker = home.querySelector('.seccion-ofertas .section-kicker');
  if (title?.textContent.trim() === 'OFERTAS DE NAVIDAD') title.textContent = 'PRODUCTOS EN OFERTA';
  if (kicker?.textContent.trim() === 'REGALOS PARA FANS') kicker.textContent = 'OFERTAS DESTACADAS';
}

function showGreeting() {
  const announcement = document.createElement('div');
  announcement.className = 'ny-announcement';
  announcement.innerHTML = `
    <section class="ny-greeting" role="dialog"
             aria-labelledby="ny-greeting-title" aria-describedby="ny-greeting-message">
      <button type="button" class="ny-greeting-close" aria-label="Cerrar saludo">×</button>
      <h2 id="ny-greeting-title">¡Feliz 2027!</h2>
      <p id="ny-greeting-message">Gracias por ser parte de nuestro 2026.</p>
    </section>`;

  const focusBeforeGreeting = document.activeElement;
  const close = () => {
    clearTimeout(timer);
    document.removeEventListener('keydown', dismissOnEscape);
    const restoreFocus = announcement.contains(document.activeElement);
    announcement.remove();
    if (restoreFocus && focusBeforeGreeting !== document.body) {
      focusBeforeGreeting?.focus({ preventScroll: true });
    }
  };
  const dismissOnEscape = event => {
    if (event.key === 'Escape' && !event.defaultPrevented) close();
  };
  announcement.querySelector('.ny-greeting-close').addEventListener('click', close);
  document.addEventListener('keydown', dismissOnEscape);
  document.body.append(announcement);
  const timer = setTimeout(close, 5500);
}

function playConfetti() {
  const colors = ['#d6a345', '#f9d88d', '#a6312b', '#fff3d6'];
  const pieces = matchMedia('(max-width: 680px)').matches ? 22 : 38;
  const layer = document.createElement('div');
  layer.className = 'ny-confetti-layer';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < pieces; i++) {
    const piece = document.createElement('span');
    piece.style.setProperty('--x', `${(i * 37 + 3) % 100}%`);
    piece.style.setProperty('--w', `${4 + (i % 5)}px`);
    piece.style.setProperty('--drift', `${(i % 2 ? -1 : 1) * (18 + i * 2)}px`);
    piece.style.setProperty('--wait', `${(i % 8) * 55}ms`);
    piece.style.setProperty('--color', colors[i % colors.length]);
    layer.append(piece);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 2350);
}

function startNewYear() {
  document.documentElement.classList.remove('mardant-christmas');
  document.querySelectorAll('#mardant-christmas-theme, .mardant-holiday-lights, .mardant-holiday-snow, .mardant-snow-toggle')
    .forEach(element => element.remove());
  if (!home && (motion.matches || navigator.connection?.saveData)) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/css/new-year-2027.css?v=1';
  stylesheet.addEventListener('load', () => {
    if (home) {
      prepareHome();
      showGreeting();
    }
    if (!motion.matches && !navigator.connection?.saveData) playConfetti();
  }, { once: true });
  document.head.append(stylesheet);
}

startNewYear();
