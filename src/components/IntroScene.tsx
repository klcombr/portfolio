import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';
import { createIntroEngine } from '../lib/introEngine';
import { useReducedMotion } from '../lib/useReducedMotion';

export default function IntroScene() {
  const section = useRef<HTMLElement>(null);
  const city = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const exit = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const indicator = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!canvas.current) return;
    const engine = createIntroEngine(canvas.current, { reducedMotion: reduced });
    return () => engine.destroy();
  }, [reduced]);

  useEffect(() => {
    const el = section.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set([content.current, indicator.current], { opacity: 1 });
        return;
      }

      // The scroll cue belongs to the scrub below. A delayed entrance tween
      // here used to finish after the scrub and leave the cue on screen while
      // the identity section was already under it.
      gsap
        .timeline({
          scrollTrigger: {
            trigger: el,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.55,
          },
        })
        .to(city.current, { yPercent: 8, scale: 1.09, ease: 'none' }, 0)
        .to(content.current, { yPercent: -12, opacity: 0, ease: 'none' }, 0)
        .to(indicator.current, { opacity: 0, ease: 'none' }, 0)
        .to(canvas.current, { opacity: 0, ease: 'none' }, 0.06)
        .to(exit.current, { opacity: 0.94, ease: 'none' }, 0.14);
    }, el);

    return () => ctx.revert();
  }, [reduced]);

  return (
    <section className="scene intro" id="intro" ref={section} aria-label="Introduction">
      <div className="stage intro-stage">
        <div ref={city} className="city" aria-hidden="true" />
        <div className="city-veil" aria-hidden="true" />
        <canvas ref={canvas} className="logo-canvas" aria-hidden="true" />

        <div ref={content} className="intro-content">
          <h1 className="sr-only">Kauê Leandro (KL), backend developer</h1>
          <p className="intro-sub">
            Backend Developer <span className="sep">·</span> Python <span className="sep">·</span> Rust
          </p>
        </div>

        <div ref={exit} className="intro-exit" aria-hidden="true" />

        <div ref={indicator} className="intro-scroll" aria-hidden="true">
          <div className="line" />
          <span>Scroll</span>
        </div>
      </div>
    </section>
  );
}
