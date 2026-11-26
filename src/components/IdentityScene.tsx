import { useEffect, useRef } from 'react';
import AsciiPortrait from './AsciiPortrait';
import CloudField from './CloudField';
import CodeReveal from './CodeReveal';
import { gsap, ScrollTrigger } from '../lib/gsap';
import { useReducedMotion } from '../lib/useReducedMotion';

export default function IdentityScene() {
  const section = useRef<HTMLElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const asciiProgress = useRef(0);
  const cloudProgress = useRef(0);
  const codeProgress = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = section.current;
    if (!el) return;

    const asciiCanvas = el.querySelector<HTMLCanvasElement>('.figure-ascii');

    if (reduced) {
      asciiProgress.current = 1;
      cloudProgress.current = 1;
      codeProgress.current = 1;
      gsap.set(photo.current, { opacity: 0.2 });
      gsap.set(asciiCanvas, { opacity: 1 });
      gsap.set(copy.current, { opacity: 1 });
      return;
    }

    // Reveal while the section is still entering: pinned-until-top left a full
    // viewport of black between the intro fade and the identity content.
    const start = () => 'top 78%';

    const ctx = gsap.context(() => {
      gsap
        .timeline({
          scrollTrigger: {
            trigger: el,
            start,
            end: 'bottom bottom',
            scrub: 0.6,
          },
        })
        .fromTo(
          photo.current,
          { clipPath: 'inset(0% 0% 100% 0%)', scale: 1.07, opacity: 0 },
          { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, opacity: 1, duration: 0.42, ease: 'none' },
          0,
        )
        .fromTo(copy.current, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.16, ease: 'none' }, 0)
        .fromTo(asciiCanvas, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, 0.34)
        .to(photo.current, { opacity: 0.05, duration: 0.22, ease: 'none' }, 0.34)
        // Pads the timeline to exactly 1 unit so its positions map to scroll progress.
        .to({}, { duration: 0.28, ease: 'none' }, 0.72);

      ScrollTrigger.create({
        trigger: el,
        start,
        end: 'bottom bottom',
        onUpdate: (self) => {
          const p = self.progress;
          cloudProgress.current = Math.min(1, p / 0.32);
          asciiProgress.current = Math.min(1, Math.max(0, (p - 0.24) / 0.58));
          codeProgress.current = Math.min(1, Math.max(0, (p - 0.3) / 0.62));
        },
      });
    }, el);

    return () => ctx.revert();
  }, [reduced]);

  return (
    <section className="scene identity" id="identity" ref={section} aria-label="Identity">
      <div className="stage identity-stage">
        <CloudField className="fog" progressRef={cloudProgress} />
        <div className="identity-glow" aria-hidden="true" />

        <div className="identity-inner">
          <figure className="figure">
            <div className="figure-media">
              <img
                ref={photo}
                className="figure-photo"
                src="/portrait.jpg"
                alt=""
                width={460}
                height={460}
                loading="lazy"
                decoding="async"
              />
              <AsciiPortrait src="/portrait.jpg" progressRef={asciiProgress} className="figure-ascii" />
            </div>
            <span className="figure-tick tl" aria-hidden="true" />
            <span className="figure-tick tr" aria-hidden="true" />
            <span className="figure-tick bl" aria-hidden="true" />
            <span className="figure-tick br" aria-hidden="true" />
            <figcaption className="figure-cap">
              <span>Fig. 01 / source pixels</span>
              <span className="live">ASCII</span>
            </figcaption>
          </figure>

          <div ref={copy} className="identity-copy">
            <div className="identity-head">
              <p className="eyebrow">
                <em>01</em> / Identity
              </p>
              <p className="identity-name">
                Kauê Leandro <span aria-hidden="true">/</span> <b>KL</b>
              </p>
              <h2 className="display">
                Backend
                <br />
                developer<span className="dot">.</span>
              </h2>
            </div>

            <CodeReveal progressRef={codeProgress} />
          </div>
        </div>
      </div>
    </section>
  );
}
