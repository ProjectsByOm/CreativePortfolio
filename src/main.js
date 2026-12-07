import { PORTFOLIO_DATA } from './data/portfolio.js';
import { ChessBoardEngine } from './engine/ChessBoardEngine.js';
import { VoidRoomEngine } from './engine/VoidRoomEngine.js';
import { HudRenderer } from './ui/HudRenderer.js';
import { OverlayReader } from './ui/OverlayReader.js';

let escapeNoticeTimer = null;

function showEscapeNotice() {
  const notice = document.getElementById('escape-notice');
  if (!notice) {
    console.error('Escape confirmation element was not found.');
    return;
  }

  window.clearTimeout(escapeNoticeTimer);
  notice.hidden = false;
  escapeNoticeTimer = window.setTimeout(() => {
    notice.hidden = true;
  }, 4500);
}

function initBrandHeader() {
  const { owner } = PORTFOLIO_DATA;
  const nameEl = document.getElementById('brand-name');
  const tagEl = document.getElementById('brand-tag');
  const avatarEl = document.getElementById('brand-avatar');

  nameEl.textContent = owner.name;
  tagEl.textContent = owner.siteTag;
  document.title = owner.siteTag;

  if (owner.avatarUrl) {
    const img = document.createElement('img');
    img.src = owner.avatarUrl;
    img.alt = `${owner.name} avatar`;
    avatarEl.appendChild(img);
  } else {
    // Crisp 1-bit pixel/geometric Om & Crown symbol fallback
    avatarEl.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="10" y="3" width="4" height="2" fill="currentColor"/>
        <rect x="6" y="7" width="12" height="2" fill="currentColor"/>
        <rect x="5" y="10" width="4" height="7" fill="currentColor"/>
        <rect x="15" y="10" width="4" height="7" fill="currentColor"/>
        <rect x="9" y="15" width="6" height="2" fill="currentColor"/>
        <rect x="7" y="19" width="10" height="2" fill="currentColor"/>
      </svg>
    `;
  }
}

function initKeyboardNav(sections, onSelectSection) {
  const nav = document.getElementById('piezas');
  nav.innerHTML = '';

  const buttons = new Map();
  for (const sec of sections) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pieza-btn';
    btn.textContent = sec.label;
    btn.addEventListener('click', () => onSelectSection(sec.id));
    nav.appendChild(btn);
    buttons.set(sec.id, btn);
  }

  return (activeId) => {
    for (const [id, btn] of buttons.entries()) {
      if (id === activeId) {
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.removeAttribute('aria-current');
      }
    }
  };
}

function parseHashRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { sectionId: null, itemId: null };
  const [sectionId, itemId] = raw.split('/');
  return { sectionId: sectionId || null, itemId: itemId || null };
}

function setHashRoute(sectionId, itemId = null) {
  const target = sectionId ? (itemId ? `#/${sectionId}/${itemId}` : `#/${sectionId}`) : '#/';
  if (window.location.hash !== target) {
    history.replaceState(null, '', target);
  }
}

function bootstrap() {
  initBrandHeader();

  const boardCanvas = document.getElementById('c');
  const hudCanvas = document.getElementById('hud');

  const sectionMap = new Map(PORTFOLIO_DATA.sections.map((s) => [s.id, s]));
  let engine = null;
  let voidRoom = null;
  let hud = null;
  let updateNavState = () => {};

  const reader = new OverlayReader({
    onLiftRequest: () => {
      if (engine) engine.deselectPiece();
    },
    onJumpSection: (targetId) => {
      if (engine) engine.selectPiece(targetId);
    },
    onReadingChange: (isReading, sectionId, itemId) => {
      if (engine) engine.setReadingMode(isReading);
      setHashRoute(sectionId, itemId);
    },
  });

  const zoomLabelEl = document.getElementById('zoom-reset');
  const updateZoomLabel = (z) => {
    if (zoomLabelEl) zoomLabelEl.textContent = `${Math.round(z * 100)}%`;
  };

  try {
    engine = new ChessBoardEngine(
      boardCanvas,
      PORTFOLIO_DATA.sections,
      PORTFOLIO_DATA.props,
      {
        onSelect: (id) => {
          const sec = sectionMap.get(id);
          if (!sec) return;
          document.body.classList.add('overlay-open');
          updateNavState(id);
          const route = parseHashRoute();
          const initialItem = route.sectionId === id ? route.itemId : null;
          reader.openSection(sec, initialItem);
          setHashRoute(id, initialItem);
        },
        onDeselect: () => {
          document.body.classList.remove('overlay-open');
          updateNavState(null);
          reader.closeSection();
          setHashRoute(null);
        },
        onZoomChange: updateZoomLabel,
        onStartTunnel: () => {
          document.body.classList.add('void-active');
          engine.resize();
          if (voidRoom) voidRoom.enterTunnel();
        },
      },
      PORTFOLIO_DATA.trapdoor
    );

    voidRoom = new VoidRoomEngine(
      engine.gl,
      hudCanvas,
      engine.pieceMeshes,
      PORTFOLIO_DATA.trapdoor,
      {
        onExit: () => {
          document.body.classList.remove('void-active');
          engine.resize();
          engine.resetFromVoid();
          showEscapeNotice();
        },
      }
    );

    hud = new HudRenderer(hudCanvas);
  } catch (err) {
    console.error('Failed to initialize 3D board:', err);
    return;
  }

  updateNavState = initKeyboardNav(PORTFOLIO_DATA.sections, (id) => {
    engine.selectPiece(id);
  });

  // Top-left header badge returns home
  document.getElementById('brand-home').addEventListener('click', () => {
    engine.recenterHome();
    engine.resetZoom();
  });

  // Bottom-right zoom controls & keyboard shortcuts (+, -, 0)
  document.getElementById('zoom-in').addEventListener('click', () => engine.zoomIn());
  document.getElementById('zoom-out').addEventListener('click', () => engine.zoomOut());
  document.getElementById('zoom-reset').addEventListener('click', () => engine.resetZoom());

  // Escape key exits VOID room -> reading mode -> lifts piece -> returns to board
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Escape') {
        document.activeElement.blur();
      }
      return;
    }
    if (e.key === 'Escape') {
      if (voidRoom && voidRoom.mode !== 'inactive') {
        voidRoom.exit();
      } else if (!reader.articulo.hidden) {
        reader.closeItem();
      } else if (engine.selectedId) {
        engine.deselectPiece();
      }
    } else if (voidRoom && voidRoom.mode !== 'inactive') {
      return;
    } else if (e.key === '+' || e.key === '=') {
      engine.zoomIn();
    } else if (e.key === '-' || e.key === '_') {
      engine.zoomOut();
    } else if (e.key === '0') {
      engine.resetZoom();
    }
  });

  // Refresh HUD bitmap cache after custom web fonts finish loading
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      hud.clearCache();
      if (engine.selectedId) {
        const sec = sectionMap.get(engine.selectedId);
        if (sec) {
          const titleCanvas = document.getElementById('titulo-canvas');
          import('./ui/HudRenderer.js').then(({ renderTitleCanvas }) => {
            renderTitleCanvas(titleCanvas, sec.title);
          });
        }
      }
    });
  }

  // Handle initial deep link and hash changes (same-tab URL navigation / Back-Forward)
  const applyHashRoute = () => {
    const route = parseHashRoute();
    if (route.sectionId && sectionMap.has(route.sectionId)) {
      if (engine.selectedId !== route.sectionId) {
        engine.selectPiece(route.sectionId);
      } else if (route.itemId) {
        const sec = sectionMap.get(route.sectionId);
        const match = sec.items?.find((it) => it.id === route.itemId);
        if (match) reader.openItem(match);
      } else {
        reader.closeItem();
      }
    } else if (engine.selectedId) {
      engine.deselectPiece();
    }
  };

  applyHashRoute();
  window.addEventListener('hashchange', applyHashRoute);

  // Optional quick-preview query flags (?trap opens lid, ?void enters room)
  const params = new URLSearchParams(window.location.search);
  if (params.has('trap') && engine.trap.enabled) {
    engine.trap.lidAngle = 1.85;
  } else if (params.has('void') && voidRoom) {
    engine.paused = true;
    document.body.classList.add('void-active');
    engine.resize();
    voidRoom.enterVoid();
  }

  // Synchronized HUD & VOID room frame loop
  let lastHudTime = performance.now();
  function renderLoop(now) {
    const rawDt = (now - lastHudTime) / 1000;
    const dt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0.0001), 0.05) : 0.016;
    lastHudTime = now;
    if (voidRoom && voidRoom.mode !== 'inactive') {
      voidRoom.update(dt);
      voidRoom.render(engine.lowW, engine.lowH);
    } else if (engine && hud) {
      hud.render(engine.getHudState(), dt);
    }
    requestAnimationFrame(renderLoop);
  }

  engine.start();
  requestAnimationFrame(renderLoop);
}

bootstrap();
