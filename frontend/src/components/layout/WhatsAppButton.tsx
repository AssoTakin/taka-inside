'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FAB_SIZE,
  clampFabPosition,
  defaultFabPosition,
  parseFabPosition,
  type FabPosition,
} from '@/lib/floating-fab';

const PHONE = '33756987473';
const MESSAGE = encodeURIComponent('Bonjour Taka Inside !');
const STORAGE_KEY = 'taka:whatsapp-fab-position';
const DRAG_THRESHOLD = 4;
const TRAIL_SPACING = 12;
const TRAIL_MAX_GHOSTS = 40;
const KEYBOARD_STEP = 24;

export default function WhatsAppButton() {
  const anchorRef = useRef<HTMLAnchorElement>(null);
  const ghostLayerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<FabPosition | null>(null);
  const [dragging, setDragging] = useState(false);
  const suppressClickRef = useRef(false);
  const reduceMotionRef = useRef(false);
  const dragRef = useRef({
    active: false,
    moved: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    currentX: 0,
    currentY: 0,
    lastGhostX: 0,
    lastGhostY: 0,
  });

  const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

  const persist = useCallback((next: FabPosition) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* stockage indisponible (navigation privée) : la position reste valable pour la session */
    }
  }, []);

  const applyPosition = useCallback((next: FabPosition) => {
    const el = anchorRef.current;
    if (el) el.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
  }, []);

  // Position initiale : mémorisée si valide, sinon coin bas-droit.
  useEffect(() => {
    reduceMotionRef.current =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let stored: FabPosition | null = null;
    try {
      stored = parseFabPosition(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      stored = null;
    }
    const next = clampFabPosition(stored ?? defaultFabPosition(viewport()), viewport());
    applyPosition(next);
    setPosition(next);
  }, [applyPosition]);

  // Le viewport change (rotation, clavier mobile, redimensionnement) : on garde le bouton visible.
  useEffect(() => {
    const onResize = () => {
      setPosition((prev) => {
        if (!prev) return prev;
        const next = clampFabPosition(prev, viewport());
        applyPosition(next);
        return next;
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [applyPosition]);

  const spawnTrail = useCallback((x: number, y: number) => {
    if (reduceMotionRef.current) return;
    const layer = ghostLayerRef.current;
    if (!layer) return;
    while (layer.childElementCount >= TRAIL_MAX_GHOSTS) layer.firstElementChild?.remove();

    const ghost = document.createElement('span');
    ghost.className = 'taka-fab-trail';
    ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    const remove = () => ghost.remove();
    ghost.addEventListener('animationend', remove, { once: true });
    window.setTimeout(remove, 700);
    layer.appendChild(ghost);
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      active: true,
      moved: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      currentX: rect.left,
      currentY: rect.top,
      lastGhostX: rect.left,
      lastGhostY: rect.top,
    };
    // Empêche la sélection de texte et le glisser-déposer natif du lien :
    // sans cela, un glissement souris démarre le drag HTML du <a> et le bouton
    // reste immobile.
    event.preventDefault();
    el.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragRef.current;
    if (!state.active || event.pointerId !== state.pointerId) return;

    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;

    if (!state.moved) {
      state.moved = true;
      suppressClickRef.current = true;
      setDragging(true);
    }
    event.preventDefault();

    const next = clampFabPosition(
      { x: state.originX + dx, y: state.originY + dy },
      { width: window.innerWidth, height: window.innerHeight },
    );
    state.currentX = next.x;
    state.currentY = next.y;
    applyPosition(next);

    // Traînée continue : on interpole des empreintes tous les TRAIL_SPACING pixels
    // entre la dernière empreinte et la position courante, même sur un mouvement rapide.
    const trailDx = next.x - state.lastGhostX;
    const trailDy = next.y - state.lastGhostY;
    const trailDist = Math.hypot(trailDx, trailDy);
    if (trailDist >= TRAIL_SPACING) {
      const steps = Math.min(TRAIL_MAX_GHOSTS, Math.floor(trailDist / TRAIL_SPACING));
      for (let step = 1; step <= steps; step += 1) {
        const ratio = (step * TRAIL_SPACING) / trailDist;
        spawnTrail(state.lastGhostX + trailDx * ratio, state.lastGhostY + trailDy * ratio);
      }
      state.lastGhostX = next.x;
      state.lastGhostY = next.y;
    }
  };

  const endDrag = (event: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragRef.current;
    if (!state.active || event.pointerId !== state.pointerId) return;
    state.active = false;
    const el = anchorRef.current;
    if (el?.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);

    if (state.moved) {
      const next = { x: state.currentX, y: state.currentY };
      setPosition(next);
      persist(next);
      // Laisse le temps au click de se propager puis neutralise l'ouverture du lien.
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 350);
    }
    setDragging(false);
  };

  const onClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLAnchorElement>) => {
    const deltas: Record<string, FabPosition> = {
      ArrowLeft: { x: -KEYBOARD_STEP, y: 0 },
      ArrowRight: { x: KEYBOARD_STEP, y: 0 },
      ArrowUp: { x: 0, y: -KEYBOARD_STEP },
      ArrowDown: { x: 0, y: KEYBOARD_STEP },
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    const base = position ?? { x: 0, y: 0 };
    const next = clampFabPosition(
      { x: base.x + delta.x, y: base.y + delta.y },
      { width: window.innerWidth, height: window.innerHeight },
    );
    applyPosition(next);
    setPosition(next);
    persist(next);
  };

  return (
    <>
      <div ref={ghostLayerRef} aria-hidden="true" className="taka-fab-trail-layer" />
      <a
        ref={anchorRef}
        href={`https://wa.me/${PHONE}?text=${MESSAGE}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contacter Taka Inside sur WhatsApp"
        title="WhatsApp — glisser pour déplacer"
        draggable={false}
        onDragStart={(event) => event.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className={`taka-fab fixed left-0 top-0 z-50 flex h-14 w-14 touch-none select-none items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/25 transition-[box-shadow,opacity] duration-200 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] ${
          dragging ? 'cursor-grabbing opacity-95' : 'cursor-grab'
        } ${position ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        style={{ width: FAB_SIZE, height: FAB_SIZE, margin: 0 }}
      >
        <svg className="h-7 w-7" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      </a>
    </>
  );
}
