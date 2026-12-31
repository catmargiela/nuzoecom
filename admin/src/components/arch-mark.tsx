/** The NUZO monogram: the "N" framed by a double arch, drawn in the text colour. */
export function ArchMark({ height }: { readonly height: number }) {
  return (
    <svg viewBox="0 0 60 72" height={height} width={(height * 60) / 72} aria-hidden="true" focusable="false">
      <path d="M2 71V30a28 28 0 0 1 56 0v41z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.5 66.5V30.5a23.5 23.5 0 0 1 47 0v36z" fill="none" stroke="currentColor" strokeWidth="0.7" />
      <g transform="translate(12.4 22) scale(1.1)" fill="currentColor">
        <rect x="3" y="0.6" width="1.5" height="34.6" />
        <polygon points="3,0.6 9.4,0.6 29,36 22.6,36" />
        <rect x="27.5" y="0.6" width="1.5" height="35.4" />
        <rect x="0" y="0" width="10" height="1.2" />
        <rect x="0.3" y="34.8" width="7.5" height="1.2" />
        <rect x="23.6" y="0" width="8.2" height="1.2" />
      </g>
    </svg>
  );
}
