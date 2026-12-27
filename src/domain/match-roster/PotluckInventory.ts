import type {PreparationResponse} from './MatchdayPreparation';
export const POTLUCK_CATEGORIES = [
  {value:'main',label:'Main dish'},
  {value:'side',label:'Side dish'},
  {value:'drink',label:'Drinks'},
  {value:'dessert',label:'Dessert'},
  {value:'supplies',label:'Plates & supplies'},
  {value:'none',label:'None'},
] as const;

export type PotluckCategory = typeof POTLUCK_CATEGORIES[number]['value'];


export type FoodCategory=Exclude<PotluckCategory,'none'>;
export type PotluckItem={category:FoodCategory;item:string;quantity:string};
export const FOOD_CATEGORIES=POTLUCK_CATEGORIES.filter(c=>c.value!=='none');
export const MAX_POTLUCK_ITEMS=12;
export const MAX_POTLUCK_NEEDS=20;

export function isFoodCategory(value:unknown):value is FoodCategory {
  return FOOD_CATEGORIES.some(c=>c.value===value);
}
export function responseItems(response:Pick<PreparationResponse,'category'|'item'|'items'>):PotluckItem[]{
  return response.items??(isFoodCategory(response.category)?[{category:response.category,item:response.item,quantity:''}]:[]);
}
export function normalizeItems(items:PotluckItem[]):PotluckItem[]{
  return items.map(i=>({category:i.category,item:i.item.trim(),quantity:i.quantity.trim()}));
}
export function validateItems(items:unknown):items is PotluckItem[]{
  return Array.isArray(items)&&items.length<=MAX_POTLUCK_ITEMS&&items.every(i=>i&&typeof i==='object'&&isFoodCategory(i.category)&&typeof i.item==='string'&&i.item.trim().length>0&&i.item.trim().length<=120&&typeof i.quantity==='string'&&i.quantity.trim().length<=80);
}
export function parseItems(value:string):PotluckItem[]|null{
  try{const parsed:unknown=JSON.parse(value);return validateItems(parsed)?normalizeItems(parsed):null;}catch{return null;}
}
export function parseNeeds(value:string):string[]|null{
  const items=value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  return items.length<=MAX_POTLUCK_NEEDS&&items.every(s=>s.length<=120)?items:null;
}
