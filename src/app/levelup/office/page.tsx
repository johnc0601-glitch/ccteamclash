import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveHeader, ArchiveFooter } from "../ArchiveCards";
import levelup from "../levelup.module.css";
import styles from "./office.module.css";
import { adminClient, configured, loadOffice } from "./database";
import { login, logout } from "./actions";
import Office from "./Office";

export const metadata:Metadata={title:{absolute:"Level Up Office"},robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function OfficePage({searchParams}:{searchParams:Promise<{login?:string}>}){
 const params=await searchParams;
 const enabled=configured();
 const db=enabled?await adminClient():null;
 let data=null;
 let failed=false;
 if(db){try{data=await loadOffice(db);}catch{failed=true;}}
 return <div className={levelup.site}><ArchiveHeader/><main className={levelup.wrap}>
 {!enabled?<Office initial={null} demo/>:db?<>
 <p><Link href="/levelup/office/putters">Manage putter orders →</Link></p>
 <form action={logout} className={styles.signout}><button>Sign out</button></form>
 {failed||!data?<p className={styles.demo}>Unable to read the Level Up database. Verify the dedicated project migrations and permissions.</p>:<Office initial={data}/>}
 </>:<section className={styles.login}><p className={styles.eyebrow}>PRIVATE ADMINISTRATION</p><h1>Level Up Office</h1><p>Sign in with your authorized administrator account.</p>{params.login==="failed"&&<p role="alert">Unable to sign in. Verify your credentials and administrator access.</p>}<form action={login}><label>Email<input type="email" name="email" autoComplete="username" required/></label><label>Password<input type="password" name="password" autoComplete="current-password" required/></label><button>Sign in</button></form></section>}
 </main><ArchiveFooter/></div>;
}
