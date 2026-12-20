import { useEffect, useRef, useState } from 'react';
import { formatYear } from '../domain/calendar';
import type { Action } from '../domain/types';
import { Icon, type IconName } from './Icon';
import { RichText } from './RichText';

type RevealKind = 'cause' | 'consequence' | 'depth';

const REVEALS: Record<RevealKind, { label: string; icon: IconName; title: string }> = {
  cause: { label: 'Neden', icon: 'question', title: 'Neden oldu?' },
  consequence: {
    label: 'Sonuç',
    icon: 'consequence',
    title: 'Sonra ne değişti?',
  },
  depth: { label: 'Derinlik', icon: 'depth', title: 'Daha derine in' },
};

/** Buttons appear in the order the reveals are defined above. */
const REVEAL_ORDER = Object.keys(REVEALS) as RevealKind[];

interface ActionItemProps {
  action: Action;
}

/**
 * One thing a figure did, with buttons that reveal its cause and consequence
 * (FR-2) and, where the short statement simplifies, the fuller account behind
 * the depth marker (FR-27). The buttons are icons on the line of the action,
 * floated to the right end of its last line, so that the text keeps the whole width of the card.
 */
export function ActionItem({ action }: ActionItemProps) {
  const [open, setOpen] = useState<RevealKind | null>(null);
  const texts: Record<RevealKind, string | undefined> = {
    cause: action.cause,
    consequence: action.consequence,
    depth: action.depth,
  };
  const available = REVEAL_ORDER.filter((kind) => texts[kind]);

  // An explanation may open below the edge of the card; it is brought into sight once it has its full height.
  const openRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const note = openRef.current;
    if (!open || !note) return undefined;
    let cancelled = false;
    void Promise.allSettled(note.getAnimations().map((animation) => animation.finished)).then(() => {
      if (!cancelled) note.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <li className="action" data-testid={`action-${action.id}`}>
      <div className="action__head">
        <span className="action__year">{formatYear(action.year)}</span>
        <p className="action__text">
          <RichText text={action.text} />
          <span className="action__buttons">
            {available.map((kind) => (
              <button
                key={kind}
                type="button"
                className="reveal-btn"
                data-tone={kind}
                aria-label={REVEALS[kind].label}
                title={REVEALS[kind].title}
                aria-expanded={open === kind}
                onClick={() => setOpen(open === kind ? null : kind)}
              >
                <Icon name={REVEALS[kind].icon} />
              </button>
            ))}
          </span>
        </p>
      </div>
      {available.map((kind) => (
        <div key={kind} ref={open === kind ? openRef : undefined} className="reveal" data-open={open === kind} aria-hidden={open !== kind}>
          <div className="reveal__inner">
            <div className="reveal__body" data-tone={kind}>
              <span className="reveal__title">{REVEALS[kind].title}</span>
              {open === kind && <RichText text={texts[kind] ?? ''} />}
            </div>
          </div>
        </div>
      ))}
    </li>
  );
}
