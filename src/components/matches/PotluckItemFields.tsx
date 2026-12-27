'use client';
import {FOOD_CATEGORIES,MAX_POTLUCK_ITEMS,type PotluckItem,type FoodCategory} from '@/domain/match-roster/PotluckInventory';
import styles from './MatchdayPreparationForm.module.css';

export const blankPotluckItem=():PotluckItem=>({category:'main',item:'',quantity:''});
export function PotluckItemFields({items,onChange}:{items:PotluckItem[];onChange:(items:PotluckItem[])=>void}){
 const change=(index:number,patch:Partial<PotluckItem>)=>onChange(items.map((item,i)=>i===index?{...item,...patch}:item));
 return <div className={styles.inventoryItems}>
  {items.map((item,i)=><div className={styles.inventoryItem} key={i}>
    <label>Category<select value={item.category} onChange={e=>change(i,{category:e.target.value as FoodCategory})}>{FOOD_CATEGORIES.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
    <label>Item<input value={item.item} maxLength={120} onChange={e=>change(i,{item:e.target.value})} placeholder="e.g. Hot dogs" required/></label>
    <label>Quantity (optional)<input value={item.quantity} maxLength={80} onChange={e=>change(i,{quantity:e.target.value})} placeholder="e.g. 24 or 2 trays"/></label>
    <button type="button" onClick={()=>onChange(items.filter((_,index)=>index!==i))} aria-label={'Remove contribution '+(i+1)}>Remove item</button>
  </div>)}
  <button type="button" disabled={items.length>=MAX_POTLUCK_ITEMS} onClick={()=>onChange([...items,blankPotluckItem()])}>+ Add {items.length?'another ':''}item</button>
 </div>;
}
