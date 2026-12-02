export const POTLUCK_CATEGORIES = [
  {value:'main',label:'Main dish'},
  {value:'side',label:'Side dish'},
  {value:'drink',label:'Drinks'},
  {value:'dessert',label:'Dessert'},
  {value:'supplies',label:'Plates & supplies'},
  {value:'none',label:'None'},
] as const;

export type PotluckCategory = typeof POTLUCK_CATEGORIES[number]['value'];
export type PreparationStatus = 'Playing' | 'NotPlaying' | 'Unconfirmed';
export type PreparationResponse = {
  status: PreparationStatus;
  singlesAvailable: boolean;
  doublesAvailable: boolean;
  category: PotluckCategory | '';
  item: string;
};

export function validatePreparation(response: PreparationResponse, isHome: boolean): string | null {
  if (response.status === 'NotPlaying') return null;
  if (response.status !== 'Playing') return 'Choose Yes or No.';
  if (!response.singlesAvailable && !response.doublesAvailable) return 'Select at least one round.';
  if (!isHome) return null;
  if (!POTLUCK_CATEGORIES.some(c=>c.value===response.category)) return 'Select a potluck contribution or None.';
  if (response.category !== 'none' && (!response.item.trim() || response.item.trim().length > 120)) return 'Enter what you are bringing (1–120 characters).';
  return null;
}

export function normalizePreparation(response: PreparationResponse, isHome: boolean): PreparationResponse {
  if (response.status !== 'Playing') return {...response,singlesAvailable:false,doublesAvailable:false,category:'',item:''};
  if (!isHome) return {...response,category:'',item:''};
  return {...response,item:response.category==='none'?'':response.item.trim()};
}

export function changePreparationAttendance(response: PreparationResponse, status: PreparationStatus): PreparationResponse {
  if (response.status === status) return response;
  return {status,singlesAvailable:status==='Playing',doublesAvailable:status==='Playing',category:'',item:''};
}
