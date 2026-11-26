import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger } from '../lib/gsap';
import { projects } from '../data/projects';
import { useReducedMotion } from '../lib/useReducedMotion';
import type { CrtHandle } from '../lib/crt';

const ARCHIVE_HASH_PREFIX = '#archive/';

/** Shareable URL for a single project channel, e.g. `#archive/visualis`. */
export function archiveHash(id: string) {
  return `${ARCHIVE_HASH_PREFIX}${id}`;
}

export function isArchiveHash(hash: string) {
  return hash.startsWith(ARCHIVE_HASH_PREFIX);
}

export default function CrtScene() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const handleRef = useRef<CrtHandle | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const settleTimer = useRef(0);
  const activeRef = useRef(false);
  const indexRef = useRef(0);
  // Resolved once per mount: any `#archive/<project-id>` opens that channel and
  // powers the set on, because the scroll trigger has already been passed.
  const [initial] = useState(() => {
    const hash = window.location.hash;
    const deepLinked = isArchiveHash(hash);
    const id = deepLinked ? hash.slice(ARCHIVE_HASH_PREFIX.length) : '';
    const target = projects.findIndex((project) => project.id === id);
    return { deepLinked, channel: target >= 0 ? target : 0 };
  });

  const [index, setIndex] = useState(initial.channel);
  const [failed, setFailed] = useState(false);
  const [narrow, setNarrow] = useState(
    () => window.matchMedia('(max-width: 760px)').matches,
  );
  const [powered, setPowered] = useState(false);
  const reduced = useReducedMotion();

  // Below 760px the 3D tube shrinks the broadcast to a few illegible pixels.
  // The DOM panel keeps the same frame and copy, readable and in normal flow.
  const readable = failed || narrow;

  const select = useCallback(
    (next: number) => {
      const target = (next + projects.length) % projects.length;
      indexRef.current = target;
      setIndex(target);
      setPowered(true);

      // Keep the URL shareable: every channel has a stable deep link.
      const hash = archiveHash(projects[target].id);
      if (window.location.hash !== hash) {
        window.history.replaceState(null, '', hash);
      }

      const handle = handleRef.current;
      if (!handle) return;

      tlRef.current?.kill();
      if (reduced) {
        handle.fx.power = 1;
        handle.fx.noise = 0.02;
        handle.fx.shift = 0;
        handle.setProject(projects[target], target, projects.length, true);
        return;
      }

      const tl = gsap.timeline();
      tl.to(handle.fx, {
        noise: 0.95,
        shift: 0.07,
        power: 0.62,
        duration: 0.1,
        ease: 'none',
      })
        .to(handle.screen.scale, { y: 0.9, duration: 0.07, ease: 'none' }, 0)
        .add(() => handle.setProject(projects[target], target, projects.length, true), 0.1)
        .to(handle.screen.scale, { y: 1, duration: 0.22, ease: 'power2.out' }, 0.1)
        .to(handle.fx, {
          noise: 0.06,
          shift: 0,
          power: 1,
          duration: 0.52,
          ease: 'power2.out',
        }, 0.14);
      tlRef.current = tl;

      // Safety net: an interrupted tween must never leave the tube dark.
      window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(() => handleRef.current?.settle(), 1100);
    },
    [reduced],
  );

  const step = useCallback(
    (direction: number) => select(indexRef.current + direction),
    [select],
  );
  const stepRef = useRef(step);
  stepRef.current = step;
  const selectRef = useRef(select);
  selectRef.current = select;

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    let booted = false;

    const boot = async () => {
      const hostEl = host.current;
      const sectionEl = section.current;
      if (!hostEl || !sectionEl) return;

      // Probe before importing three so unsupported devices never log a
      // renderer error; they get the DOM fallback instead.
      const webgl = (() => {
        try {
          const probe = document.createElement('canvas');
          const ctx = probe.getContext('webgl2') ?? probe.getContext('webgl');
          if (!ctx) return false;
          const lose = (ctx as WebGLRenderingContext).getExtension('WEBGL_lose_context');
          lose?.loseContext();
          return true;
        } catch {
          return false;
        }
      })();

      if (!webgl) {
        setFailed(true);
        return;
      }

      const { createCrt } = await import('../lib/crt');
      if (cancelled) return;

      const handle = createCrt(hostEl, { reducedMotion: reduced });
      if (!handle) {
        setFailed(true);
        return;
      }
      handleRef.current = handle;

      handle.setProject(projects[initial.channel], initial.channel, projects.length, true);
      indexRef.current = initial.channel;
      setIndex(initial.channel);

      // A deep link lands inside the archive, past the scroll trigger that
      // normally powers the set on. Power it on directly so the channel reads.
      if (initial.deepLinked) {
        setPowered(true);
        handle.fx.power = 1;
        handle.fx.noise = reduced ? 0.02 : 0.06;
        handle.fx.shift = 0;
        handle.led.emissiveIntensity = 2;
        handle.applyScroll(1);
        handle.renderOnce();
      }

      const power = () => {
        setPowered(true);
        if (reduced) {
          handle.fx.power = 1;
          handle.fx.noise = 0.02;
          handle.led.emissiveIntensity = 2;
          handle.renderOnce();
          return;
        }
        tlRef.current?.kill();
        const channel = indexRef.current;
        const tl = gsap.timeline();
        tl.set(handle.screen.scale, { y: 0.006, x: 0.5 })
          .set(handle.fx, { power: 0.55, noise: 0.9, bright: 1.5 }, 0)
          .to(handle.screen.scale, { y: 1, x: 1, duration: 0.46, ease: 'power3.out' }, 0.06)
          .to(handle.fx, { noise: 0.07, duration: 0.55, ease: 'power2.out' }, 0.22)
          .to(handle.fx, { power: 1, bright: 1, duration: 0.6, ease: 'power2.out' }, 0.2)
          .to(handle.led, { emissiveIntensity: 2.2, duration: 0.35 }, 0.28)
          // A short pixel boot card before the first channel: three drawn
          // frames, so the screen texture uploads only when it changes.
          .call(() => handle.bootFrame(0.1, channel, projects.length), undefined, 0.14)
          .call(() => handle.bootFrame(0.62, channel, projects.length), undefined, 0.3)
          .call(() => handle.bootFrame(1, channel, projects.length), undefined, 0.46)
          .call(
            () => handle.setProject(projects[channel], channel, projects.length, true),
            undefined,
            0.64,
          );
        tlRef.current = tl;

        window.clearTimeout(settleTimer.current);
        // The safety net also repaints the channel: if the boot card's timeline
        // was interrupted, settling alone would leave "RAM PET / ONLINE" up.
        settleTimer.current = window.setTimeout(() => {
          handle.settle();
          handle.setProject(projects[indexRef.current], indexRef.current, projects.length, true);
        }, 1100);
      };

      const ro = new ResizeObserver(() => handle.resize());
      ro.observe(hostEl);

      const io = new IntersectionObserver(
        ([entry]) => {
          activeRef.current = entry.isIntersecting;
          if (reduced) return;
          if (entry.isIntersecting) handle.start();
          else handle.stop();
        },
        { rootMargin: '120px' },
      );
      io.observe(sectionEl);

      const onPointer = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        const rect = hostEl.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        handle.pointer(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
      };
      hostEl.addEventListener('pointermove', onPointer);

      const st = ScrollTrigger.create({
        trigger: sectionEl,
        start: 'top 82%',
        end: 'top 26%',
        onUpdate: (self) => {
          if (reduced) return;
          handle.applyScroll(self.progress);
        },
        onEnter: () => {
          if (!reduced) handle.start();
        },
      });

      const powerTrigger = ScrollTrigger.create({
        trigger: sectionEl,
        start: 'top 62%',
        once: true,
        onEnter: power,
      });

      if (reduced) {
        handle.applyScroll(1);
        power();
        handle.renderOnce();
      } else {
        if (st.progress > 0) handle.applyScroll(st.progress);
        handle.start();
      }

      // Deep links must also work while the page is open (paste, back/forward).
      const onHash = () => {
        if (!isArchiveHash(window.location.hash)) return;
        const id = window.location.hash.slice(ARCHIVE_HASH_PREFIX.length);
        const target = projects.findIndex((project) => project.id === id);
        if (target >= 0 && target !== indexRef.current) {
          selectRef.current(target);
        }
        const top = sectionEl.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, Math.max(0, top));
      };
      window.addEventListener('hashchange', onHash);

      const onKey = (event: KeyboardEvent) => {
        if (!activeRef.current) return;
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          stepRef.current(1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          stepRef.current(-1);
        }
      };
      window.addEventListener('keydown', onKey);

      cleanup = () => {
        ro.disconnect();
        io.disconnect();
        st.kill();
        powerTrigger.kill();
        hostEl.removeEventListener('pointermove', onPointer);
        window.removeEventListener('hashchange', onHash);
        window.removeEventListener('keydown', onKey);
        tlRef.current?.kill();
        window.clearTimeout(settleTimer.current);
        handle.dispose();
        handleRef.current = null;
      };
    };

    // The WebGL bundle is the heaviest asset on the page. Fetch it when the
    // archive approaches the viewport instead of on first paint, and never on
    // phones, where the readable panel replaces it.
    const bootIO = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || booted) return;
        booted = true;
        bootIO.disconnect();
        void boot();
      },
      { rootMargin: '700px' },
    );
    if (!narrow && section.current) bootIO.observe(section.current);

    const media = window.matchMedia('(max-width: 760px)');
    const onMedia = () => setNarrow(media.matches);
    media.addEventListener('change', onMedia);

    return () => {
      cancelled = true;
      bootIO.disconnect();
      media.removeEventListener('change', onMedia);
      cleanup?.();
    };
  }, [reduced, narrow]);

  const current = projects[index];
  const nextProject = () => select(index + 1);
  const prevProject = () => select(index - 1);

  return (
    <section className="scene archive" id="archive" ref={section} aria-label="Project archive">
      <div className="stage archive-stage" ref={stage}>
        <div ref={host} className="crt-host" aria-hidden="true" />

        {readable ? (
          <div className="crt-fallback">
            <div className="crt-fallback-frame">
              <div className="fallback-content">
                <p className="eyebrow">
                  <em>0{index + 1}</em> / Archive
                </p>
                <h2>{current.name}</h2>
                <p>{current.description}</p>
                <p className="fallback-tech">{current.tech.join(' / ')}</p>
                <p className="fallback-links">
                  <a href={current.repo} target="_blank" rel="noreferrer">
                    Source
                  </a>
                  {current.demo ? (
                    <a href={current.demo} target="_blank" rel="noreferrer">
                      Live
                    </a>
                  ) : null}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="crt-head">
          <p className="eyebrow">
            <em>02</em> / Archive
          </p>
          <h2>Four systems.</h2>
        </div>

        {readable ? null : (
          <div className="crt-brief">
            <p className="crt-brief-desc">{current.description}</p>
            <p className="crt-brief-tech">{current.tech.join(' / ')}</p>
          </div>
        )}

        <div className="crt-index" aria-hidden="true">
          <span>Channel </span>
          <b>
            0{index + 1} / 0{projects.length}
          </b>
        </div>

        <div className="crt-controls" role="group" aria-label="Project archive channels">
          <button className="crt-btn crt-btn--arrow" onClick={prevProject} aria-label="Previous project">
            ←
          </button>
          {projects.map((project, i) => (
            <button
              key={project.id}
              className="crt-btn"
              aria-pressed={i === index}
              onClick={() => select(i)}
              aria-label={`Channel ${i + 1}: ${project.name}`}
            >
              0{i + 1}
            </button>
          ))}
          <button className="crt-btn crt-btn--arrow" onClick={nextProject} aria-label="Next project">
            →
          </button>
        </div>

        {readable ? null : (
          <p className="crt-links">
            <a href={current.repo} target="_blank" rel="noreferrer">
              Source
            </a>
            {current.demo ? (
              <a href={current.demo} target="_blank" rel="noreferrer">
                Live demo
              </a>
            ) : null}
          </p>
        )}

        <p className="crt-hint">← → switch channel</p>

        <p className="sr-only" aria-live="polite">
          {powered ? `${current.name}. ${current.description}` : 'Archive loading'}
        </p>
      </div>
    </section>
  );
}
