import type {Metadata} from 'next';
import {CalendarView} from '../CalendarView';
export const metadata:Metadata={title:'Upcoming Tournaments | CCTeamClash',robots:{index:false,follow:false}};
export const revalidate=900;
export default function Page(){return <CalendarView view="tournaments"/>;}
