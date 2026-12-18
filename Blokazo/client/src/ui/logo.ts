// BRINKFALL logo: a broken halo (the brink) with a falling shard, over a chiselled metal wordmark.
export function logoSVG(o: { width?: number; tagline?: boolean } = {}) {
  const w = o.width ?? 520;
  return `<svg class="bf-logo" viewBox="0 0 520 150" width="${w}" xmlns="http://www.w3.org/2000/svg" aria-label="BRINKFALL">
  <defs>
    <linearGradient id="bfMetal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff8e6"/><stop offset="0.38" stop-color="#e8c47a"/><stop offset="0.52" stop-color="#8a5a22"/>
      <stop offset="0.6" stop-color="#d9a24a"/><stop offset="1" stop-color="#5a3410"/>
    </linearGradient>
    <linearGradient id="bfEdge" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff5a1a" stop-opacity="0"/><stop offset="0.5" stop-color="#ffb347"/><stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/>
    </linearGradient>
    <filter id="bfGlow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <g transform="translate(260 58)">
    <path d="M -168 6 A 172 46 0 0 1 150 -18" fill="none" stroke="url(#bfEdge)" stroke-width="3" filter="url(#bfGlow)"/>
    <path d="M 162 -12 l 14 -4 l -6 12 z" fill="#ffb347" filter="url(#bfGlow)"/>
    <path d="M 176 4 l 9 -2 l -4 8 z" fill="#ff7a2a" opacity="0.8"/>
    <path d="M 184 24 l 6 -1 l -3 6 z" fill="#ff5a1a" opacity="0.6"/>
  </g>
  <text x="260" y="104" text-anchor="middle" font-family="Cinzel, 'Trajan Pro', serif" font-weight="900" font-size="78" letter-spacing="6"
    fill="url(#bfMetal)" stroke="#1a0e06" stroke-width="2.2" paint-order="stroke">BRINKFALL</text>
  <rect x="96" y="116" width="328" height="2" fill="url(#bfEdge)"/>
  ${o.tagline === false ? '' : `<text x="260" y="140" text-anchor="middle" font-family="Teko, 'Barlow Condensed', sans-serif" font-size="20" letter-spacing="9" fill="#c9b8a0">AL BORDE DEL ABISMO</text>`}
</svg>`;
}
