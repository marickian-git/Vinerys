// Unește clasele condiționale: cx('a', cond && 'b', null) → 'a b'
export function cx(...classes: (string | false | null | undefined | 0)[]): string {
  return classes.filter(Boolean).join(' ');
}

// Focus vizibil comun pentru toate controalele (DESIGN-011: accesibilitate)
export const focusRing = 'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
