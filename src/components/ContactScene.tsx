import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';
import { profile } from '../data/profile';
import { useReducedMotion } from '../lib/useReducedMotion';

export default function ContactScene() {
  const section = useRef<HTMLElement>(null);
  const city = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = section.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      if (!reduced) {
        gsap.to(city.current, {
          yPercent: -9,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
          },
        });

        const trigger = { trigger: el, start: 'top 68%', once: true };

        gsap.from('.contact-head', {
          opacity: 0,
          y: 18,
          duration: 1,
          ease: 'power2.out',
          scrollTrigger: trigger,
        });
        gsap.from('.mask-line', {
          yPercent: 108,
          duration: 1.25,
          stagger: 0.14,
          delay: 0.15,
          ease: 'power4.out',
          scrollTrigger: trigger,
        });
        gsap.from('.contact-rule', {
          scaleX: 0,
          duration: 1.2,
          delay: 0.55,
          ease: 'power3.inOut',
          scrollTrigger: trigger,
        });
        gsap.from('.contact-link', {
          opacity: 0,
          y: 20,
          duration: 0.9,
          stagger: 0.08,
          delay: 0.55,
          ease: 'power2.out',
          scrollTrigger: trigger,
        });
        gsap.from('.contact-foot', {
          opacity: 0,
          duration: 1,
          delay: 0.9,
          ease: 'power2.out',
          scrollTrigger: trigger,
        });
      }
    }, el);

    return () => ctx.revert();
  }, [reduced]);

  return (
    <section className="contact" id="contact" ref={section} aria-label="Contact">
      <div ref={city} className="contact-city" aria-hidden="true" />
      <div className="contact-veil" aria-hidden="true" />

      <div ref={inner} className="contact-inner">
        <div className="contact-head">
          <p className="eyebrow">
            <em>03</em> / Contact
          </p>
        </div>

        <div className="contact-lines">
          <span className="mask">
            <span className="contact-line contact-line--sm mask-line">THE END?</span>
          </span>
          <span className="mask">
            <span className="contact-line contact-line--sm mask-line">NOT REALLY.</span>
          </span>
          <span className="mask">
            <span className="contact-line mask-line">
              LET&apos;S BUILD SOMETHING<span className="accent">.</span>
            </span>
          </span>
        </div>

        <div className="contact-rule" aria-hidden="true" />

        <div className="contact-links">
          <a className="contact-link" href={profile.github} target="_blank" rel="noreferrer">
            <span>GitHub</span>
            <strong>klcombr</strong>
          </a>
          <a className="contact-link" href={profile.site} target="_blank" rel="noreferrer">
            <span>Portfolio</span>
            <strong>klcom.netlify.app</strong>
          </a>
          <a className="contact-link" href={`mailto:${profile.email}`}>
            <span>Email</span>
            <strong>{profile.email}</strong>
          </a>
        </div>

        <div className="contact-foot">
          <span>KL / Kauê Leandro · Praia Grande, BR</span>
          <a className="top" href="#intro">
            Back to the city ↑
          </a>
        </div>
      </div>
    </section>
  );
}
