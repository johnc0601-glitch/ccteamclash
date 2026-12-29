import type {buildPotluckMenu} from '@/domain/match-roster/PotluckMenu';
import type {FoodCategory} from '@/domain/match-roster/PotluckInventory';
import {POTLUCK_CATEGORY_ICONS} from './PotluckGameControls';
import styles from './CompactPotluckInventory.module.css';

type Menu = ReturnType<typeof buildPotluckMenu>;

export function CompactPotluckInventory({menu,readOnly=false}:{menu:Menu;readOnly?:boolean}) {
  const filled=menu.groups.filter(group=>group.items.length>0);
  const empty=menu.groups.filter(group=>group.items.length===0);

  return <>
    <div className={styles.heading}>
      <h2>{readOnly?'Recorded contributions':'What we’re bringing'}</h2>
      <span className={styles.total}>{menu.itemCount} {menu.itemCount===1?'item':'items'} · {filled.length}/{menu.groups.length} categories</span>
    </div>
    {filled.length>0?<div className={styles.menu}>
      {filled.map(group=><section className={styles.category} data-category={group.value} key={group.value}>
        <span className={styles.icon} aria-hidden="true">{POTLUCK_CATEGORY_ICONS[group.value as FoodCategory]}</span>
        <div className={styles.categoryContent}>
          <h3>{group.label}</h3>
          <ul className={styles.items}>
            {group.items.map((item,i)=><li key={item.playerId+'-'+i}>
              <div className={styles.itemLine}>
                <strong>{item.item}</strong>
                {item.quantity?<span className={styles.quantity}>{item.quantity}</span>:null}
              </div>
              <span className={styles.contributor}>{item.playerName}</span>
            </li>)}
          </ul>
        </div>
      </section>)}
    </div>:null}
    {empty.length>0?<div className={styles.unpledged}>
      <h3>Nothing pledged yet</h3>
      <ul aria-label="Categories without pledged items" className={styles.emptyCategories}>
        {empty.map(group=><li key={group.value}>
          <span aria-hidden="true">{POTLUCK_CATEGORY_ICONS[group.value as FoodCategory]}</span>{group.label}
        </li>)}
      </ul>
    </div>:null}
  </>;
}
