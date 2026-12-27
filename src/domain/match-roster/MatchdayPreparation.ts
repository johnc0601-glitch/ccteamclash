import {POTLUCK_CATEGORIES,responseItems,normalizeItems,validateItems,type PotluckCategory,type PotluckItem} from './PotluckInventory';
export {POTLUCK_CATEGORIES,type PotluckCategory} from './PotluckInventory';
export type PreparationStatus = 'Playing' | 'NotPlaying' | 'Unconfirmed';
export type PreparationResponse = {
  status: PreparationStatus;
  singlesAvailable: boolean;
  doublesAvailable: boolean;
  category: PotluckCategory | '';
  item: string;
  items?: PotluckItem[];
};

export function validatePreparation(response: PreparationResponse, isHome: boolean): string | null {
  if (response.status === 'NotPlaying') return null;
  if (response.status !== 'Playing') return 'Choose Yes or No.';
  if (!response.singlesAvailable && !response.doublesAvailable) return 'Select at least one round.';
  if (!isHome) return null;
  if (!POTLUCK_CATEGORIES.some(c=>c.value===response.category)) return 'Select a potluck contribution or None.';
  const items=responseItems(response);
  if(response.category==='none') return items.length?'Choose None or list your contributions, not both.':null;
  if (!items.length || !validateItems(items)) return 'Enter a valid item (1–120 characters) and optional quantity (up to 80 characters) for each contribution.';
  return null;
}

export function normalizePreparation(response: PreparationResponse, isHome: boolean): PreparationResponse {
  if (response.status !== 'Playing') return {...response,singlesAvailable:false,doublesAvailable:false,category:'',item:'',...(response.items?{items:[]}: {})};
  if (!isHome) return {...response,category:'',item:'',...(response.items?{items:[]}: {})};
  if(response.items){const items=normalizeItems(response.items);return {...response,items,category:response.category==='none'?'none':items[0]?.category??'',item:response.category==='none'?'':items[0]?.item??''};}
  return {...response,item:response.category==='none'?'':response.item.trim()};
}

export function changePreparationAttendance(response: PreparationResponse, status: PreparationStatus): PreparationResponse {
  if (response.status === status) return response;
  return {status,singlesAvailable:status==='Playing',doublesAvailable:status==='Playing',category:'',item:''};
}
