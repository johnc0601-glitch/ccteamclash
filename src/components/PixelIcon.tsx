/* Original 16x16 pixel glyphs for 86 Clash. Integer coordinates keep the
   silhouettes sharp at small sizes; no raster downloads or theme JS needed. */
type PixelRect = readonly [x:number,y:number,width:number,height:number,fill?:string];
const GOLD='#ffc568', CREAM='#fff3dd', CYAN='#59dbe9', SHADE='#8a9abe';
const sun: readonly PixelRect[] = [
  [6,5,4,6,GOLD],[5,6,6,4,GOLD],[7,1,2,2,GOLD],[7,13,2,2,GOLD],
  [1,7,2,2,GOLD],[13,7,2,2,GOLD],[3,3,2,2,GOLD],[11,3,2,2,GOLD],
  [3,11,2,2,GOLD],[11,11,2,2,GOLD],[6,6,2,2,CREAM],
];
const cloud: readonly PixelRect[] = [
  [5,3,5,2,CREAM],[4,5,7,2,CREAM],[2,6,12,2,CREAM],[1,8,14,3,CREAM],
  [2,11,12,1,SHADE],[3,10,10,1,SHADE],
];
export const PIXEL_ICONS = {
  sun,
  cloud,
  'partly-cloudy': [[3,1,4,1,GOLD],[2,2,6,4,GOLD],[3,6,4,1,GOLD],[4,0,2,1,GOLD],[0,3,1,2,GOLD],[9,3,1,2,GOLD],[1,1,1,1,GOLD],[7,1,1,1,GOLD],[7,5,4,2,CREAM],[5,7,8,2,CREAM],[3,9,12,3,CREAM],[4,12,10,1,SHADE]],
  rain: [...cloud,[3,13,1,2,CYAN],[7,13,1,3,CYAN],[11,13,1,2,CYAN]],
  storm: [...cloud,[8,8,3,3,GOLD],[6,11,5,2,GOLD],[8,13,2,2,GOLD],[7,15,2,1,GOLD]],
  wind: [[1,4,10,1,CYAN],[11,2,3,1,CYAN],[14,3,1,2,CYAN],[12,5,2,1,CYAN],[0,8,12,2,CREAM],[12,9,2,1,CREAM],[14,10,1,2,CREAM],[10,12,4,1,CREAM],[2,12,5,1,CYAN],[7,13,2,1,CYAN],[6,14,2,1,CYAN]],
  snow: [...cloud,[4,12,1,4,CREAM],[3,13,3,1,CREAM],[11,12,1,4,CYAN],[10,14,3,1,CYAN]],
  fog: [[5,2,5,2,CREAM],[3,4,9,2,CREAM],[1,6,14,2,CREAM],[2,10,12,1,SHADE],[0,12,16,1,CREAM],[3,14,10,1,SHADE]],
  trophy: [[4,1,8,2,GOLD],[4,3,8,5,GOLD],[5,8,6,2,GOLD],[6,10,4,1,GOLD],[7,11,2,3,GOLD],[4,14,8,2,GOLD],[1,3,3,1,GOLD],[1,4,1,4,GOLD],[2,8,3,1,GOLD],[12,3,3,1,GOLD],[14,4,1,4,GOLD],[11,8,3,1,GOLD],[5,3,2,4,CREAM],[10,5,2,3,'#b77736'],[4,15,8,1,'#b77736']],
  basket: [[3,1,10,2,GOLD],[2,3,12,1,GOLD],[4,4,1,5,CREAM],[7,4,2,6,SHADE],[11,4,1,5,CREAM],[5,8,1,2,CREAM],[10,8,1,2,CREAM],[2,10,12,2,GOLD],[3,12,10,1,GOLD],[7,13,2,2,CREAM],[4,15,8,1,CREAM]],
  home: [[7,1,2,2],[5,3,6,2],[3,5,10,2],[1,7,14,2],[3,9,10,6],[6,10,4,5,'var(--cc-header-bg,#101020)']],
  team: [[3,1,4,4],[10,2,3,3],[1,7,8,2],[0,9,10,5],[10,7,4,2],[11,9,5,5]],
  league: [[1,10,3,5],[6,6,3,9],[11,2,3,13],[0,15,16,1]],
  me: [[5,1,6,1],[4,2,8,4],[5,6,6,2],[4,10,8,1],[2,11,12,2],[1,13,14,3]],
} as const satisfies Record<string, readonly PixelRect[]>;
export type PixelIconName = keyof typeof PIXEL_ICONS;

export function PixelIcon({name,className,size=24}: {name:PixelIconName;className?:string;size?:number}) {
  // Use currentColor for navigation glyphs so active tabs retain contrast.
  const pixels: readonly PixelRect[] = PIXEL_ICONS[name];
  return <svg className={['cc-pixel-icon',className].filter(Boolean).join(' ')}
    data-pixel-icon={name} width={size} height={size} viewBox="0 0 16 16"
    shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    {pixels.map(([x,y,width,height,fill],index)=><rect key={index} x={x} y={y} width={width} height={height} fill={fill??'currentColor'} stroke="none"/>)}
  </svg>;
}

export function ThemeTrophy({className}: {className?:string}={}) {
  return <>
    <svg className={['cc-classic-icon',className].filter(Boolean).join(' ')} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M8 21h8M12 17v4M7 4h10v7a5 5 0 0 1-10 0V4ZM17 6h4v3a4 4 0 0 1-4 4M7 6H3v3a4 4 0 0 0 4 4"/>
    </svg>
    <PixelIcon name="trophy" className={className}/>
  </>;
}
