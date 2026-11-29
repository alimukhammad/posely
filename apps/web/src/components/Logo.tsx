export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className={`logo logo--${size}`} aria-label="Posely">
      <span className="logo__dots" aria-hidden="true">
        <i className="dot dot--off" />
        <i className="dot dot--close" />
        <i className="dot dot--good" />
      </span>
      <span className="logo__word" aria-hidden="true">
        Posely
      </span>
    </span>
  );
}
