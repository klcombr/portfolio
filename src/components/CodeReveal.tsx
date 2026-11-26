import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../lib/useReducedMotion';

type Kind = 'kw' | 'str' | 'key' | 'com' | 'pun' | 'plain';
type Token = { text: string; kind?: Kind };

const LINES: Token[][] = [
  [{ text: '# identity.py', kind: 'com' }],
  [{ text: 'class ', kind: 'kw' }, { text: 'Developer', kind: 'plain' }, { text: ':', kind: 'pun' }],
  [
    { text: '    name  ', kind: 'key' },
    { text: ' = ', kind: 'pun' },
    { text: '"Kauê Leandro"', kind: 'str' },
  ],
  [
    { text: '    alias ', kind: 'key' },
    { text: ' = ', kind: 'pun' },
    { text: '"KL"', kind: 'str' },
  ],
  [
    { text: '    role  ', kind: 'key' },
    { text: ' = ', kind: 'pun' },
    { text: '"Backend Developer"', kind: 'str' },
  ],
  [],
  [{ text: '    languages ', kind: 'key' }, { text: '= [', kind: 'pun' }],
  [{ text: '        "Python"', kind: 'str' }, { text: ',', kind: 'pun' }],
  [{ text: '        "TypeScript"', kind: 'str' }, { text: ',', kind: 'pun' }],
  [{ text: '        "Rust"', kind: 'str' }, { text: ',', kind: 'pun' }],
  [{ text: '    ]', kind: 'pun' }],
  [],
  [{ text: '    interests ', kind: 'key' }, { text: '= [', kind: 'pun' }],
  [{ text: '        "Artificial Intelligence"', kind: 'str' }, { text: ',', kind: 'pun' }],
  [{ text: '        "Systems Engineering"', kind: 'str' }, { text: ',', kind: 'pun' }],
  [{ text: '        "Automation"', kind: 'str' }, { text: ',', kind: 'pun' }],
  [{ text: '    ]', kind: 'pun' }],
];

const lineLengths = LINES.map((line) => line.reduce((sum, t) => sum + t.text.length, 0));
const lineStarts: number[] = [];
let total = 0;
for (const length of lineLengths) {
  lineStarts.push(total);
  total += length + 1;
}

const PLAIN = `class Developer:
    name = "Kauê Leandro"
    alias = "KL"
    role = "Backend Developer"
    languages = ["Python", "TypeScript", "Rust"]
    interests = ["Artificial Intelligence", "Systems Engineering", "Automation"]`;

export default function CodeReveal({
  progressRef,
}: {
  progressRef: { current: number };
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      setVisible(total);
      return;
    }

    const root = rootRef.current;
    if (!root) return;

    let raf = 0;
    let onScreen = false;
    let last = -1;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!onScreen) return;
      const target = Math.round(Math.min(1, Math.max(0, progressRef.current)) * total);
      if (target !== last) {
        last = target;
        setVisible(target);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
      },
      { rootMargin: '80px' },
    );
    io.observe(root);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [progressRef, reduced]);

  const activeLine = Math.min(
    LINES.length - 1,
    Math.max(
      0,
      lineLengths.findIndex((length, i) => visible < (lineStarts[i] ?? 0) + length),
    ),
  );

  return (
    <div ref={rootRef} className="code" aria-hidden="true">
      <p className="sr-only">{PLAIN}</p>
      {LINES.map((line, i) => {
        const lineVisible = Math.max(0, Math.min(lineLengths[i], visible - lineStarts[i]));
        let budget = lineVisible;
        return (
          <div className="code-line" key={i}>
            <span className="code-gutter">{String(i + 1).padStart(2, '0')}</span>
            <span className="code-src">
              {line.map((token, ti) => {
                if (budget <= 0) return null;
                const slice = budget >= token.text.length ? token.text : token.text.slice(0, budget);
                budget -= token.text.length;
                return (
                  <span key={ti} className={token.kind && token.kind !== 'plain' ? token.kind : undefined}>
                    {slice}
                  </span>
                );
              })}
              {i === activeLine && visible < total - 1 ? <span className="code-cursor" /> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
