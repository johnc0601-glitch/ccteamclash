import type {ReactNode} from 'react';

type Props={
  captainView:boolean;
  hasRequests:boolean;
  columnsClassName:string;
  stackClassName:string;
  requests:ReactNode;
  inventory:ReactNode;
  contribution:ReactNode;
  summary:ReactNode;
  feedback?:ReactNode;
};

/** DOM order follows each role's workflow, including on narrow screens and for keyboard navigation. */
export function PotluckSectionLayout({captainView,hasRequests,columnsClassName,stackClassName,requests,inventory,contribution,summary,feedback}:Props){
  if(captainView)return <>
    {summary}
    {feedback}
    <div className={columnsClassName} data-view="captain">
      <div className={stackClassName}>{contribution}{requests}</div>
      {inventory}
    </div>
  </>;
  return <>
    <div className={columnsClassName} data-view="player">
      <div className={stackClassName}>{hasRequests?requests:null}{inventory}</div>
      <div className={stackClassName}>{contribution}{feedback}</div>
    </div>
    {summary}
  </>;
}
