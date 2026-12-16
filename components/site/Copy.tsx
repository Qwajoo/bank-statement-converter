import { Fragment, type ReactNode } from 'react';
/** Render the limited inline markup used by the approved copy. */
export function renderCopy(text: string): ReactNode {
  return text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <a key={i} href={link[2]}>{link[1]}</a>;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2,-2)}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}
