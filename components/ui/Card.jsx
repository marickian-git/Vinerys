import { cx } from './cx';

// „hero” redefinește tokenii de bază cu tokenii cardului principal: tot ce e în el
// (text, butoane, accent) preia culorile hero ale temei (ex. bordo plin în Bento)
const HERO_SCOPE = {
  '--fg': 'var(--hero-fg)',
  '--muted': 'var(--hero-muted)',
  '--chip': 'var(--hero-chip)',
  // Chip-urile și butoanele secundare din card stau pe suprafața hero, nu pe cea a paginii
  '--surface': 'var(--hero-chip)',
  '--border': 'var(--hero-border)',
  '--accent': 'var(--hero-accent)',
  '--primary': 'var(--hero-primary)',
  '--on-primary': 'var(--hero-on-primary)',
  '--link': 'var(--hero-fg)',
  background: 'var(--hero-bg)',
  borderColor: 'var(--hero-border)',
  boxShadow: 'var(--shadow-hero)',
};

const VARIANTS = {
  surface: 'bg-surface shadow-[var(--shadow-card)] [backdrop-filter:var(--blur)]',
  hero: 'text-fg [backdrop-filter:var(--blur)]',
  inset: 'bg-inset',
};

const PADDING = { none: '', sm: 'p-3', md: 'p-4 sm:p-5', lg: 'p-5 sm:p-7' };

export default function Card({ as: Tag = 'div', variant = 'surface', padding = 'md', className, style, children, ...props }) {
  return (
    <Tag
      className={cx('relative rounded-card border border-border text-fg', VARIANTS[variant], PADDING[padding], className)}
      style={variant === 'hero' ? { ...HERO_SCOPE, ...style } : style}
      {...props}
    >
      {children}
    </Tag>
  );
}
