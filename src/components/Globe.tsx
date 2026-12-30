import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { geoArea, geoCentroid, geoContains, geoDistance, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry, Polygon } from 'geojson';
import type { Topology, GeometryCollection } from 'topojson-specification';

type Props = { a2?: string };
type Nation = Feature<Geometry, Props>;

export interface GlobeProps {
  selected?: string;
  prayed: Record<string, number>;
  isPrepared: (a2: string) => boolean;
  nameOf: (a2: string) => string;
  onSelect: (a2: string) => void;
}

const TILT_LIMIT = 55;
const START: [number, number] = [-12, -32]; // Europe and Africa facing the viewer
/** The idle spin waits until the page has settled, so it never competes with loading. */
const SPIN_DELAY_MS = 5000;
const SPIN_FRAME_MS = 33; // ~30 fps is plenty for a slow drift and saves battery
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let worldPromise: Promise<Nation[]> | null = null;
function loadWorld(): Promise<Nation[]> {
  worldPromise ??= fetch(`${import.meta.env.BASE_URL}data/world-110m.json`)
    .then((r) => r.json() as Promise<Topology<{ countries: GeometryCollection<Props> }>>)
    .then((topo) => (feature(topo, topo.objects.countries) as FeatureCollection<Geometry, Props>).features);
  return worldPromise;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clampTilt = (v: number) => Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, v));

/** Centre of a nation's largest landmass, not of all its islands and territories together. */
function mainCentroid(n: Nation): [number, number] {
  const g = n.geometry;
  if (g.type !== 'MultiPolygon') return geoCentroid(n);
  let best: Polygon | null = null;
  let bestArea = -1;
  for (const coordinates of g.coordinates) {
    const p: Polygon = { type: 'Polygon', coordinates };
    const a = geoArea(p);
    if (a > bestArea) {
      bestArea = a;
      best = p;
    }
  }
  return best ? geoCentroid(best) : geoCentroid(n);
}

/** Canvas needs real colour strings; read them from the shared design tokens. */
function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    ready: v('--land-ready'),
    readyHover: v('--land-ready-hover'),
    soon: v('--land-soon'),
    soonHover: v('--land-soon-hover'),
    prayed: v('--gold'),
    prayedHover: v('--gold-bright'),
    selected: v('--land-selected'),
    edge: v('--land-edge'),
  };
}

export default function Globe({ selected, prayed, isPrepared, nameOf, onSelect }: GlobeProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const beacon = useRef<HTMLDivElement>(null);
  const rot = useRef<[number, number]>([...START]);
  const idleUntil = useRef(0);
  const flight = useRef<{ from: [number, number]; to: [number, number]; start: number; dur: number } | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; target: string | null; id: number } | null>(null);
  const beaconAt = useRef<[number, number] | null>(null);
  const hoverA2 = useRef<string | null>(null);
  const visible = useRef(true);
  const initializedSelection = useRef(false);

  const [size, setSize] = useState(0);
  const [nations, setNations] = useState<Nation[]>([]);
  const [tip, setTip] = useState<{ a2: string; x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    loadWorld().then((n) => alive && setNations(n));
    return () => {
      alive = false;
    };
  }, []);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize(Math.floor(Math.min(e.contentRect.width, e.contentRect.height))));
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting));
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const projection = useMemo(() => geoOrthographic().precision(0.8), []);
  const radius = size * 0.46;
  const palette = useMemo(() => (typeof document === 'undefined' ? null : readPalette()), []);

  // Latest colour inputs, read inside draw() without re-creating it.
  const look = useRef({ selected, prayed, isPrepared });
  look.current = { selected, prayed, isPrepared };

  const draw = useCallback(() => {
    const cv = canvas.current;
    if (!cv || !size || !palette) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(size * dpr);
    if (cv.width !== px) {
      cv.width = px;
      cv.height = px;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    projection.scale(radius).translate([size / 2, size / 2]).rotate(rot.current);
    const path = geoPath(projection, ctx);
    const { selected: sel, prayed: done, isPrepared: ready } = look.current;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = palette.edge;
    ctx.lineWidth = 0.5;

    const soonBucket: Nation[] = [];
    const readyBucket: Nation[] = [];
    const prayedBucket: Nation[] = [];
    let hoveredNation: { nation: Nation; fill: string } | undefined;
    let selectedNation: Nation | undefined;

    for (const n of nations) {
      const a2 = n.properties.a2;
      if (a2 && a2 === sel) {
        selectedNation = n;
        continue;
      }
      if (!a2) {
        soonBucket.push(n);
        continue;
      }
      const hover = a2 === hoverA2.current;
      if (done[a2]) {
        if (hover) hoveredNation = { nation: n, fill: palette.prayedHover };
        else prayedBucket.push(n);
      } else if (ready(a2)) {
        if (hover) hoveredNation = { nation: n, fill: palette.readyHover };
        else readyBucket.push(n);
      } else {
        if (hover) hoveredNation = { nation: n, fill: palette.soonHover };
        else soonBucket.push(n);
      }
    }

    const paintBucket = (bucket: readonly Nation[], fill: string) => {
      if (!bucket.length) return;
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (const n of bucket) path(n);
      ctx.fill();
      ctx.stroke();
    };

    paintBucket(soonBucket, palette.soon);
    paintBucket(readyBucket, palette.ready);
    paintBucket(prayedBucket, palette.prayed);

    if (hoveredNation) {
      ctx.fillStyle = hoveredNation.fill;
      ctx.beginPath();
      path(hoveredNation.nation);
      ctx.fill();
      ctx.stroke();
    }

    if (selectedNation) {
      ctx.beginPath();
      path(selectedNation);
      ctx.fillStyle = palette.selected;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.95)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    const b = beacon.current;
    const at = beaconAt.current;
    if (b) {
      const facing = at && geoDistance(at, [-rot.current[0], -rot.current[1]]) < Math.PI / 2 - 0.12;
      const xy = facing ? projection(at) : null;
      if (xy) {
        b.style.transform = `translate(${xy[0].toFixed(1)}px, ${xy[1].toFixed(1)}px)`;
        b.style.visibility = 'visible';
      } else {
        b.style.visibility = 'hidden';
      }
    }
  }, [nations, palette, projection, radius, size]);

  const prevSelected = useRef(selected);

  // Redraw when the picture changes: data, size, selection or prayed nations.
  useLayoutEffect(() => {
    if (nations.length && !initializedSelection.current) {
      initializedSelection.current = true;
      prevSelected.current = selected;
      const n = selected ? nations.find((x) => x.properties.a2 === selected) : undefined;
      beaconAt.current = n ? mainCentroid(n) : null;
      if (beaconAt.current) {
        const [lon, lat] = beaconAt.current;
        rot.current = [-lon, clampTilt(-lat)];
      }
      flight.current = null;
    }
    draw();
  }, [draw, nations, selected, prayed]);

  // Turn the chosen nation to face the viewer when changed after initial load.
  useEffect(() => {
    if (!nations.length) return;
    if (prevSelected.current === selected) return;
    prevSelected.current = selected;

    const n = selected ? nations.find((x) => x.properties.a2 === selected) : undefined;
    const hadBeacon = beaconAt.current !== null;
    beaconAt.current = n ? mainCentroid(n) : null;
    if (!n) {
      if (hadBeacon) draw();
      return;
    }
    const [lon, lat] = beaconAt.current!;
    const from = rot.current;
    let toL = -lon;
    // Take the short way round.
    while (toL - from[0] > 180) toL -= 360;
    while (toL - from[0] < -180) toL += 360;
    const to: [number, number] = [toL, clampTilt(-lat)];
    if (reducedMotion()) {
      rot.current = to;
      draw();
      return;
    }
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
    flight.current = { from: [...from], to, start: performance.now(), dur: 650 + Math.min(dist, 180) * 4 };
  }, [selected, nations, draw]);

  // One animation loop: flights to a chosen nation, and a slow idle drift.
  useEffect(() => {
    if (!nations.length || !size) return;
    let raf = 0;
    let spinTimer: ReturnType<typeof setTimeout> | null = null;
    let last = performance.now();
    let lastSpinDraw = 0;
    const still = reducedMotion();

    const tick = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const f = flight.current;
      if (f) {
        const t = Math.min((now - f.start) / f.dur, 1);
        const k = easeInOut(t);
        rot.current = [f.from[0] + (f.to[0] - f.from[0]) * k, f.from[1] + (f.to[1] - f.from[1]) * k];
        if (t >= 1) flight.current = null;
        draw();
        if (t < 1 || !selected) {
          raf = requestAnimationFrame(tick);
        }
        return;
      }
      if (!still && !selected) {
        if (!drag.current && visible.current && now > idleUntil.current) {
          rot.current = [rot.current[0] + dt * 0.006, rot.current[1]];
          if (now - lastSpinDraw >= SPIN_FRAME_MS) {
            lastSpinDraw = now;
            draw();
          }
        }
        raf = requestAnimationFrame(tick);
      }
    };

    if (flight.current) {
      raf = requestAnimationFrame(tick);
    } else if (!still && !selected) {
      spinTimer = setTimeout(() => {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }, SPIN_DELAY_MS);
    }

    return () => {
      if (spinTimer !== null) clearTimeout(spinTimer);
      cancelAnimationFrame(raf);
    };
  }, [draw, nations.length, selected, size]);

  /** Which nation is under a screen point, if any. */
  const nationAt = (clientX: number, clientY: number): string | null => {
    const box = canvas.current?.getBoundingClientRect();
    if (!box || !size) return null;
    const x = clientX - box.left;
    const y = clientY - box.top;
    if (Math.hypot(x - size / 2, y - size / 2) > radius) return null;
    projection.scale(radius).translate([size / 2, size / 2]).rotate(rot.current);
    const ll = projection.invert?.([x, y]);
    if (!ll) return null;
    for (const n of nations) if (n.properties.a2 && geoContains(n, ll)) return n.properties.a2;
    return null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    delete e.currentTarget.dataset.keys;
    drag.current = { x: e.clientX, y: e.clientY, moved: false, target: nationAt(e.clientX, e.clientY), id: e.pointerId };
    flight.current = null;
  };

  const setHover = (a2: string | null, x = 0, y = 0) => {
    if (hoverA2.current !== a2) {
      hoverA2.current = a2;
      draw();
    }
    setTip(a2 ? { a2, x, y } : null);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 5) return;
      if (!d.moved) {
        d.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setHover(null);
      }
      const k = 75 / radius; // degrees per pixel, so the surface follows the finger
      rot.current = [rot.current[0] + dx * k, clampTilt(rot.current[1] - dy * k)];
      d.x = e.clientX;
      d.y = e.clientY;
      draw();
      return;
    }
    if (e.pointerType === 'mouse') {
      const box = wrap.current?.getBoundingClientRect();
      const a2 = nationAt(e.clientX, e.clientY);
      if (box) setHover(a2, e.clientX - box.left, e.clientY - box.top);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    idleUntil.current = performance.now() + 5000;
    if (d && !d.moved && d.target) onSelect(d.target);
    if (d?.moved && e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const step = 8;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    e.currentTarget.dataset.keys = '';
    flight.current = null;
    idleUntil.current = performance.now() + 8000;
    rot.current = [rot.current[0] + m[0], clampTilt(rot.current[1] + m[1])];
    draw();
  };

  return (
    <div className="globe" ref={wrap}>
      <div className="globe__halo" aria-hidden="true" />
      <div className="globe__ocean" aria-hidden="true" />
      <canvas
        ref={canvas}
        className="globe__canvas"
        style={{ width: size || '100%', height: size || '100%' }}
        role="img"
        aria-label="Globe of the nations. Drag or use the arrow keys to turn it. To choose a nation with the keyboard, use the search."
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKeyDown}
      />
      <div className="globe__light" aria-hidden="true" />
      <div ref={beacon} className="beacon" style={{ visibility: 'hidden' }} aria-hidden="true">
        <span className="beacon__pulse" />
        <span className="beacon__dot" />
      </div>
      {tip && (
        <div className="globe__tip" style={{ transform: `translate(${tip.x}px, ${tip.y}px)` }} aria-hidden="true">
          {nameOf(tip.a2)}
        </div>
      )}
    </div>
  );
}
