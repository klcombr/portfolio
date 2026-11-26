import { useEffect, useRef } from 'react';
import IntroScene from './components/IntroScene';
import IdentityScene from './components/IdentityScene';
import CrtScene, { isArchiveHash } from './components/CrtScene';
import ContactScene from './components/ContactScene';
import PixelPet from './components/PixelPet';

export default function App() {
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!isArchiveHash(window.location.hash)) return;

    const section = document.getElementById('archive');
    if (!section) return;

    // Jump straight to the archive instead of scrolling through the intro.
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, Math.max(0, top));
  }, []);

  return (
    <>
      <a className="skip-link" href="#contact">
        Skip to contact
      </a>

      <div className="grain" aria-hidden="true" />
      <div className="progress" aria-hidden="true">
        <span ref={bar} />
      </div>

      <PixelPet />

      <header className="masthead">
        <a className="mark" href="#intro" aria-label="KL, back to top">
          KL
        </a>
        <p className="masthead-meta">
          Kauê Leandro <span>/ Backend Developer</span>
        </p>
      </header>

      <main id="main">
        <IntroScene />
        <IdentityScene />
        <CrtScene />
        <ContactScene />
      </main>
    </>
  );
}
