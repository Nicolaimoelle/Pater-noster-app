import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { geoCentroid, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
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

export default function Globe({ selected, prayed, isPrepared, nameOf, onSelect }: GlobeProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const rot = useRef<[number, number]>([...START]);
  const idleUntil = useRef(0);
  const flight = useRef<{ from: [number, number]; to: [number, number]; start: number; dur: number } | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; target: string | null; id: number } | null>(null);

  const [size, setSize] = useState(0);
  const [nations, setNations] = useState<Nation[]>([]);
  const [hover, setHover] = useState<{ a2: string; x: number; y: number } | null>(null);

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
    return () => ro.disconnect();
  }, []);

  const projection = useMemo(() => geoOrthographic().precision(0.6), []);
  const path = useMemo(() => geoPath(projection), [projection]);
  const radius = size * 0.46;

  const draw = useCallback(() => {
    if (!size) return;
    projection.scale(radius).translate([size / 2, size / 2]).rotate(rot.current);
    nations.forEach((n, i) => {
      const el = paths.current[i];
      if (el) el.setAttribute('d', path(n) ?? '');
    });
  }, [nations, path, projection, radius, size]);

  useLayoutEffect(draw, [draw]);

  // One animation loop: gentle idle spin, and flights to a chosen nation.
  useEffect(() => {
    if (!nations.length || !size) return;
    let raf = 0;
    let last = performance.now();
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
      } else if (!still && !drag.current && !selected && now > idleUntil.current) {
        rot.current = [rot.current[0] + dt * 0.006, rot.current[1]];
        draw();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [draw, nations.length, selected, size]);

  // Turn the chosen nation to face the viewer.
  useEffect(() => {
    if (!selected || !nations.length) return;
    const n = nations.find((x) => x.properties.a2 === selected);
    if (!n) return;
    const [lon, lat] = geoCentroid(n);
    const from = rot.current;
    let toL = -lon;
    // Take the short way round.
    while (toL - from[0] > 180) toL -= 360;
    while (toL - from[0] < -180) toL += 360;
    const to: [number, number] = [toL, Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, -lat))];
    if (reducedMotion()) {
      rot.current = to;
      draw();
      return;
    }
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
    flight.current = { from: [...from], to, start: performance.now(), dur: 650 + Math.min(dist, 180) * 4 };
  }, [selected, nations, draw]);

  const nationAt = (el: EventTarget | null) =>
    (el instanceof Element ? el.closest<SVGPathElement>('[data-a2]')?.dataset.a2 : undefined) ?? null;

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false, target: nationAt(e.target), id: e.pointerId };
    flight.current = null;
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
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
      rot.current = [rot.current[0] + dx * k, Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, rot.current[1] - dy * k))];
      d.x = e.clientX;
      d.y = e.clientY;
      draw();
      return;
    }
    if (e.pointerType === 'mouse') {
      const a2 = nationAt(e.target);
      const box = wrap.current?.getBoundingClientRect();
      setHover(a2 && box ? { a2, x: e.clientX - box.left, y: e.clientY - box.top } : null);
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    idleUntil.current = performance.now() + 5000;
    if (d && !d.moved && d.target) onSelect(d.target);
    if (d?.moved && e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const onKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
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
    flight.current = null;
    idleUntil.current = performance.now() + 8000;
    rot.current = [rot.current[0] + m[0], Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, rot.current[1] + m[1]))];
    draw();
  };

  const c = size / 2;

  return (
    <div className="globe" ref={wrap}>
      {size > 0 && (
        <svg
          className="globe__svg"
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label="Globe of the nations. Drag or use the arrow keys to turn it. To choose a nation with the keyboard, use the search below."
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKeyDown}
        >
          <defs>
            <radialGradient id="g-halo">
              <stop offset="78%" stopColor="var(--globe-halo)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="var(--globe-halo)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="g-ocean" cx="38%" cy="32%" r="75%">
              <stop offset="0%" stopColor="var(--globe-ocean-hi)" />
              <stop offset="100%" stopColor="var(--globe-ocean-lo)" />
            </radialGradient>
            <radialGradient id="g-light" cx="34%" cy="28%" r="80%">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
              <stop offset="45%" stopColor="#fff" stopOpacity="0" />
              <stop offset="80%" stopColor="#000" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#000" stopOpacity="0.5" />
            </radialGradient>
          </defs>
          <circle cx={c} cy={c} r={radius * 1.085} fill="url(#g-halo)" />
          <circle cx={c} cy={c} r={radius} fill="url(#g-ocean)" />
          <g className="globe__lands">
            {nations.map((n, i) => {
              const a2 = n.properties.a2;
              const cls = !a2
                ? 'land land--none'
                : [
                    'land',
                    isPrepared(a2) ? 'land--ready' : 'land--soon',
                    prayed[a2] ? 'land--prayed' : '',
                    a2 === selected ? 'land--selected' : '',
                  ].join(' ');
              return (
                <path
                  key={a2 ?? `x${i}`}
                  ref={(el) => {
                    paths.current[i] = el;
                  }}
                  className={cls}
                  data-a2={a2}
                  aria-hidden="true"
                />
              );
            })}
          </g>
          <circle cx={c} cy={c} r={radius} fill="url(#g-light)" pointerEvents="none" />
          <circle cx={c} cy={c} r={radius} className="globe__rim" pointerEvents="none" />
        </svg>
      )}
      {hover && (
        <div className="globe__tip" style={{ transform: `translate(${hover.x}px, ${hover.y}px)` }} aria-hidden="true">
          {nameOf(hover.a2)}
        </div>
      )}
    </div>
  );
}
