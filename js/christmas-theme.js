const CHRISTMAS_START = Date.parse('2026-12-01T00:00:00-05:00');
const THEME_ID = 'mardant-christmas-theme';

function decorateChristmas() {
  if (document.documentElement.classList.contains('mardant-christmas')) return;
  document.documentElement.classList.add('mardant-christmas');

  const stylesheet = document.createElement('link');
  stylesheet.id = THEME_ID;
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('../css/christmas.css?v=1', import.meta.url).href;
  document.head.appendChild(stylesheet);

  const menu = document.querySelector('nav.menu-visual');
  const catalog = menu?.querySelector('a[href="./catalogo.html"]');
  if (catalog) {
    menu.classList.remove('menu-visual--black-friday');
    menu.classList.add('menu-visual--christmas');
    catalog.classList.remove('bf-catalog');
    catalog.classList.add('christmas-catalog');
    catalog.setAttribute('aria-label', 'Catálogo, ofertas de Navidad');
    catalog.querySelector('.bf-label')?.remove();
    const label = document.createElement('span');
    label.className = 'christmas-label';
    label.setAttribute('aria-hidden', 'true');
    label.textContent = 'NAVIDAD';
    catalog.append(label);
  }

  const banner = document.querySelector('.carrusel-enlace--black-friday');
  if (banner) {
    banner.classList.replace('carrusel-enlace--black-friday', 'carrusel-enlace--christmas');
    const image = banner.querySelector('img');
    image.src = new URL('../assets/banners/navidad-2026.png', import.meta.url).href;
    image.alt = 'Especial de Navidad en Mardant. Visita el Catálogo. Disponible desde el 1 de diciembre.';
    image.width = 1000;
    image.height = 180;
  }
  const title = document.querySelector('.seccion-ofertas .section-title');
  const kicker = document.querySelector('.seccion-ofertas .section-kicker');
  if (title) title.textContent = 'OFERTAS DE NAVIDAD';
  if (kicker) kicker.textContent = 'REGALOS PARA FANS';

  const lights = document.createElement('div');
  lights.className = 'mardant-holiday-lights';
  lights.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lights);

  if (navigator.connection?.saveData) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const snow = document.createElement('div');
  snow.className = 'mardant-holiday-snow';
  snow.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 14; i++) {
    const flake = document.createElement('span');
    flake.className = i % 4 === 0 ? 'holiday-flake holiday-flake-star' : 'holiday-flake';
    if (i % 4 === 0) flake.textContent = '❄';
    flake.style.left = ((i * 37 + 7) % 100) + '%';
    flake.style.setProperty('--fall', (14 + i % 5 * 3) + 's');
    flake.style.setProperty('--delay', -(i * 2.7 + 3) + 's');
    flake.style.setProperty('--drift', (i % 2 === 0 ? 24 : -20) + 'px');
    snow.appendChild(flake);
  }
  document.body.appendChild(snow);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'mardant-snow-toggle';
  document.body.appendChild(toggle);

  let enabled = true;
  try { enabled = localStorage.getItem('mardant-snow-paused') !== '1'; } catch (_) {}
  function updateSnow() {
    const paused = !enabled || document.hidden || motion.matches;
    snow.dataset.paused = String(paused);
    snow.hidden = motion.matches;
    toggle.hidden = motion.matches;
    toggle.textContent = enabled ? '❄ Pausar nieve' : '❄ Activar nieve';
    toggle.setAttribute('aria-label', enabled ? 'Pausar nieve decorativa' : 'Activar nieve decorativa');
    toggle.setAttribute('aria-pressed', String(enabled));
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem('mardant-snow-paused', enabled ? '0' : '1'); } catch (_) {}
    updateSnow();
  });
  document.addEventListener('visibilitychange', updateSnow);
  motion.addEventListener('change', updateSnow);
  updateSnow();
}

function startChristmasWhenReady() {
  const remaining = CHRISTMAS_START - Date.now();
  if (remaining > 0) {
    setTimeout(startChristmasWhenReady, Math.min(remaining, 2147483647));
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', decorateChristmas, { once: true });
  } else {
    decorateChristmas();
  }
}

const NEW_YEAR_START = Date.parse('2026-12-31T23:59:00-05:00');

function switchToNewYearWhenReady() {
  const remaining = NEW_YEAR_START - Date.now();
  if (remaining > 0) {
    setTimeout(switchToNewYearWhenReady, Math.min(remaining, 2147483647));
    return;
  }
  import('./new-year-2027.js?v=1').catch(error => {
    console.error('Error al cargar la decoración de Año Nuevo:', error);
  });
}

if (Date.now() < NEW_YEAR_START) startChristmasWhenReady();
switchToNewYearWhenReady();
