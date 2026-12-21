export function Avatar({ name, handle, url, size }: { name?: string | null; handle: string; url?: string | null; size?: 'lg' }) {
  const letter = (name || handle || '?').trim().charAt(0).toUpperCase();
  return (
    <span className={size === 'lg' ? 'avatar avatar-lg' : 'avatar'} aria-hidden="true">
      {url ? <img src={url} alt="" width={72} height={72} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : letter}
    </span>
  );
}
