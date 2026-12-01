import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface Parsed {
  prefix: string;
  suffix: string;
  target: number;
  decimals: boolean;
}

/** Split "R$ 84.210,50" / "3,42%" / "1.284" into prefix, numeric target, suffix. */
function parse(value: string | number): Parsed | null {
  const str = String(value);
  // Match pt-BR format: dots for thousands, comma for decimals
  const m = str.match(/^(\D*?)([\d.]+(?:,\d+)?)(.*)$/);
  if (!m) return null;
  const [, prefix, num, suffix] = m;
  // Convert pt-BR format to JavaScript number: remove dots, replace comma with dot
  const normalized = num.replace(/\./g, '').replace(',', '.');
  const target = parseFloat(normalized);
  if (Number.isNaN(target)) return null;
  return { prefix, suffix, target, decimals: num.includes(',') };
}

/**
 * Counts up from 0 to a numeric value on mount, preserving the original
 * currency prefix, %/unit suffix, decimal precision and thousands separators.
 * Formatted for pt-BR: R$ 1.234,56 (comma decimal, dot thousands).
 * Non-numeric values (e.g. "N/A") render unchanged.
 */
export function AnimatedNumber({
  value,
  duration = 1100,
  className,
}: {
  value: string | number;
  duration?: number;
  className?: string;
}) {
  const parsed = parse(value);
  // Hook reativo: antes era lido uma vez no import do módulo, então mudar a
  // preferência do SO não parava a contagem sem recarregar a página.
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(() =>
    parsed && !prefersReduced ? format(parsed, 0) : String(value)
  );
  const frame = useRef<number>(0);

  useEffect(() => {
    if (!parsed || prefersReduced) {
      setDisplay(String(value));
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(format(parsed, parsed.target * eased));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration, prefersReduced]);

  return <span className={className}>{display}</span>;
}

function format(p: Parsed, n: number): string {
  const num = p.decimals
    ? n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(n).toLocaleString('pt-BR');
  return `${p.prefix}${num}${p.suffix}`;
}
