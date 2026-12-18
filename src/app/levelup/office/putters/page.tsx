import type {Metadata} from "next";
import Link from "next/link";
import {adminClient,configured} from "../../office/database";
import {putterAdmin} from "../../putters/actions";
import Orders from "./Orders";
import styles from "../../putters/putters.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:{absolute:"Level Up Putter Orders"},robots:{index:false,follow:false}};
export default async function OrdersPage(){
 const authorized=configured()?await adminClient():null;
 if(!authorized)return <main className={styles.site}><div className={styles.wrap}><h1>Merchandise orders</h1><p>Administrator access required.</p><Link href="/levelup/office">Sign in to the Level Up Office</Link></div></main>;
 const result=await putterAdmin({kind:"load"});return <main className={styles.site}><div className={styles.wrap}><Link href="/levelup/office">← Level Up Office</Link><h1>Merchandise orders</h1><p>Christmas putter release · 50 discs total</p>{result.ok?<Orders initial={result.data}/>:<p role="alert">{result.error}</p>}</div></main>;
}
