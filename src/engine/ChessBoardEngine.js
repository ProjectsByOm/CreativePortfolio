import {
  mat4Multiply,
  mat4Ortho,
  mat4LookAt,
  mat4Translate,
  mat4RotateX,
  mat4RotateY,
  mat4RotateZ,
  mat4Invert,
  projectToScreen,
  screenToRay,
  intersectRayPlaneY,
  clamp,
  lerp,
  easeInOutCubic,
} from './math.js';
import { PIECE_BUILDERS, buildGroundQuadGeometry } from './geometries.js';
import { sfx } from './sfx.js';
import {
  BOARD_VERTEX_SHADER,
  BOARD_FRAGMENT_SHADER,
  PIECE_VERTEX_SHADER,
  PIECE_FRAGMENT_SHADER,
} from './shaders.js';

const TILE_SIZE = 1.45;
const PIXEL_SCALE = 2;
const TOPPLE_REST_ANGLE = 1.46; // ~83.6 deg so base edge & collar rest cleanly on y=0
const BASE_PIVOT_RADIUS = 0.44;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${err}`);
  }
  return shader;
}

function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const err = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${err}`);
  }
  return prog;
}

function uploadMesh(gl, geo, hasNormals = true) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geo.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  if (hasNormals) {
    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geo.normals, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  }

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, count: geo.indices.length };
}

export class ChessBoardEngine {
  constructor(canvas, sections, props, callbacks, trapConfig = null) {
    this.canvas = canvas;
    this.callbacks = callbacks || {};
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.paused = false;

    const tg = trapConfig?.grid || [1, 1];
    this.trap = {
      enabled: Boolean(trapConfig?.enabled),
      gridX: tg[0],
      gridZ: tg[1],
      worldX: tg[0] * TILE_SIZE,
      worldZ: tg[1] * TILE_SIZE,
      lidAngle: 0,
      lidVel: 0,
      wasOpen: false,
      hoverLid: false,
      hoverPit: false,
      dragStartLidAngle: 0,
      dragStartClientY: 0,
      closeTimer: 0,
    };

    this.dive = {
      active: false,
      t: 0,
      duration: 1.4,
      startPanX: 0,
      startPanZ: 0,
      startZoom: 1,
    };

    this.bunny = {
      active: false,
      timer: this.reducedMotion ? 999999 : 1.6,
      phase: 'idle', // 'hop' | 'pause' | 'dive'
      hopIdx: 0,
      hopT: 0,
      totalHops: 8,
      startX: -2.2,
      startZ: -2.8,
      fromX: -2.2,
      fromZ: -2.8,
      toX: -2.2,
      toZ: -2.8,
      x: -2.2,
      y: 0,
      z: -2.8,
      yaw: 0,
      pauseT: 0,
      diveT: 0,
    };

    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 not supported');
    }
    this.gl = gl;

    this.boardProg = createProgram(gl, BOARD_VERTEX_SHADER, BOARD_FRAGMENT_SHADER);
    this.pieceProg = createProgram(gl, PIECE_VERTEX_SHADER, PIECE_FRAGMENT_SHADER);

    this.groundMesh = uploadMesh(gl, buildGroundQuadGeometry(90), false);
    this.pieceMeshes = {};
    for (const [key, builder] of Object.entries(PIECE_BUILDERS)) {
      this.pieceMeshes[key] = uploadMesh(gl, builder(), true);
    }

    // Entities = movable interactive chess pieces + decorative props
    this.entities = [
      ...sections.map((sec) => ({
        id: sec.id,
        label: sec.label,
        pieceType: sec.pieceType,
        gridX: sec.grid[0],
        gridZ: sec.grid[1],
        worldX: sec.grid[0] * TILE_SIZE,
        worldZ: sec.grid[1] * TILE_SIZE,
        targetWorldX: sec.grid[0] * TILE_SIZE,
        targetWorldZ: sec.grid[1] * TILE_SIZE,
        liftY: 0,
        targetLiftY: 0,
        swayX: 0,
        swayZ: 0,
        hoverLeanX: 0,
        hoverLeanZ: 0,
        wobbleAngle: 0,
        wobbleVel: 0,
        isLightTile: Math.abs(sec.grid[0] + sec.grid[1]) % 2 === 1,
        interactive: true,
        height: sec.pieceType === 'king' ? 2.28 : sec.pieceType === 'queen' ? 1.98 : sec.pieceType === 'ideas' ? 1.92 : sec.pieceType === 'bishop' ? 1.88 : 1.58,
        hoverProgress: 0,
        toppleAngle: 0,
        toppleVel: 0,
        toppleProgress: 0,
        targetTopple: 0,
        fallAzimuth: -Math.PI * 0.16,
        rollAngle: 0,
        rollVel: 0,
        visibilityScale: 1,
        spinAngle: 0,
      })),
      ...props.map((prop) => ({
        id: prop.id,
        label: '',
        pieceType: prop.pieceType,
        gridX: prop.grid[0],
        gridZ: prop.grid[1],
        worldX: prop.grid[0] * TILE_SIZE,
        worldZ: prop.grid[1] * TILE_SIZE,
        targetWorldX: prop.grid[0] * TILE_SIZE,
        targetWorldZ: prop.grid[1] * TILE_SIZE,
        liftY: 0,
        targetLiftY: 0,
        swayX: 0,
        swayZ: 0,
        hoverLeanX: 0,
        hoverLeanZ: 0,
        wobbleAngle: 0,
        wobbleVel: 0,
        isLightTile: Math.abs(prop.grid[0] + prop.grid[1]) % 2 === 1,
        interactive: false,
        height: 0.35,
        hoverProgress: 0,
        toppleAngle: 0,
        toppleVel: 0,
        toppleProgress: 0,
        targetTopple: 0,
        fallAzimuth: 0,
        rollAngle: 0,
        rollVel: 0,
        visibilityScale: 1,
        spinAngle: 0,
      })),
    ];

    // Camera & pan state
    this.panX = 0;
    this.panZ = 0;
    this.targetPanX = 0;
    this.targetPanZ = 0;
    this.velX = 0;
    this.velZ = 0;
    this.zoomScale = 1.0;
    this.targetZoomScale = 1.0;
    this.minZoom = 0.55;
    this.maxZoom = 2.35;
    this.activePointers = new Map();
    this.pinchStartDist = 0;
    this.pinchStartZoom = 1.0;

    this.spotlightX = 0;
    this.spotlightZ = 0;
    this.targetSpotX = 0;
    this.targetSpotZ = 0;
    this.pointerMoved = false;

    this.selectedId = null;
    this.readingMode = false;
    this.hoveredId = null;
    this.dimensionProgress = 0;
    this.timeSec = 0;

    // Cursor ground-plane velocity tracking for interactive NSEW fall direction
    this.prevCursorGround = null;
    this.cursorVelX = 0;
    this.cursorVelZ = 0;

    // Pointer interaction modes: 'none' | 'pan' | 'drag-piece' | 'nudge-fallen'
    this.dragMode = 'none';
    this.draggedEntity = null;
    this.dragGrabOffsetX = 0;
    this.dragGrabOffsetZ = 0;
    this.dragSnapTile = null;
    this.dragMoved = false;
    this.dragStartClientX = 0;
    this.dragStartClientY = 0;
    this.lastClientX = 0;
    this.lastClientY = 0;
    this.pointerNdcX = -99;
    this.pointerNdcY = -99;

    this.hasPannedAway = false;
    this.vpMatrix = null;
    this.invVpMatrix = null;
    this.lowW = 320;
    this.lowH = 240;
    this.screenProjections = new Map();

    this.resize();
    this._bindEvents();
    this._raf = null;
    this._lastTime = performance.now();
  }

  start() {
    this._lastTime = performance.now();
    const tick = (now) => {
      const rawDt = (now - this._lastTime) / 1000;
      const dt = Number.isFinite(rawDt) ? clamp(rawDt, 0.0001, 0.05) : 0.016;
      this._lastTime = now;
      this.update(dt, now / 1000);
      this.render();
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  destroy() {
    if (this._raf) cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pixelScale = document.body.classList.contains('void-active') ? 2.1 : PIXEL_SCALE;
    this.lowW = Math.max(160, Math.ceil(w / pixelScale));
    this.lowH = Math.max(120, Math.ceil(h / pixelScale));
    this.canvas.width = this.lowW;
    this.canvas.height = this.lowH;
    this.gl.viewport(0, 0, this.lowW, this.lowH);
    if (this.selectedId) {
      const entity = this.entities.find((e) => e.id === this.selectedId);
      if (entity) this._frameSelectedPiece(entity);
    }
  }

  _groundPointFromNDC(ndcX, ndcY, planeY = 0) {
    if (!this.invVpMatrix) return [0, planeY, 0];
    const ray = screenToRay(this.invVpMatrix, ndcX, ndcY);
    return intersectRayPlaneY(ray, planeY);
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    const onPointerDown = (e) => {
      if (this.paused || this.dive.active) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      sfx.unlock();
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2 && !this.selectedId) {
        // Two-finger pinch-to-zoom start
        const pts = [...this.activePointers.values()];
        this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        this.pinchStartZoom = this.targetZoomScale;
        this.dragMode = 'pinch';
        this.draggedEntity = null;
        this.dragSnapTile = null;
        return;
      }

      this._updatePointerNDC(e.clientX, e.clientY);
      this.dragMoved = false;
      this.dragStartClientX = e.clientX;
      this.dragStartClientY = e.clientY;
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;

      const hitId = this._pickPieceAtPointer();
      const hitEntity = hitId ? this.entities.find((item) => item.id === hitId) : null;

      if (this.selectedId) {
        if (hitEntity && hitEntity.id === this.selectedId) {
          // Grabbed the fallen piece: allows subtle physical wobble or click-to-lift
          this.dragMode = 'nudge-fallen';
          this.draggedEntity = hitEntity;
          this.canvas.classList.add('dragging');
        } else {
          this.dragMode = 'none';
        }
      } else if (hitEntity) {
        // Grabbed an upright chess piece on the board -> movable piece drag!
        this.dragMode = 'drag-piece';
        this.draggedEntity = hitEntity;
        const groundHit = this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0);
        this.dragGrabOffsetX = hitEntity.worldX - groundHit[0];
        this.dragGrabOffsetZ = hitEntity.worldZ - groundHit[2];
        this.dragSnapTile = [hitEntity.gridX, hitEntity.gridZ];
        this.canvas.classList.add('dragging');
      } else if (this.trap.enabled && this._isPointerOnPitOrLid()) {
        const hitType = this._isPointerOnPitOrLid();
        if (hitType === 'pit' && this.trap.lidAngle > 0.95) {
          this.dragMode = 'trap-pit';
        } else {
          this.dragMode = 'drag-lid';
          this.trap.dragStartLidAngle = this.trap.lidAngle;
          this.trap.dragStartClientY = e.clientY;
          this.canvas.classList.add('dragging');
        }
      } else {
        // Grabbed empty board -> pan the infinite checkerboard
        this.dragMode = 'pan';
        this.velX = 0;
        this.velZ = 0;
        this.canvas.classList.add('dragging');
      }

      if (this.canvas.setPointerCapture) {
        try { this.canvas.setPointerCapture(e.pointerId); } catch {}
      }
    };

    const onPointerMove = (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.dragMode === 'pinch' && this.activePointers.size >= 2) {
        const pts = [...this.activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        this.setZoom(this.pinchStartZoom * (dist / this.pinchStartDist));
        return;
      }

      this._updatePointerNDC(e.clientX, e.clientY);
      const totalDist = Math.hypot(e.clientX - this.dragStartClientX, e.clientY - this.dragStartClientY);
      if (totalDist > 6) {
        this.dragMoved = true;
      }

      if (this.dragMode === 'drag-piece' && this.draggedEntity && this.dragMoved) {
        const piece = this.draggedEntity;
        piece.targetLiftY = 0.42;

        const groundHit = this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0);
        const nextX = clamp(groundHit[0] + this.dragGrabOffsetX, -12, 12);
        const nextZ = clamp(groundHit[2] + this.dragGrabOffsetZ, -12, 12);

        const vx = nextX - piece.targetWorldX;
        const vz = nextZ - piece.targetWorldZ;
        piece.targetWorldX = nextX;
        piece.targetWorldZ = nextZ;

        // Weighted inertial sway while carrying the piece across the board
        piece.swayX = clamp(lerp(piece.swayX, clamp(-vz * 1.4, -0.35, 0.35), 0.35), -0.35, 0.35);
        piece.swayZ = clamp(lerp(piece.swayZ, clamp(vx * 1.4, -0.35, 0.35), 0.35), -0.35, 0.35);

        const gx = Math.round(nextX / TILE_SIZE);
        const gz = Math.round(nextZ / TILE_SIZE);
        this.dragSnapTile = this._findNearestFreeTile(gx, gz, piece.id);
      } else if (this.dragMode === 'nudge-fallen' && this.draggedEntity && this.dragMoved) {
        // Moving the cursor while holding/pushing the fallen piece in the black dimension
        // steers its fall direction across North/South/East/West + rolls it naturally
        const groundPt = this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0);
        const dx = groundPt[0] - this.draggedEntity.worldX;
        const dz = groundPt[2] - this.draggedEntity.worldZ;
        if (Math.hypot(dx, dz) > 0.12) {
          this.draggedEntity.fallAzimuth = Math.atan2(-dz, dx);
        }
        const sdx = e.clientX - this.lastClientX;
        const sdy = e.clientY - this.lastClientY;
        this.draggedEntity.rollVel += (sdx + sdy) * 0.04;
      } else if (this.dragMode === 'drag-lid' && this.dragMoved) {
        const dy = this.trap.dragStartClientY - e.clientY;
        const dx = this.dragStartClientX - e.clientX;
        const nextAngle = clamp(this.trap.dragStartLidAngle + (dy + dx * 0.5) * 0.015, 0, 1.85);
        this.trap.lidVel = (nextAngle - this.trap.lidAngle) * 18;
        this.trap.lidAngle = nextAngle;
        this.trap.closeTimer = 0;
      } else if (this.dragMode === 'pan' && !this.selectedId) {
        const dx = e.clientX - this.lastClientX;
        const dy = e.clientY - this.lastClientY;
        const isoScale = (this._getOrthoHalfHeight() * 2) / window.innerHeight;
        const worldDx = (-dx * 0.7071 - dy * 1.4142) * isoScale;
        const worldDz = (dx * 0.7071 - dy * 1.4142) * isoScale;

        this.targetPanX = clamp(this.targetPanX + worldDx, -14, 14);
        this.targetPanZ = clamp(this.targetPanZ + worldDz, -14, 14);
        this.panX = this.targetPanX;
        this.panZ = this.targetPanZ;
        this.velX = worldDx * 14;
        this.velZ = worldDz * 14;
      }

      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;
    };

    const onPointerUp = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.dragMode === 'pinch') {
        if (this.activePointers.size < 2) {
          this.dragMode = 'none';
          this.canvas.classList.remove('dragging');
        }
        return;
      }
      if (this.dragMode === 'none') return;
      const mode = this.dragMode;
      const entity = this.draggedEntity;
      const wasDragged = this.dragMoved;

      this.dragMode = 'none';
      this.draggedEntity = null;
      this.dragSnapTile = null;
      this.canvas.classList.remove('dragging');
      this._updatePointerNDC(e.clientX, e.clientY);

      if (mode === 'drag-piece' && entity) {
        entity.targetLiftY = 0;
        if (wasDragged) {
          const [gx, gz] = this._findNearestFreeTile(
            Math.round(entity.targetWorldX / TILE_SIZE),
            Math.round(entity.targetWorldZ / TILE_SIZE),
            entity.id
          );
          entity.gridX = gx;
          entity.gridZ = gz;
          entity.targetWorldX = gx * TILE_SIZE;
          entity.targetWorldZ = gz * TILE_SIZE;
          entity.isLightTile = Math.abs(gx + gz) % 2 === 1;
          // Crisp landing wobble when set down on the square
          entity.wobbleVel += 3.2;
          return;
        }
        // Short click without dragging -> fall/topple naturally away from mouse click!
        const hitPt = this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0.5);
        this._computeFallDirection(entity, hitPt);
        this.selectPiece(entity.id);
        return;
      }

      if (mode === 'drag-lid') {
        if (!wasDragged) {
          if (this.trap.lidAngle < 0.9) {
            this.trap.lidVel = 7.6;
            sfx.playLidOpen();
          } else {
            this.trap.lidVel = -6.2;
          }
        }
        return;
      }

      if (mode === 'trap-pit') {
        if (!wasDragged && this.trap.lidAngle > 0.95) {
          this.startDive();
        }
        return;
      }

      if (mode === 'nudge-fallen' && entity) {
        if (!wasDragged) {
          this.deselectPiece();
        }
        return;
      }

      if (!wasDragged) {
        this._handleClick();
      }
    };

    const onWheel = (e) => {
      if (this.paused || this.dive.active) return;
      e.preventDefault();
      this._updatePointerNDC(e.clientX, e.clientY);

      const beforeHit = !this.selectedId
        ? this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0)
        : null;

      const factor = Math.exp(-e.deltaY * 0.0012);
      const nextZoom = clamp(this.targetZoomScale * factor, this.minZoom, this.maxZoom);
      this.setZoom(nextZoom);

      // Anchor zoom toward cursor world point when browsing the board
      if (beforeHit && !this.selectedId) {
        const zoomRatio = 1 - this.zoomScale / nextZoom;
        const shiftX = (beforeHit[0] - this.targetPanX) * zoomRatio * 0.55;
        const shiftZ = (beforeHit[2] - this.targetPanZ) * zoomRatio * 0.55;
        this.targetPanX = clamp(this.targetPanX + shiftX, -14, 14);
        this.targetPanZ = clamp(this.targetPanZ + shiftZ, -14, 14);
      }
    };

    this.canvas.addEventListener('pointerdown', onPointerDown);
    this.canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  setZoom(nextZoom) {
    const clamped = clamp(nextZoom, this.minZoom, this.maxZoom);
    if (Math.abs(clamped - this.targetZoomScale) > 0.0005) {
      this.targetZoomScale = clamped;
      if (this.callbacks.onZoomChange) {
        this.callbacks.onZoomChange(this.targetZoomScale);
      }
      if (this.selectedId) {
        const entity = this.entities.find((e) => e.id === this.selectedId);
        if (entity) {
          const isMobile = window.innerWidth <= 768;
          if (!isMobile) {
            const aspect = window.innerWidth / Math.max(1, window.innerHeight);
            const halfW = (3.65 / this.targetZoomScale) * aspect;
            const targetNdcX = this.readingMode ? -0.72 : -0.64;
            const fallDirX = Math.cos(entity.fallAzimuth);
            const fallDirZ = -Math.sin(entity.fallAzimuth);
            const fallScreenOffsetX = (fallDirX - fallDirZ) * 0.7071 * (entity.height * 0.32);
            const shiftRight = -targetNdcX * halfW + Math.max(0, fallScreenOffsetX);
            this.targetPanX = entity.worldX + shiftRight * 0.7071 + 0.08 * 0.7071;
            this.targetPanZ = entity.worldZ - shiftRight * 0.7071 + 0.08 * 0.7071;
          }
        }
      }
    }
  }

  zoomIn() {
    this.setZoom(this.targetZoomScale * 1.22);
  }

  zoomOut() {
    this.setZoom(this.targetZoomScale / 1.22);
  }

  resetZoom() {
    this.setZoom(1.0);
  }

  _findNearestFreeTile(gx, gz, selfId) {
    const isOccupied = (x, z) =>
      (this.trap.enabled && x === this.trap.gridX && z === this.trap.gridZ) ||
      this.entities.some((e) => e.id !== selfId && e.gridX === x && e.gridZ === z);

    if (!isOccupied(gx, gz)) return [gx, gz];

    for (let r = 1; r <= 3; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          if (!isOccupied(gx + dx, gz + dz)) return [gx + dx, gz + dz];
        }
      }
    }
    return [gx, gz];
  }

  _computeFallDirection(entity, clickWorld) {
    // Allow full 360-degree North / South / East / West falls driven by cursor movement or click side!
    const speed = Math.hypot(this.cursorVelX, this.cursorVelZ);
    if (speed > 0.35) {
      // Tip in the exact compass direction the user's cursor was moving
      entity.fallAzimuth = Math.atan2(-this.cursorVelZ, this.cursorVelX);
      return;
    }

    const dx = entity.worldX - clickWorld[0];
    const dz = entity.worldZ - clickWorld[2];
    const dist = Math.hypot(dx, dz);
    if (dist > 0.06) {
      // Tip away from whichever side (N/S/E/W) the cursor pressed on the piece
      entity.fallAzimuth = Math.atan2(-dz, dx);
    } else {
      entity.fallAzimuth = -Math.PI * 0.16;
    }
  }

  _updatePointerNDC(clientX, clientY) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
    this.pointerNdcX = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerNdcY = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    this.pointerMoved = true;

    if (this.invVpMatrix) {
      const g = this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0);
      if (Number.isFinite(g[0]) && Number.isFinite(g[2])) {
        if (this.prevCursorGround) {
          const vx = g[0] - this.prevCursorGround[0];
          const vz = g[2] - this.prevCursorGround[2];
          if (Number.isFinite(vx) && Number.isFinite(vz)) {
            this.cursorVelX = lerp(this.cursorVelX, clamp(vx * 18, -30, 30), 0.55);
            this.cursorVelZ = lerp(this.cursorVelZ, clamp(vz * 18, -30, 30), 0.55);
          }
        }
        this.prevCursorGround = [g[0], g[2]];
      }
    }
  }

  _getOrthoHalfHeight() {
    const isMobile = window.innerWidth <= 768;
    const base = isMobile ? 4.45 : 3.65;
    return base / this.zoomScale;
  }

  _computeViewProj() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    let halfH = this._getOrthoHalfHeight();
    const diveT = this.dive.active ? easeInOutCubic(clamp(this.dive.t / this.dive.duration, 0, 1)) : 0;
    if (diveT > 0) {
      halfH = (3.65 / lerp(this.dive.startZoom, 24.0, diveT * diveT));
    }
    const halfW = halfH * aspect;

    const proj = mat4Ortho(-halfW, halfW, -halfH, halfH, -40, 60);
    const dist = 16;
    const pitchFactor = lerp(0.8165, 0.996, diveT);
    const horizFactor = lerp(0.7071, 0.06, diveT);
    const targetY = lerp(0.35, -0.8, diveT);
    const target = [this.panX, targetY, this.panZ];
    const eye = [
      this.panX + dist * horizFactor,
      targetY + dist * pitchFactor,
      this.panZ + dist * horizFactor,
    ];
    const view = mat4LookAt(eye, target, [0, 1, 0]);
    this.vpMatrix = mat4Multiply(proj, view);
    this.invVpMatrix = mat4Invert(this.vpMatrix);
  }

  _isPointerOnPitOrLid() {
    if (!this.trap.enabled || !this.pointerMoved || !this.invVpMatrix || this.selectedId) return null;
    const hit = this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0);
    const dx = hit[0] - this.trap.worldX;
    const dz = hit[2] - this.trap.worldZ;
    const lidRadius = this.trap.hoverLid ? 0.60 : 0.56;
    if (Math.abs(dx) <= lidRadius && Math.abs(dz) <= lidRadius) {
      const pitRadius = this.trap.hoverPit ? 0.48 : 0.42;
      if (Math.abs(dx) <= pitRadius && Math.abs(dz) <= pitRadius && this.trap.lidAngle > 0.95) {
        return 'pit';
      }
      return 'lid';
    }
    return null;
  }

  startDive() {
    if (this.dive.active || this.selectedId) return;
    this.dive.active = true;
    this.dive.t = 0;
    this.dive.startPanX = this.panX;
    this.dive.startPanZ = this.panZ;
    this.dive.startZoom = this.zoomScale;
    this.bunny.active = false;
    sfx.playDive();
  }

  resetFromVoid() {
    this.paused = false;
    this.dive.active = false;
    this.dive.t = 0;
    this.trap.lidAngle = 0;
    this.trap.lidVel = 0;
    this.trap.wasOpen = false;
    this.trap.hoverPit = false;
    this.trap.hoverLid = false;
    this.panX = 0;
    this.panZ = 0;
    this.targetPanX = 0;
    this.targetPanZ = 0;
    this.zoomScale = 1.0;
    this.targetZoomScale = 1.0;
    this.bunny.active = false;
    this.bunny.timer = 22.0;
    this._computeViewProj();
    sfx.setPitWind(false);
    if (this.callbacks.onZoomChange) this.callbacks.onZoomChange(1.0);
  }

  _handleClick() {
    const hitId = this._pickPieceAtPointer();
    if (this.selectedId) {
      if (hitId === this.selectedId) {
        this.deselectPiece();
      }
      return;
    }
    if (hitId) {
      const entity = this.entities.find((e) => e.id === hitId);
      if (entity) {
        const hitPt = this._groundPointFromNDC(this.pointerNdcX, this.pointerNdcY, 0.5);
        this._computeFallDirection(entity, hitPt);
      }
      this.selectPiece(hitId);
    }
  }

  _pickPieceAtPointer() {
    if (!this.pointerMoved || !this.screenProjections.size) return null;
    const px = (this.pointerNdcX * 0.5 + 0.5) * this.lowW;
    const py = (-this.pointerNdcY * 0.5 + 0.5) * this.lowH;

    let bestId = null;
    let bestScore = Infinity;

    for (const entity of this.entities) {
      if (!entity.interactive) continue;
      const proj = this.screenProjections.get(entity.id);
      if (!proj) continue;

      const boxW = (entity.toppleProgress > 0.3 ? 62 : 36) * this.zoomScale;
      const boxH = (entity.toppleProgress > 0.3 ? 44 : 68) * this.zoomScale;
      const cx = proj.centerX;
      const cy = proj.centerY;

      const dx = (px - cx) / boxW;
      const dy = (py - cy) / boxH;
      const dist = dx * dx + dy * dy;
      if (dist <= 1.25 && dist < bestScore) {
        bestScore = dist;
        bestId = entity.id;
      }
    }
    return bestId;
  }

  selectPiece(id) {
    const entity = this.entities.find((e) => e.id === id && e.interactive);
    if (!entity) return;

    const prevId = this.selectedId;
    this.selectedId = id;

    for (const e of this.entities) {
      if (!e.interactive) continue;
      if (e.id === id) {
        if (e.targetTopple === 0) {
          // Give realistic initial tipping impulse + tiny roll
          e.toppleVel = Math.max(e.toppleVel, 1.35);
          e.rollVel += (Math.random() - 0.5) * 2.2;
        }
        e.targetTopple = 1;
      } else {
        e.targetTopple = 0;
      }
    }

    this._frameSelectedPiece(entity);

    if (this.callbacks.onSelect && prevId !== id) {
      this.callbacks.onSelect(id);
    }
  }

  setReadingMode(enabled) {
    this.readingMode = enabled;
    if (this.selectedId) {
      const entity = this.entities.find((e) => e.id === this.selectedId);
      if (entity) this._frameSelectedPiece(entity);
    }
  }

  _frameSelectedPiece(entity) {
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      this.targetPanX = entity.worldX;
      this.targetPanZ = entity.worldZ - 1.4;
      return;
    }

    // Ensure extreme zoom-in doesn't blow the fallen piece into the text column
    if (this.readingMode && this.targetZoomScale > 1.0) {
      this.setZoom(0.95);
    } else if (this.targetZoomScale > 1.15) {
      this.setZoom(1.0);
    }

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const halfH = (3.65 / this.targetZoomScale);
    const halfW = halfH * aspect;

    // Anchor fallen piece + portal strictly inside the left column (18% normal, 14% 3-col reading)
    const targetNdcX = this.readingMode ? -0.72 : -0.64;

    // Compensate if the piece fell East (toward screen-right) so its crown never touches column 2
    const fallDirX = Math.cos(entity.fallAzimuth);
    const fallDirZ = -Math.sin(entity.fallAzimuth);
    const fallScreenOffsetX = (fallDirX - fallDirZ) * 0.7071 * (entity.height * 0.32);

    const shiftRight = -targetNdcX * halfW + Math.max(0, fallScreenOffsetX);
    const shiftDown = 0.08;
    this.targetPanX = entity.worldX + shiftRight * 0.7071 + shiftDown * 0.7071;
    this.targetPanZ = entity.worldZ - shiftRight * 0.7071 + shiftDown * 0.7071;
  }

  deselectPiece() {
    if (!this.selectedId) return;
    const entity = this.entities.find((e) => e.id === this.selectedId);
    if (entity) {
      entity.wobbleVel = 2.6;
    }
    this.selectedId = null;
    this.readingMode = false;
    for (const e of this.entities) {
      e.targetTopple = 0;
    }
    this.targetPanX = 0;
    this.targetPanZ = 0;
    if (this.callbacks.onDeselect) {
      this.callbacks.onDeselect();
    }
  }

  recenterHome() {
    if (this.selectedId) {
      this.deselectPiece();
    } else {
      this.targetPanX = 0;
      this.targetPanZ = 0;
    }
  }

  update(dt, timeSec) {
    if (this.paused) return;
    this.timeSec = timeSec;

    if (this.dive.active) {
      this.dive.t += dt;
      const p = easeInOutCubic(clamp(this.dive.t / this.dive.duration, 0, 1));
      this.panX = lerp(this.dive.startPanX, this.trap.worldX, p);
      this.panZ = lerp(this.dive.startPanZ, this.trap.worldZ, p);
      this._computeViewProj();
      if (this.dive.t >= this.dive.duration) {
        this.paused = true;
        if (this.callbacks.onStartTunnel) {
          this.callbacks.onStartTunnel();
        }
      }
      return;
    }

    this._updateTrapAndBunny(dt);

    // Decay cursor ground velocity when mouse pauses
    const velDecay = Math.exp(-9.0 * dt);
    this.cursorVelX *= velDecay;
    this.cursorVelZ *= velDecay;

    const targetDim = this.selectedId ? 1.0 : 0.0;
    const dimLerp = this.reducedMotion ? 1 : 1 - Math.exp(-4.8 * dt);
    this.dimensionProgress = lerp(this.dimensionProgress, targetDim, dimLerp);
    if (this.dragMode !== 'pan' && !this.selectedId) {
      if (Math.abs(this.velX) > 0.001 || Math.abs(this.velZ) > 0.001) {
        this.targetPanX = clamp(this.targetPanX + this.velX * dt, -14, 14);
        this.targetPanZ = clamp(this.targetPanZ + this.velZ * dt, -14, 14);
        const damping = Math.exp(-8.5 * dt);
        this.velX *= damping;
        this.velZ *= damping;
      }
    }

    const panLerp = this.reducedMotion ? 1 : 1 - Math.exp(-5.5 * dt);
    this.panX = lerp(this.panX, this.targetPanX, panLerp);
    this.panZ = lerp(this.panZ, this.targetPanZ, panLerp);

    const zoomLerp = this.reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
    this.zoomScale = lerp(this.zoomScale, this.targetZoomScale, zoomLerp);

    const panDist = Math.hypot(this.panX, this.panZ);
    const nowPannedAway = panDist > 1.35;
    if (nowPannedAway !== this.hasPannedAway) {
      this.hasPannedAway = nowPannedAway;
      if (this.callbacks.onPanStateChange) {
        this.callbacks.onPanStateChange(nowPannedAway);
      }
    }

    this._computeViewProj();

    // Update spotlight target (follows dragged piece, selected piece, or cursor)
    if (this.dragMode === 'drag-piece' && this.draggedEntity) {
      this.targetSpotX = this.draggedEntity.worldX;
      this.targetSpotZ = this.draggedEntity.worldZ;
    } else if (this.selectedId) {
      const sel = this.entities.find((e) => e.id === this.selectedId);
      if (sel) {
        this.targetSpotX = sel.worldX;
        this.targetSpotZ = sel.worldZ;
      }
    } else if (this.pointerMoved && this.invVpMatrix) {
      const ray = screenToRay(this.invVpMatrix, this.pointerNdcX, this.pointerNdcY);
      const hit = intersectRayPlaneY(ray, 0);
      this.targetSpotX = hit[0];
      this.targetSpotZ = hit[2];
    } else {
      this.targetSpotX = this.panX;
      this.targetSpotZ = this.panZ;
    }

    const spotLerp = this.reducedMotion ? 1 : 1 - Math.exp(-12 * dt);
    this.spotlightX = lerp(this.spotlightX, this.targetSpotX, spotLerp);
    this.spotlightZ = lerp(this.spotlightZ, this.targetSpotZ, spotLerp);

    // Simulate realistic rigid-body topple, bounce, lift, drag-sway & landing wobble per piece
    for (const e of this.entities) {
      const moveLerp = this.reducedMotion ? 1 : 1 - Math.exp(-18 * dt);
      e.worldX = lerp(e.worldX, e.targetWorldX, moveLerp);
      e.worldZ = lerp(e.worldZ, e.targetWorldZ, moveLerp);

      const liftLerp = this.reducedMotion ? 1 : 1 - Math.exp(-16 * dt);
      e.liftY = lerp(e.liftY, e.targetLiftY, liftLerp);

      if (!(this.dragMode === 'drag-piece' && this.draggedEntity === e)) {
        const swayDecay = Math.exp(-10 * dt);
        e.swayX *= swayDecay;
        e.swayZ *= swayDecay;
      }

      // Landing / upright spring wobble
      const wobbleAcc = -95 * e.wobbleAngle - 9.5 * e.wobbleVel;
      e.wobbleVel += wobbleAcc * dt;
      e.wobbleAngle += e.wobbleVel * dt;

      // Rigid-body gravity topple + impact bounce
      if (this.reducedMotion) {
        e.toppleAngle = e.targetTopple * TOPPLE_REST_ANGLE;
        e.toppleVel = 0;
      } else if (e.targetTopple > 0.5) {
        // Falling forward around base rim under gravity
        if (e.toppleAngle < TOPPLE_REST_ANGLE || Math.abs(e.toppleVel) > 0.05) {
          const grav = 22.0 * Math.sin(Math.max(0.24, e.toppleAngle));
          e.toppleVel += grav * dt;
          e.toppleAngle += e.toppleVel * dt;

          if (e.toppleAngle >= TOPPLE_REST_ANGLE) {
            e.toppleAngle = TOPPLE_REST_ANGLE;
            if (e.toppleVel > 0.45) {
              sfx.playPieceDrop(Math.min(1, Math.max(0.2, Math.abs(e.toppleVel) / 6)));
              e.toppleVel = -e.toppleVel * 0.28;
              e.rollVel += (Math.random() - 0.5) * 1.4;
            } else {
              e.toppleVel = 0;
            }
          }
        }
      } else {
        // Lifting upright cleanly with smooth spring
        if (e.toppleAngle > 0.002 || Math.abs(e.toppleVel) > 0.01) {
          const liftAcc = -58 * e.toppleAngle - 11.5 * e.toppleVel;
          e.toppleVel += liftAcc * dt;
          e.toppleAngle = Math.max(0, e.toppleAngle + e.toppleVel * dt);
          if (e.toppleAngle <= 0.001 && Math.abs(e.toppleVel) < 0.05) {
            e.toppleAngle = 0;
            e.toppleVel = 0;
          }
        }
        e.rollAngle = lerp(e.rollAngle, 0, 1 - Math.exp(-8 * dt));
      }

      // Damped roll while fallen
      e.rollAngle += e.rollVel * dt;
      e.rollVel *= Math.exp(-6.5 * dt);
      e.rollAngle = clamp(e.rollAngle, -0.85, 0.85);

      e.toppleProgress = clamp(e.toppleAngle / TOPPLE_REST_ANGLE, 0, 1);

      const targetVis = this.selectedId ? (e.id === this.selectedId ? 1 : 0.0) : 1;
      e.visibilityScale = lerp(e.visibilityScale, targetVis, this.reducedMotion ? 1 : 1 - Math.exp(-7.5 * dt));

      // Interactive hover micro-lean toward cursor movement direction (N/S/E/W responsiveness)
      if (!this.reducedMotion && !this.selectedId && e.id === this.hoveredId && this.dragMode === 'none') {
        const vx = Number.isFinite(this.cursorVelX) ? this.cursorVelX : 0;
        const vz = Number.isFinite(this.cursorVelZ) ? this.cursorVelZ : 0;
        const targetLeanX = clamp(vz * 0.04, -0.24, 0.24);
        const targetLeanZ = clamp(-vx * 0.04, -0.24, 0.24);
        e.hoverLeanX = lerp(Number.isFinite(e.hoverLeanX) ? e.hoverLeanX : 0, targetLeanX, 1 - Math.exp(-12 * dt));
        e.hoverLeanZ = lerp(Number.isFinite(e.hoverLeanZ) ? e.hoverLeanZ : 0, targetLeanZ, 1 - Math.exp(-12 * dt));
      } else {
        e.hoverLeanX = lerp(Number.isFinite(e.hoverLeanX) ? e.hoverLeanX : 0, 0, 1 - Math.exp(-10 * dt));
        e.hoverLeanZ = lerp(Number.isFinite(e.hoverLeanZ) ? e.hoverLeanZ : 0, 0, 1 - Math.exp(-10 * dt));
      }

      if (e.pieceType === 'ideas') {
        e.spinAngle = timeSec * 0.65;
      }

      const fallDirX = Math.cos(e.fallAzimuth);
      const fallDirZ = -Math.sin(e.fallAzimuth);
      const topY = e.liftY + e.height * Math.cos(e.toppleAngle * 0.92);
      const midOffset = Math.sin(e.toppleAngle) * (e.height * 0.46);

      const baseScreen = projectToScreen(this.vpMatrix, [e.worldX, e.liftY + 0.15, e.worldZ], this.lowW, this.lowH);
      const topScreen = projectToScreen(this.vpMatrix, [e.worldX, Math.max(0.45, topY), e.worldZ], this.lowW, this.lowH);
      const midScreen = projectToScreen(
        this.vpMatrix,
        [e.worldX + fallDirX * midOffset, e.liftY + Math.max(0.28, topY * 0.5), e.worldZ + fallDirZ * midOffset],
        this.lowW,
        this.lowH
      );

      this.screenProjections.set(e.id, {
        baseX: baseScreen.x,
        baseY: baseScreen.y,
        topX: topScreen.x,
        topY: topScreen.y,
        centerX: midScreen.x,
        centerY: midScreen.y,
        toppleProgress: e.toppleProgress,
        isLightTile: e.isLightTile,
      });
    }

    const hovered = this.dragMode === 'none' ? this._pickPieceAtPointer() : null;
    const trapHit = !hovered && this.dragMode === 'none' ? this._isPointerOnPitOrLid() : null;
    this.trap.hoverLid = trapHit === 'lid';
    this.trap.hoverPit = trapHit === 'pit';
    sfx.setPitWind(this.trap.hoverPit && this.trap.lidAngle > 0.95);

    if (hovered !== this.hoveredId) {
      this.hoveredId = hovered;
    }
    this.canvas.classList.toggle('hovering', Boolean(hovered || trapHit));

    for (const e of this.entities) {
      const targetHover = e.id === this.hoveredId || e.id === this.selectedId || e === this.draggedEntity ? 1 : 0;
      e.hoverProgress = lerp(e.hoverProgress, targetHover, 1 - Math.exp(-12 * dt));
    }
  }

  _updateTrapAndBunny(dt) {
    if (!this.trap.enabled) return;

    // Lid hinge physics (0 = shut, 1.85 rad = ~106 deg open)
    if (this.dragMode !== 'drag-lid') {
      if (this.trap.lidAngle > 0.002 || Math.abs(this.trap.lidVel) > 0.01) {
        // Gravity pulls closed if below balance (< 1.25), rests open against stop at 1.85
        if (this.trap.lidAngle < 1.25) {
          this.trap.lidVel -= 14.0 * dt;
        } else {
          this.trap.lidVel += 4.5 * dt;
        }
        this.trap.lidAngle += this.trap.lidVel * dt;

        if (this.trap.lidAngle >= 1.85) {
          this.trap.lidAngle = 1.85;
          if (this.trap.lidVel > 0.3) {
            this.trap.lidVel = -this.trap.lidVel * 0.25;
          } else {
            this.trap.lidVel = 0;
          }
        } else if (this.trap.lidAngle <= 0) {
          this.trap.lidAngle = 0;
          if (this.trap.lidVel < -1.2) {
            sfx.playLidClose();
            this.trap.lidVel = -this.trap.lidVel * 0.2;
          } else {
            this.trap.lidVel = 0;
          }
        }
      }
    }

    if (this.trap.closeTimer > 0) {
      this.trap.closeTimer -= dt;
      if (this.trap.closeTimer <= 0 && this.trap.lidAngle > 0.5) {
        this.trap.lidVel = -5.8;
      }
    }

    // White Bunny Clue State Machine
    if (this.selectedId || this.reducedMotion) return;

    if (!this.bunny.active) {
      this.bunny.timer -= dt;
      if (this.bunny.timer <= 0) {
        this.bunny.active = true;
        this.bunny.phase = 'hop';
        this.bunny.hopIdx = 0;
        this.bunny.hopT = 0;
        this.bunny.fromX = this.bunny.startX;
        this.bunny.fromZ = this.bunny.startZ;
        const step = 1 / this.bunny.totalHops;
        const targetEdgeX = this.trap.worldX + 0.1;
        const targetEdgeZ = this.trap.worldZ - 0.72;
        this.bunny.toX = lerp(this.bunny.startX, targetEdgeX, step);
        this.bunny.toZ = lerp(this.bunny.startZ, targetEdgeZ, step);
        this.bunny.x = this.bunny.startX;
        this.bunny.z = this.bunny.startZ;
        this.bunny.y = 0;
        this.bunny.yaw = Math.atan2(targetEdgeX - this.bunny.startX, targetEdgeZ - this.bunny.startZ);
      }
      return;
    }

    const targetEdgeX = this.trap.worldX + 0.1;
    const targetEdgeZ = this.trap.worldZ - 0.72;

    if (this.bunny.phase === 'hop') {
      this.bunny.hopT += dt * 3.4;
      if (this.bunny.hopT >= 1) {
        this.bunny.hopT = 0;
        this.bunny.hopIdx += 1;
        sfx.playBunnyHop();
        if (this.bunny.hopIdx >= this.bunny.totalHops) {
          this.bunny.x = targetEdgeX;
          this.bunny.z = targetEdgeZ;
          this.bunny.y = 0;
          this.bunny.phase = 'pause';
          this.bunny.pauseT = 0.28;
          return;
        }
        this.bunny.fromX = this.bunny.toX;
        this.bunny.fromZ = this.bunny.toZ;
        const nextFrac = (this.bunny.hopIdx + 1) / this.bunny.totalHops;
        this.bunny.toX = lerp(this.bunny.startX, targetEdgeX, nextFrac);
        this.bunny.toZ = lerp(this.bunny.startZ, targetEdgeZ, nextFrac);
      }
      const u = this.bunny.hopT;
      this.bunny.x = lerp(this.bunny.fromX, this.bunny.toX, u);
      this.bunny.z = lerp(this.bunny.fromZ, this.bunny.toZ, u);
      this.bunny.y = Math.sin(u * Math.PI) * 0.38;
    } else if (this.bunny.phase === 'pause') {
      this.bunny.pauseT -= dt;
      if (this.bunny.pauseT <= 0) {
        // Kick open the trap door lid and dive in!
        this.trap.lidVel = 8.4;
        sfx.playLidOpen();
        sfx.playPiuSound();
        this.bunny.phase = 'dive';
        this.bunny.diveT = 0;
      }
    } else if (this.bunny.phase === 'dive') {
      this.bunny.diveT += dt * 1.45;
      const u = clamp(this.bunny.diveT, 0, 1);
      this.bunny.x = lerp(targetEdgeX, this.trap.worldX, Math.min(1, u * 1.2));
      this.bunny.z = lerp(targetEdgeZ, this.trap.worldZ, Math.min(1, u * 1.2));
      this.bunny.y = Math.sin(u * Math.PI * 0.85) * 0.68 - u * u * 2.2;
      if (u >= 1) {
        this.bunny.active = false;
        this.bunny.phase = 'idle';
        this.bunny.timer = 10;
        this.trap.closeTimer = 1.1;
      }
    }
  }

  _buildEntityModelMatrix(entity) {
    // World translation + carried lift height
    const tWorld = mat4Translate(entity.worldX, entity.liftY, entity.worldZ);

    // Rigid-body edge-pivot topple around fallAzimuth
    const rotAzimuth = mat4RotateY(entity.fallAzimuth);
    const rotAzimuthInv = mat4RotateY(-entity.fallAzimuth);
    const pivotOut = mat4Translate(BASE_PIVOT_RADIUS, 0, 0);
    const pivotBack = mat4Translate(-BASE_PIVOT_RADIUS, 0, 0);
    const tipTilt = mat4RotateZ(-entity.toppleAngle);

    // Physical roll on the ground + drag sway / hover lean / landing wobble
    const roll = mat4RotateY(entity.rollAngle + entity.spinAngle);
    const sway = mat4Multiply(
      mat4RotateX(entity.swayX + entity.hoverLeanX + entity.wobbleAngle * 0.14),
      mat4RotateZ(entity.swayZ + entity.hoverLeanZ + entity.wobbleAngle * 0.1)
    );

    let m = mat4Multiply(tWorld, rotAzimuth);
    m = mat4Multiply(m, pivotOut);
    m = mat4Multiply(m, tipTilt);
    m = mat4Multiply(m, pivotBack);
    m = mat4Multiply(m, rotAzimuthInv);
    m = mat4Multiply(m, sway);
    m = mat4Multiply(m, roll);
    return m;
  }

  render() {
    if (this.paused || !this.vpMatrix) return;
    const gl = this.gl;
    gl.clearColor(12 / 255, 12 / 255, 14 / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    const selectedEntity = this.selectedId ? this.entities.find((e) => e.id === this.selectedId) : null;
    const homeCenterX = selectedEntity ? selectedEntity.worldX : 0;
    const homeCenterZ = selectedEntity ? selectedEntity.worldZ : 0;

    // 1. Render Infinite Dithered Isometric Checkerboard
    gl.useProgram(this.boardProg);
    gl.bindVertexArray(this.groundMesh.vao);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.boardProg, 'uViewProj'), false, this.vpMatrix);
    gl.uniform2f(gl.getUniformLocation(this.boardProg, 'uCameraCenterXZ'), this.panX, this.panZ);
    gl.uniform2f(gl.getUniformLocation(this.boardProg, 'uSpotlight'), this.spotlightX, this.spotlightZ);
    gl.uniform1f(gl.getUniformLocation(this.boardProg, 'uSpotRadius'), this.selectedId ? 2.65 : 2.75);
    gl.uniform2f(gl.getUniformLocation(this.boardProg, 'uHomeCenter'), homeCenterX, homeCenterZ);
    gl.uniform1f(gl.getUniformLocation(this.boardProg, 'uBoardAura'), this.selectedId ? 0.0 : 1.0);
    gl.uniform1f(gl.getUniformLocation(this.boardProg, 'uDimension'), this.dimensionProgress);
    gl.uniform1f(gl.getUniformLocation(this.boardProg, 'uTime'), this.timeSec);
    gl.uniform1f(gl.getUniformLocation(this.boardProg, 'uTrapEnabled'), this.trap.enabled ? 1.0 : 0.0);
    gl.uniform2f(gl.getUniformLocation(this.boardProg, 'uTrapGrid'), this.trap.gridX, this.trap.gridZ);

    const hasSnap = this.dragMode === 'drag-piece' && this.dragSnapTile && this.dragMoved ? 1.0 : 0.0;
    gl.uniform1f(gl.getUniformLocation(this.boardProg, 'uHasDragTile'), hasSnap);
    if (hasSnap > 0.5) {
      gl.uniform2f(gl.getUniformLocation(this.boardProg, 'uDragTile'), this.dragSnapTile[0], this.dragSnapTile[1]);
    } else {
      gl.uniform2f(gl.getUniformLocation(this.boardProg, 'uDragTile'), 0, 0);
    }

    const shadowEntities = this.entities.slice(0, 10);
    const shadowPos = new Float32Array(20);
    const shadowParams = new Float32Array(40);
    shadowEntities.forEach((e, i) => {
      shadowPos[i * 2] = e.worldX;
      shadowPos[i * 2 + 1] = e.worldZ;
      shadowParams[i * 4] = Math.cos(e.fallAzimuth);
      shadowParams[i * 4 + 1] = -Math.sin(e.fallAzimuth);
      shadowParams[i * 4 + 2] = e.toppleProgress;
      const liftShrink = Math.max(0.65, 1.0 - e.liftY * 0.45);
      shadowParams[i * 4 + 3] = (e.interactive ? 0.52 : 0.54) * liftShrink;
    });

    gl.uniform1i(gl.getUniformLocation(this.boardProg, 'uShadowCount'), shadowEntities.length);
    gl.uniform2fv(gl.getUniformLocation(this.boardProg, 'uShadowPos'), shadowPos);
    gl.uniform4fv(gl.getUniformLocation(this.boardProg, 'uShadowParams'), shadowParams);

    gl.drawElements(gl.TRIANGLES, this.groundMesh.count, gl.UNSIGNED_SHORT, 0);

    // 2. Render 3D Chess Pieces & Props with Bayer Dithering
    gl.useProgram(this.pieceProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.pieceProg, 'uViewProj'), false, this.vpMatrix);
    gl.uniform2f(gl.getUniformLocation(this.pieceProg, 'uSpotlight'), this.spotlightX, this.spotlightZ);
    gl.uniform1f(gl.getUniformLocation(this.pieceProg, 'uSpotRadius'), this.selectedId ? 2.65 : 2.75);
    gl.uniform2f(gl.getUniformLocation(this.pieceProg, 'uHomeCenter'), homeCenterX, homeCenterZ);

    const locModel = gl.getUniformLocation(this.pieceProg, 'uModel');
    const locHover = gl.getUniformLocation(this.pieceProg, 'uHoverBoost');
    const locVis = gl.getUniformLocation(this.pieceProg, 'uVisibilityScale');
    const locKind = gl.getUniformLocation(this.pieceProg, 'uRenderKind');
    gl.uniform1f(gl.getUniformLocation(this.pieceProg, 'uDimension'), this.dimensionProgress);

    for (const entity of this.entities) {
      if (entity.visibilityScale < 0.05) continue;
      const mesh = this.pieceMeshes[entity.pieceType];
      if (!mesh) continue;
      gl.bindVertexArray(mesh.vao);
      gl.uniformMatrix4fv(locModel, false, this._buildEntityModelMatrix(entity));
      gl.uniform1f(locHover, entity.hoverProgress);
      gl.uniform1f(locVis, entity.visibilityScale);
      gl.uniform1f(locKind, 0.0);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    // 3. Render 3D Trap Door Pit, Hinged Lid & White Bunny
    const boardVis = 1.0 - this.dimensionProgress;
    if (this.trap.enabled && boardVis > 0.05) {
      const pitMesh = this.pieceMeshes.trapPit;
      if (pitMesh) {
        gl.bindVertexArray(pitMesh.vao);
        gl.uniformMatrix4fv(locModel, false, mat4Translate(this.trap.worldX, 0, this.trap.worldZ));
        gl.uniform1f(locHover, 0.0);
        gl.uniform1f(locVis, boardVis);
        gl.uniform1f(locKind, 1.0);
        gl.drawElements(gl.TRIANGLES, pitMesh.count, gl.UNSIGNED_SHORT, 0);
      }

      const lidMesh = this.pieceMeshes.trapLid;
      if (lidMesh) {
        const lidModel = mat4Multiply(
          mat4Translate(this.trap.worldX - 0.53, 0, this.trap.worldZ),
          mat4RotateZ(this.trap.lidAngle)
        );
        gl.bindVertexArray(lidMesh.vao);
        gl.uniformMatrix4fv(locModel, false, lidModel);
        gl.uniform1f(locHover, this.trap.hoverLid ? 1.0 : 0.0);
        gl.uniform1f(locVis, boardVis);
        gl.uniform1f(locKind, 3.0);
        gl.drawElements(gl.TRIANGLES, lidMesh.count, gl.UNSIGNED_SHORT, 0);
      }

      if (this.bunny.active && this.pieceMeshes.bunny) {
        const bunnyModel = mat4Multiply(
          mat4Translate(this.bunny.x, this.bunny.y, this.bunny.z),
          mat4RotateY(this.bunny.yaw)
        );
        gl.bindVertexArray(this.pieceMeshes.bunny.vao);
        gl.uniformMatrix4fv(locModel, false, bunnyModel);
        gl.uniform1f(locHover, 0.5);
        gl.uniform1f(locVis, boardVis);
        gl.uniform1f(locKind, 2.0);
        gl.drawElements(gl.TRIANGLES, this.pieceMeshes.bunny.count, gl.UNSIGNED_SHORT, 0);
      }
    }

    gl.bindVertexArray(null);
  }

  getHudState() {
    return {
      lowW: this.lowW,
      lowH: this.lowH,
      selectedId: this.selectedId,
      hoveredId: this.hoveredId,
      draggedId: this.dragMode === 'drag-piece' && this.draggedEntity ? this.draggedEntity.id : null,
      hasPannedAway: this.hasPannedAway,
      hideAll: this.paused || this.dive.active,
      entities: this.entities.filter((e) => e.interactive).map((e) => ({
        id: e.id,
        label: e.label,
        proj: this.screenProjections.get(e.id),
      })),
    };
  }
}
