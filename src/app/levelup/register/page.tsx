import type {Metadata} from "next";
import Link from "next/link";
import RegistrationForm from "./RegistrationForm";
import {registrationStatus} from "./actions";
import styles from "./register.module.css";
export const metadata:Metadata={title:"Level Up | Season registration",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function RegisterPage(){const status=await registrationStatus();return <main className={styles.preview}><Link href="/levelup">← Level Up home</Link><h1>{status.label} registration</h1>{status.open?<RegistrationForm/>:<section className={styles.payment}><h2>Registration is not open yet.</h2><p>Check back for the next season announcement. Registration is free; contributions to support Level Up are optional.</p></section>}</main>;}
