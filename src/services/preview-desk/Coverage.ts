import type {CoverageKind} from './PreviewDesk';

/** Exact full-name matching, with word boundaries that handle punctuation and Unicode. */
function named(text:string,name:string){
  const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return new RegExp('(?<![\\p{L}\\p{N}])'+escaped+'(?![\\p{L}\\p{N}])','iu').test(text);
}

/** Distinguish positive editorial recognition from an opponent listed in a result.
 * Unstructured or ambiguous prose stays an unclassified mention for manual review.
 */
export function classifyRecapCoverage(body:string[],name:string):CoverageKind{
  let opponent=false,other=false;
  for(const line of body){
    if(!named(line,name))continue;
    const [tag,label,detail,prose]=line.split('|');
    if(tag===':::mover'&&detail&&named(detail,name))return 'recap recognition';
    if(tag===':::pulse'&&detail){
      const sides=detail.split(/\s+over\s+/i);
      if(sides.length===2){
        if(named(sides[0],name))return 'recap recognition';
        if(named(sides[1],name)){opponent=true;continue;}
      }
    }
    if(tag===':::discovery'&&prose){
      // Only clear achievement blocks or the winner of an explicit result.
      if(/^(Perfect (?:Days|Records)|Two Shots to Remember)/i.test(label)&&named(prose,name))return 'recap recognition';
      const sides=prose.split(/\s+defeated\s+/i);
      if(sides.length===2){
        if(named(sides[0],name))return 'recap recognition';
        if(named(sides[1],name)){opponent=true;continue;}
      }
    }
    other=true;
  }
  return other?'recap mention':opponent?'recap opponent':'recap mention';
}
