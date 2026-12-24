/* js/preventa.js */
import { whatsappLink } from './config.js?v=5';
import { API_CACHE_TTL, cachedFetchJSON, prefetchJSONPages } from './api-client.js?v=7';
import { actualizarCarritoUI } from './carrito-utils.js?v=2';
import { buildShareUrl, shareIcon, shareVisualItem } from './social-actions.js?v=3';
import { pageFromUrl, renderCatalogPagination, updateCatalogUrl } from './pagination-utils.js?v=2';

const ITEMS_PER_PAGE = 21;
const MAX_SEARCH_LENGTH = 120;
let paginaActual = pageFromUrl();
let totalPaginas = 1;
let busquedaActual = searchFromUrl();
let searchTimer;
let preventasRequestController = null;
let preventasRequestId = 0;

const $ = (s) => document.querySelector(s);
const escapeHtml = (t) =>
  typeof t === 'string'
    ? t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
        .replace(/"/g,'&quot;').replace(/'/g,'&#039;')
    : t;

document.addEventListener('DOMContentLoaded', () => {
  const searchInput = $('#preventa-query');
  const clearButton = $('#preventa-clear');
  searchInput.value = busquedaActual;
  clearButton.disabled = !searchInput.value;

  const applySearch = () => {
    clearTimeout(searchTimer);
    const nextSearch = searchInput.value.trim();
    if (nextSearch === busquedaActual) return;
    const urlMode = !nextSearch || !busquedaActual || paginaActual > 1 ? 'push' : 'replace';
    busquedaActual = nextSearch;
    paginaActual = 1;
    loadPreventasPage({ urlMode });
  };

  searchInput.addEventListener('input', () => {
    clearButton.disabled = !searchInput.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applySearch, 200);
  });
  $('#preventa-search').addEventListener('submit', event => {
    event.preventDefault();
    applySearch();
  });
  clearButton.addEventListener('click', () => {
    searchInput.value = '';
    searchInput.focus();
    clearButton.disabled = true;
    applySearch();
  });

  loadPreventasPage();

  window.addEventListener('popstate', () => {
    clearTimeout(searchTimer);
    busquedaActual = searchFromUrl();
    searchInput.value = busquedaActual;
    clearButton.disabled = !searchInput.value;
    paginaActual = pageFromUrl();
    loadPreventasPage();
  });

  actualizarCarritoUI();

  $('#contenedor')?.addEventListener('click', (event) => {
    const shareBtn = event.target.closest('[data-share-preventa]');
    if (!shareBtn) return;
    event.preventDefault();
    event.stopPropagation();
    shareVisualItem({
      button: shareBtn,
      title: shareBtn.dataset.shareTitle,
      text: shareBtn.dataset.shareText,
      url: shareBtn.dataset.shareUrl,
      imageUrl: shareBtn.dataset.shareImage,
      eyebrow: shareBtn.dataset.shareEyebrow,
      subtitle: shareBtn.dataset.shareSubtitle,
      price: shareBtn.dataset.sharePrice,
      badge: shareBtn.dataset.shareBadge,
      note: shareBtn.dataset.shareNote,
      cta: shareBtn.dataset.shareCta,
      fileName: shareBtn.dataset.shareFile
    });
  });
});

function searchFromUrl() {
  return (new URLSearchParams(location.search).get('buscar') || '').trim().slice(0, MAX_SEARCH_LENGTH);
}

function normalizeSearch(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function esPreventa(producto) {
  return String(producto?.estado || '').toUpperCase().includes('PREVENTA');
}

async function loadPreventasPage({ urlMode = 'replace' } = {}) {
  const requestId = ++preventasRequestId;
  preventasRequestController?.abort();
  const controller = new AbortController();
  preventasRequestController = controller;
  const requestedPage = paginaActual;
  const requestedSearch = busquedaActual;
  const requestedParams = { page: requestedPage, page_size: ITEMS_PER_PAGE };
  updateCatalogUrl({ buscar: requestedSearch, pagina: requestedPage }, urlMode);
  $('#contenedor')?.setAttribute('aria-busy', 'true');
  $('#preventa-search-status').textContent = requestedSearch ? 'Buscando preventas…' : '';
  try {
    if (requestedSearch) {
      await loadPreventasComplete({ requestId, controller, requestedPage, requestedSearch });
      return;
    }
    const data = await cachedFetchJSON('preventasPage', {
      ttl: API_CACHE_TTL.PREVENTAS,
      cacheId: 'preventas-page-v6',
      params: requestedParams,
      staleWhileRevalidate: true,
      retries: 0,
      timeoutMs: 12000,
      signal: controller.signal
    });
    if (requestId !== preventasRequestId || controller.signal.aborted) return;
    if (!data?.ok || !Array.isArray(data.productos)) throw new Error(data?.error || 'preventas_page_unavailable');

    const responsePage = Number(data.page) || 1;
    const responseTotalPages = Number(data.total_pages) || 1;
    if (responsePage !== requestedPage && requestedPage <= responseTotalPages) {
      throw new Error('preventas_page_response_mismatch');
    }

    totalPaginas = responseTotalPages;
    paginaActual = responsePage;
    render(data.productos);
    renderPagination();
    updateCatalogUrl({ pagina: paginaActual }, 'replace');

    prefetchJSONPages('preventasPage', {
      current: paginaActual,
      total: totalPaginas,
      ahead: 3,
      behind: 1,
      ttl: API_CACHE_TTL.PREVENTAS,
      params: requestedParams,
      cacheId: 'preventas-page-v6',
      signal: controller.signal
    }).catch(() => {});
  } catch (error) {
    if (requestId !== preventasRequestId || controller.signal.aborted || error?.name === 'AbortError') return;
    if (requestedSearch) {
      showErr(error);
      return;
    }
    try {
      await loadPreventasComplete({ requestId, controller, requestedPage });
    } catch (fallbackError) {
      if (requestId === preventasRequestId && !controller.signal.aborted) showErr(fallbackError);
    }
  } finally {
    if (requestId === preventasRequestId) $('#contenedor')?.removeAttribute('aria-busy');
  }
}

async function loadPreventasComplete({ requestId, controller, requestedPage, requestedSearch = '' }) {
  const data = await cachedFetchJSON('preventas', {
    ttl: API_CACHE_TTL.PREVENTAS,
    cacheId: 'preventas-full-v6',
    retries: 0,
    timeoutMs: 12000,
    signal: controller.signal
  });
  if (requestId !== preventasRequestId || controller.signal.aborted) return;
  if (!Array.isArray(data)) throw new Error('preventas_unavailable');

  let matches = data.filter(esPreventa);
  if (requestedSearch) {
    const terms = normalizeSearch(requestedSearch).split(' ').filter(Boolean);
    matches = matches.filter(producto => {
      const text = normalizeSearch([producto.nombre, producto.categoria, producto.subcategoria].join(' '));
      return terms.length > 0 && terms.every(term => text.includes(term));
    });
    $('#preventa-search-status').textContent = matches.length === 1 ? '1 resultado' : `${matches.length} resultados`;
  }
  totalPaginas = Math.max(1, Math.ceil(matches.length / ITEMS_PER_PAGE));
  paginaActual = Math.min(requestedPage, totalPaginas);
  const start = (paginaActual - 1) * ITEMS_PER_PAGE;
  updateCatalogUrl({ pagina: paginaActual }, 'replace');
  render(matches.slice(start, start + ITEMS_PER_PAGE));
  renderPagination();
}

function renderPagination() {
  renderCatalogPagination($('#paginacion'), {
    current: paginaActual,
    total: totalPaginas,
    buttonClass: 'boton',
    activeClass: 'active',
    onSelect: page => {
      paginaActual = page;
      loadPreventasPage({ urlMode: 'push' });
      $('#contenedor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

function render(lista = []) {
  const cont = $('#contenedor');
  cont.innerHTML = '';

  const preventas = lista.filter(esPreventa);

  if (!preventas.length) {
    const empty = document.createElement('p');
    empty.className = 'preventa-feedback';
    empty.textContent = busquedaActual
      ? 'No encontramos preventas con esa búsqueda. Prueba otro nombre, personaje o serie.'
      : 'No hay productos en preventa en este momento.';
    cont.appendChild(empty);
    return;
  }
  preventas.forEach(p => cont.appendChild(card(p)));
}

function positiveAmount(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const amount = Number(String(value).replace(',', '.'));
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : null;
}

function soles(amount) {
  return `S/ ${amount.toFixed(2)}`;
}

function card(p) {
  const reservado = String(p.estado || '').toUpperCase().split(/\s+/).includes('RESERVADO');
  const nombreRaw = String(p.nombre || 'Preventa Mardant').trim();
  const nombre = escapeHtml(nombreRaw);
  const img = p.imagen?.trim() ? escapeHtml(p.imagen) : 'https://via.placeholder.com/300x300?text=Sin+imagen';
  const ref = String(p.id || p.nombre || 'preventa').trim();
  const total = positiveAmount(p.precio);
  const abono = positiveAmount(p.reserva_minima) ?? 15;
  const totalCompleto = positiveAmount(p.precio_reserva_100) ?? positiveAmount(p.reserva_100) ?? total;
  const llegada = p['fecha aprox llegada peru'] || 'Proximamente';
  const trackCategory = [p.categoria, p.subcategoria].filter(Boolean).join(' - ') || 'Preventa';
  const producto = `${nombreRaw} (ID #${ref})`;
  const opciones = [];

  if (total !== null && abono <= total) {
    const saldo = Math.round((total - abono) * 100) / 100;
    opciones.push({
      tipo: 'abono', titulo: 'Reserva con abono', total,
      detalle: `Abono hoy ${soles(abono)} · Saldo ${soles(saldo)}`,
      boton: `RESERVAR CON ${soles(abono)}`,
      mensaje: `Hola, quiero reservar la preventa ${producto} con un abono de ${soles(abono)}. Precio final: ${soles(total)}. Saldo por pagar: ${soles(saldo)}.`
    });
  }
  if (totalCompleto !== null) {
    opciones.push({
      tipo: 'completa', titulo: 'Reserva con pago completo', total: totalCompleto,
      detalle: `Pagas ${soles(totalCompleto)} al reservar · Saldo S/ 0.00`,
      boton: 'RESERVAR AL 100%',
      mensaje: `Hola, quiero reservar la preventa ${producto} pagando el 100%: ${soles(totalCompleto)}. Precio final: ${soles(totalCompleto)}. Saldo pendiente: S/ 0.00.`
    });
  }
  const precios = opciones.map(opcion => `${opcion.titulo}: precio final ${soles(opcion.total)} (${opcion.detalle}).`).join(' ');
  const shareSubtitle = total !== null && abono <= total ? `Con abono de ${soles(abono)}` : 'Consulta las modalidades de reserva';
  const shareNote = `${totalCompleto !== null ? `Pago completo ${soles(totalCompleto)}. ` : ''}Llegada aproximada: ${llegada}`;
  const consultar = whatsappLink(`Hola, quiero consultar el precio y la reserva de la preventa ${producto}.`);
  const div = document.createElement('div');
  div.className = 'producto';
  div.dataset.reserved = String(reservado);
  div.innerHTML = `
    <div class='preventa-image'>
      <img src='${img}' alt='${nombre}' class='img' loading='lazy' referrerpolicy='no-referrer'>
      ${reservado ? "<img src='/assets/preventas/reservado.png' class='reserved-stamp' alt='RESERVADO' loading='lazy'>" : ''}
    </div>
    <div class='nombre'>${nombre}</div>
    <div class='categoria'>${escapeHtml(p.categoria || '')}${p.subcategoria ? ' - ' + escapeHtml(p.subcategoria) : ''}</div>
    <div class='estado'>Llega: ${escapeHtml(llegada)}</div>
    <div class='preventa-opciones' aria-label='Modalidades de reserva'>
      ${opciones.map(opcion => `
        <section class='preventa-opcion preventa-opcion-${opcion.tipo}' aria-label='${opcion.titulo}'>
          <div class='preventa-modalidad'>${opcion.titulo}</div>
          <div class='precio'><span>Precio final</span> ${soles(opcion.total)}</div>
          <p class='preventa-detalle'>${opcion.detalle}</p>
          ${reservado ? "<p class='preventa-reservada'>RESERVADO</p>" : `<a href='${escapeHtml(whatsappLink(opcion.mensaje))}'
             target='_blank' rel='noopener noreferrer' class='boton reserva-${opcion.tipo}'
             data-track-item-id='${escapeHtml(ref)}' data-track-item-name='${nombre}'
             data-track-price='${opcion.total.toFixed(2)}' data-track-category='${escapeHtml(trackCategory)}'
             data-track-source='preventa' data-track-cta='${opcion.boton}'>${opcion.boton}</a>`}
        </section>`).join('')}
      ${opciones.length ? '' : reservado ? "<p class='preventa-reservada'>RESERVADO</p>" : `<a class='boton' href='${escapeHtml(consultar)}' target='_blank' rel='noopener noreferrer'>CONSULTAR PREVENTA</a>`}
    </div>
    <div class='social-actions social-actions-single'>
      <button class='social-icon-button' type='button' data-share-preventa
        data-share-title='${nombre} - Preventa Mardant'
        data-share-text='${escapeHtml(`${reservado ? 'RESERVADO. ' : ''}Mira esta preventa en Mardant: ${nombreRaw}. ${precios}`)}'
        data-share-url='${escapeHtml(buildShareUrl({ preventa: ref }))}' data-share-image='${img}'
        data-share-eyebrow='Preventa Mardant' data-share-subtitle='${escapeHtml(shareSubtitle)}'
        data-share-price='${escapeHtml(total !== null ? soles(total) : 'Consultar precio')}'
        data-share-badge='${reservado ? 'RESERVADO' : 'PREVENTA'}' data-share-note='${escapeHtml(shareNote)}'
        data-share-cta='${reservado ? 'Ver preventas en mardant.com' : 'Reservar por WhatsApp en mardant.com'}'
        data-share-file='mardant-preventa-${escapeHtml(ref.replace(/\s+/g, '-'))}.png'
        aria-label='Compartir ${nombre}' title='Compartir'>
        ${shareIcon()}<span class='sr-only'>Compartir</span>
      </button>
    </div>`;
  return div;
}


function showErr(e){
  $('#preventa-search-status').textContent = '';
  $('#contenedor').innerHTML = '<p class="preventa-feedback">No pudimos cargar las preventas. Intenta recargar la página.</p>';
  $('#paginacion').innerHTML = '';
  console.error('Error API preventas:', e);
}
