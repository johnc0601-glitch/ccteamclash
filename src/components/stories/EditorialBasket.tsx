/**
 * Small, decorative editorial end mark. Proportions follow a full-height
 * disc golf target: narrow deflection band, shallow tray, exposed ground pole.
 */
export function EditorialBasket({className}:{className?:string}){
  return (
    <svg className={className} viewBox="0 0 180 90" aria-hidden="true" focusable="false" data-editorial-basket="" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 44H61M119 44H168" opacity=".35" strokeWidth=".9"/>
      {/* The ground-mounted center post runs continuously through the target. */}
      <path d="M90 8V85M85 85H95" strokeWidth="1.7"/>
      {/* Thin, slightly elliptical deflection band. */}
      <ellipse cx="90" cy="7" rx="15.5" ry="2.7"/>
      <path d="M74.5 7v4c0 1.5 6.9 2.7 15.5 2.7s15.5-1.2 15.5-2.7V7"/>
      {/* Separate chains terminate at the lower retaining ring. */}
      <g strokeWidth="1.15">
        <path d="M77 12Q78 24 85.5 34M82 13Q83 24 87.4 34M87 13.5Q88 24 89 34M93 13.5Q92 24 91 34M98 13Q97 24 92.6 34M103 12Q102 24 94.5 34"/>
        <ellipse cx="90" cy="34.5" rx="4.8" ry="1.4"/>
      </g>
      {/* Shallow catch tray: the lip is wider than the upper band. */}
      <ellipse cx="90" cy="37" rx="18.5" ry="3.7"/>
      <path d="M71.5 37L76 46Q90 51 104 46L108.5 37M74 42Q90 47 106 42M79 40L81.5 47.4M85 40.5L86 48.7M95 40.5L94 48.7M101 40L98.5 47.4"/>
    </svg>
  );
}
