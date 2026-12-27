'use client';

import {FOOD_CATEGORIES,MAX_POTLUCK_ITEMS,type FoodCategory,type PotluckItem} from '@/domain/match-roster/PotluckInventory';
import {blankPotluckItem} from './PotluckItemFields';
import styles from './PotluckGameControls.module.css';

export const POTLUCK_CATEGORY_ICONS:Record<FoodCategory,string>={main:'🍖',side:'🥗',drink:'🥤',dessert:'🍪',supplies:'🍽️'};
type Response='bringing'|'none'|'unanswered';
const responses:{value:Response;label:string}[]=[
 {value:'bringing',label:'Bringing items'},
 {value:'none',label:'Coming, not bringing anything'},
 {value:'unanswered',label:'Unanswered'},
];

export function PotluckResponseButtons({value,onChange,allowUnanswered=false}:{value:string;onChange:(value:Response)=>void;allowUnanswered?:boolean}){
 return <div className={styles.responseGrid} role="group" aria-label="Contribution response">
  {responses.filter(option=>allowUnanswered||option.value!=='unanswered').map(option=>
   <button key={option.value} type="button" className={styles.choice} data-choice={option.value} aria-pressed={value===option.value} onClick={()=>onChange(option.value)}>
    <span className={styles.check} aria-hidden="true">{value===option.value?'✓':''}</span><span>{option.label}</span>
   </button>
  )}
 </div>;
}

export function PotluckGameItemFields({items,onChange}:{items:PotluckItem[];onChange:(items:PotluckItem[])=>void}){
 const change=(index:number,patch:Partial<PotluckItem>)=>onChange(items.map((item,i)=>i===index?{...item,...patch}:item));
 return <div className={styles.items}>
  {items.map((item,i)=><div className={styles.item} key={i}>
   <div className={styles.heading}><strong>Item {i+1}</strong><button className={styles.remove} type="button" aria-label={'Remove item '+(i+1)} onClick={()=>onChange(items.filter((_,index)=>index!==i))}>Remove</button></div>
   <div className={styles.categoryLabel}>Category</div>
   <div className={styles.categoryGrid} role="group" aria-label={'Category for item '+(i+1)}>
    {FOOD_CATEGORIES.map(option=><button key={option.value} type="button" className={styles.choice} data-category={option.value} aria-pressed={item.category===option.value} onClick={()=>change(i,{category:option.value})}>
      <span className={styles.categoryIcon} aria-hidden="true">{POTLUCK_CATEGORY_ICONS[option.value]}</span><span>{option.label}</span><span className={styles.check} aria-hidden="true">{item.category===option.value?'✓':''}</span>
    </button>)}
   </div>
   <label>Item<input required maxLength={120} placeholder="e.g. Hot dogs" value={item.item} onChange={e=>change(i,{item:e.target.value})}/></label>
   <label><span>Amount <span className={styles.optional}>(optional)</span></span><input maxLength={80} placeholder="e.g. 2 trays or 24" value={item.quantity} onChange={e=>change(i,{quantity:e.target.value})}/></label>
  </div>)}
  <button className={styles.add} type="button" disabled={items.length>=MAX_POTLUCK_ITEMS} onClick={()=>onChange([...items,blankPotluckItem()])}>+ Add {items.length?'another ':''}item</button>
 </div>;
}
