import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const Globe = lazy(() => import('./Globe'));

export interface SacredHeartStageProps {
  selected?: string;
  churchGreeting?: string;
  prayed: Record<string, number>;
  isPrepared: (a2: string) => boolean;
  nameOf: (a2: string) => string;
  onSelectNation: (a2: string) => void;
  quickStartLabel: string;
  quickStartA2: string;
  onJumpToSearch: () => void;
}

/**
 * Exact normalized coordinates (0..1) of Jesus's front chest / Sacred Heart
 * inside the 1024x1024 left-facing side-profile portrait (`jesus-profile.webp`).
 */
const HEART_X = 0.31;
const HEART_Y = 0.78;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeInQuad = (t: number) => t * t;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function SacredHeartStage({
  selected,
  churchGreeting,
  prayed,
  isPrepared,
  nameOf,
  onSelectNation,
  quickStartLabel,
  quickStartA2,
  onJumpToSearch,
}: SacredHeartStageProps) {
  const runwayRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const portraitWrapRef = useRef<HTMLDivElement>(null);
  const portraitArtRef = useRef<HTMLDivElement>(null);
  const globeRigRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const globeHudRef = useRef<HTMLDivElement>(null);

  const [reduced, setReduced] = useState<boolean>(prefersReducedMotion);
  const [globeInteractive, setGlobeInteractive] = useState<boolean>(prefersReducedMotion);

  const progressRef = useRef(0);
  const tiltRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const metricsRef = useRef({
    rigCenterX: 0,
    rigCenterY: 0,
    sphereOffsetX: 0,
    sphereOffsetY: 0,
    heartStageX: 0,
    heartStageY: 0,
    globeSphereSize: 400,
    portraitSize: 440,
    finalOffsetY: 4,
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      const next = mq.matches;
      setReduced(next);
      if (next) setGlobeInteractive(true);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const measureGeometry = useCallback(() => {
    const sticky = stickyRef.current;
    const portraitWrap = portraitWrapRef.current;
    const portraitArt = portraitArtRef.current;
    const globeRig = globeRigRef.current;
    if (!sticky || !portraitWrap || !portraitArt || !globeRig) return;

    const prevP = portraitWrap.style.transform;
    const prevG = globeRig.style.transform;
    portraitWrap.style.transform = 'none';
    globeRig.style.transform = 'none';

    const stickyRect = sticky.getBoundingClientRect();
    const artRect = portraitArt.getBoundingClientRect();
    const rigRect = globeRig.getBoundingClientRect();
    const sphereEl = globeRig.querySelector('.globe') as HTMLElement | null;
    const sphereRect = sphereEl ? sphereEl.getBoundingClientRect() : rigRect;

    portraitWrap.style.transform = prevP;
    globeRig.style.transform = prevG;

    const heartStageX = artRect.left - stickyRect.left + artRect.width * HEART_X;
    const heartStageY = artRect.top - stickyRect.top + artRect.height * HEART_Y;

    const rigCenterX = rigRect.left - stickyRect.left + rigRect.width / 2;
    const rigCenterY = rigRect.top - stickyRect.top + rigRect.height / 2;
    const sphereCenterX = sphereRect.left - stickyRect.left + sphereRect.width / 2;
    const sphereCenterY = sphereRect.top - stickyRect.top + sphereRect.height / 2;

    portraitWrap.style.transformOrigin = `${heartStageX.toFixed(1)}px ${heartStageY.toFixed(1)}`;

    metricsRef.current = {
      rigCenterX,
      rigCenterY,
      sphereOffsetX: sphereCenterX - rigCenterX,
      sphereOffsetY: sphereCenterY - rigCenterY,
      heartStageX,
      heartStageY,
      globeSphereSize: Math.max(220, sphereRect.width || rigRect.width),
      portraitSize: Math.max(220, artRect.width),
      finalOffsetY: stickyRect.width >= 960 ? 2 : 6,
    };
  }, []);

  const applyFrame = useCallback(
    (pRaw: number) => {
      if (reduced) return;
      const p = clamp(pRaw, 0, 1);
      progressRef.current = p;

      const portraitWrap = portraitWrapRef.current;
      const globeRig = globeRigRef.current;
      const aura = auraRef.current;
      const intro = introRef.current;
      const globeHud = globeHudRef.current;
      if (!portraitWrap || !globeRig) return;

      const {
        rigCenterX,
        rigCenterY,
        sphereOffsetX,
        sphereOffsetY,
        heartStageX,
        heartStageY,
        globeSphereSize,
        portraitSize,
        finalOffsetY,
      } = metricsRef.current;

      const scaleT = easeInOutCubic(p);
      // Keep the globe locked onto Jesus's Sacred Heart during the initial zoom while the portrait is prominent,
      // then glide to stage center as the portrait dissolves into light.
      const moveT = easeInOutCubic(clamp((p - 0.3) / 0.7, 0, 1));
      const zoomIn = easeInQuad(p);

      const tiltFade = 1 - scaleT;
      const rx = (tiltRef.current.y * -7 * tiltFade).toFixed(2);
      const ry = (tiltRef.current.x * 9 * tiltFade).toFixed(2);

      // 1. Portrait zooms around the exact Sacred Heart origin in 3D space and dissolves cleanly by p = 0.58.
      const portraitScale = 1 + zoomIn * 3.85;
      const portraitZ = zoomIn * 210;
      const portraitOpacity = clamp(1 - (p - 0.2) / 0.38, 0, 1);
      portraitWrap.style.opacity = portraitOpacity.toFixed(3);
      portraitWrap.style.visibility = portraitOpacity <= 0.005 ? 'hidden' : 'visible';
      portraitWrap.style.transform = `translate3d(${(tiltRef.current.x * -10 * tiltFade).toFixed(1)}px, ${(tiltRef.current.y * -8 * tiltFade).toFixed(1)}px, ${portraitZ.toFixed(1)}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${portraitScale.toFixed(4)})`;

      // 2. Single living 2D-canvas Globe + co-located circular Sacred-Heart aura (never decouples!).
      const initialGlobePx = clamp(portraitSize * 0.225, 72, 122);
      const s0 = clamp(initialGlobePx / globeSphereSize, 0.17, 0.36);
      const globeScale = s0 + (1 - s0) * scaleT;

      const gx0 = heartStageX - (rigCenterX + sphereOffsetX * globeScale);
      const gy0 = heartStageY - (rigCenterY + sphereOffsetY * globeScale);

      const gx = gx0 * (1 - moveT) + tiltRef.current.x * -10 * tiltFade;
      const gy = gy0 * (1 - moveT) + finalOffsetY * moveT + tiltRef.current.y * -8 * tiltFade;
      const gz = 24 * (1 - scaleT);

      globeRig.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, ${gz.toFixed(1)}px) rotateX(${(Number(rx) * 0.45).toFixed(2)}deg) rotateY(${(Number(ry) * 0.45).toFixed(2)}deg) scale(${globeScale.toFixed(4)})`;

      if (aura) {
        const auraOpacity = clamp(1 - (p - 0.32) / 0.52, 0, 1);
        aura.style.opacity = auraOpacity.toFixed(3);
      }

      // 3. First-screen editorial intro fades cleanly out in the first 30% of scroll.
      if (intro) {
        const introOpacity = clamp(1 - p / 0.3, 0, 1);
        const introY = -p * 32;
        intro.style.opacity = introOpacity.toFixed(3);
        intro.style.transform = `translate3d(0, ${introY.toFixed(1)}px, 0)`;
        intro.style.visibility = introOpacity <= 0.01 ? 'hidden' : 'visible';
      }

      // 4. Full-globe HUD fades to 100% by p = 0.88 without ever turning on pointer-events on the full-screen wrapper!
      if (globeHud) {
        const hudOpacity = clamp((p - 0.62) / 0.26, 0, 1);
        globeHud.style.opacity = hudOpacity.toFixed(3);
        globeHud.style.transform = `translate3d(0, ${((1 - hudOpacity) * 10).toFixed(1)}px, 0)`;
      }

      const shouldInteract = p >= 0.68;
      setGlobeInteractive((prev) => (prev === shouldInteract ? prev : shouldInteract));
    },
    [reduced],
  );

  const computeScrollProgress = useCallback(() => {
    const runway = runwayRef.current;
    const sticky = stickyRef.current;
    if (!runway || !sticky) return 0;
    const rect = runway.getBoundingClientRect();
    const topEl = document.querySelector('.top') as HTMLElement | null;
    const headerOffset = topEl ? topEl.offsetHeight : 61;
    const maxScroll = Math.max(1, runway.offsetHeight - sticky.offsetHeight);
    // Complete the 3D zoom at 78% of the sticky runway so the final 22% holds the full interactive globe steady on screen.
    const zoomSpan = Math.max(1, maxScroll * 0.78);
    const scrolled = headerOffset - rect.top;
    return clamp(scrolled / zoomSpan, 0, 1);
  }, []);

  useLayoutEffect(() => {
    if (reduced) return;
    measureGeometry();
    applyFrame(computeScrollProgress());

    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        tiltRef.current.x += (tiltRef.current.tx - tiltRef.current.x) * 0.18;
        tiltRef.current.y += (tiltRef.current.ty - tiltRef.current.y) * 0.18;
        applyFrame(computeScrollProgress());
      });
    };

    const onResize = () => {
      measureGeometry();
      schedule();
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    const ro = new ResizeObserver(onResize);
    if (stickyRef.current) ro.observe(stickyRef.current);
    if (globeRigRef.current) ro.observe(globeRigRef.current);
    if (portraitArtRef.current) ro.observe(portraitArtRef.current);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, [applyFrame, computeScrollProgress, measureGeometry, reduced]);

  const zoomIntoGlobe = useCallback(() => {
    const runway = runwayRef.current;
    const sticky = stickyRef.current;
    if (!runway || !sticky || reduced) {
      onJumpToSearch();
      return;
    }
    const topEl = document.querySelector('.top') as HTMLElement | null;
    const headerOffset = topEl ? topEl.offsetHeight : 61;
    const maxScroll = Math.max(1, runway.offsetHeight - sticky.offsetHeight);
    const targetTop = window.scrollY + runway.getBoundingClientRect().top - headerOffset + maxScroll * 0.84;
    window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [onJumpToSearch, reduced]);

  const returnToPortrait = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (reduced) {
    return (
      <section className="sacred-reduced" aria-labelledby="title">
        <div className="sacred-reduced__hero">
          <div className="sacred-reduced__portrait">
            <img
              src={`${import.meta.env.BASE_URL}images/jesus-profile.webp`}
              alt="Side-profile portrait of Jesus holding the world in light"
              width={1024}
              height={1024}
            />
            <span className="sacred-heart-halo" aria-hidden="true" />
          </div>
          <div className="sacred-reduced__copy">
            {churchGreeting && <p className="world__church">Praying with {churchGreeting}</p>}
            <p className="sacred-kicker">Every Nation in His Heart</p>
            <h1 id="title" className="title">
              Pray the Our Father with the whole world
            </h1>
            <p className="lede">
              Turn the globe below or search any nation to pray the Lord’s Prayer in its own language.
            </p>
            <div className="sacred-actions">
              <button type="button" className="btn btn--primary" onClick={() => onSelectNation(quickStartA2)}>
                {quickStartLabel}
              </button>
              <button type="button" className="btn btn--quiet" onClick={onJumpToSearch}>
                Find a nation
              </button>
            </div>
          </div>
        </div>

        <div className="sacred-reduced__globe">
          <Suspense fallback={<div className="globe globe--loading" aria-hidden="true" />}>
            <Globe
              selected={selected}
              prayed={prayed}
              isPrepared={isPrepared}
              nameOf={nameOf}
              onSelect={onSelectNation}
            />
          </Suspense>
          <ul className="legend" aria-label="Map key">
            <li>
              <span className="dot dot--ready" aria-hidden="true" /> Own language
            </li>
            <li>
              <span className="dot dot--soon" aria-hidden="true" /> English for now
            </li>
            <li>
              <span className="dot dot--prayed" aria-hidden="true" /> Prayed here
            </li>
          </ul>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={runwayRef}
      className="sacred-runway"
      aria-labelledby="title"
      onPointerMove={(e) => {
        if (e.pointerType === 'touch' || progressRef.current > 0.65) return;
        const rect = e.currentTarget.getBoundingClientRect();
        tiltRef.current.tx = clamp(((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2, -1, 1);
        tiltRef.current.ty = clamp(((e.clientY - rect.top) / Math.max(1, window.innerHeight) - 0.5) * 2, -1, 1);
        applyFrame(progressRef.current);
      }}
      onPointerLeave={() => {
        tiltRef.current.tx = 0;
        tiltRef.current.ty = 0;
        applyFrame(progressRef.current);
      }}
    >
      <div ref={stickyRef} className="sacred-sticky">
        <div className="sacred-backdrop" aria-hidden="true" />

        {/* Layer 1: 3D Side-Profile Jesus Portrait */}
        <div ref={portraitWrapRef} className="sacred-portrait-layer" aria-hidden="true">
          <div ref={portraitArtRef} className="sacred-portrait-art">
            <img
              src={`${import.meta.env.BASE_URL}images/jesus-profile.webp`}
              alt=""
              width={1024}
              height={1024}
              decoding="async"
              fetchPriority="high"
            />
          </div>
        </div>

        {/* Layer 2: Single Living 2D-Canvas Orthographic Globe + Co-Located Circular Sacred-Heart Aura */}
        <div
          ref={globeRigRef}
          className={globeInteractive ? 'sacred-globe-rig sacred-globe-rig--active' : 'sacred-globe-rig'}
          onClick={() => {
            if (!globeInteractive) zoomIntoGlobe();
          }}
        >
          <div ref={auraRef} className="sacred-sphere-aura" aria-hidden="true">
            <span className="sacred-heart-glow" />
            <span className="sacred-heart-ring sacred-heart-ring--outer" />
            <span className="sacred-heart-ring sacred-heart-ring--inner" />
          </div>
          <Suspense fallback={<div className="globe globe--loading" aria-hidden="true" />}>
            <Globe
              selected={selected}
              prayed={prayed}
              isPrepared={isPrepared}
              nameOf={nameOf}
              onSelect={onSelectNation}
            />
          </Suspense>
        </div>

        {/* Layer 3: First-Fold Sanctuary Headline & 1-Tap Entry (visible at scroll top) */}
        <div ref={introRef} className={globeInteractive ? 'sacred-intro sacred-intro--hidden' : 'sacred-intro'}>
          <div className="sacred-intro__top">
            {churchGreeting && <p className="world__church">Praying with {churchGreeting}</p>}
            <p className="sacred-kicker">Every Nation in His Heart</p>
            <h1 id="title" className="title sacred-title">
              Pray the Our Father with the whole world
            </h1>
            <p className="lede sacred-lede">
              Scroll to zoom into the globe within His heart — or tap below to choose any nation and pray in its own
              language.
            </p>
          </div>

          <div className="sacred-intro__bottom">
            <div className="sacred-actions">
              <button type="button" className="btn btn--primary" onClick={zoomIntoGlobe}>
                Enter the globe
              </button>
              <button type="button" className="btn btn--quiet" onClick={() => onSelectNation(quickStartA2)}>
                {quickStartLabel}
              </button>
            </div>
            <button type="button" className="sacred-scroll-cue" onClick={zoomIntoGlobe}>
              <span>Scroll into His heart</span>
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M3.5 6.25L8 10.75l4.5-4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Layer 4: Zoomed-In Globe Stage HUD & Map Key (wrapper stays pointer-events:none so Globe is never occluded!) */}
        <div
          ref={globeHudRef}
          className={globeInteractive ? 'sacred-globe-hud sacred-globe-hud--active' : 'sacred-globe-hud'}
        >
          <div className="sacred-globe-hud__top">
            <button type="button" className="mobile-bar__btn" onClick={returnToPortrait}>
              Portrait view
            </button>
            <span className="sacred-globe-hud__prompt">Tap any nation on the globe</span>
            <button type="button" className="mobile-bar__btn" onClick={onJumpToSearch}>
              Search list
            </button>
          </div>

          <ul className="legend sacred-globe-hud__legend" aria-label="Map key">
            <li>
              <span className="dot dot--ready" aria-hidden="true" /> Own language
            </li>
            <li>
              <span className="dot dot--soon" aria-hidden="true" /> English for now
            </li>
            <li>
              <span className="dot dot--prayed" aria-hidden="true" /> Prayed here
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
