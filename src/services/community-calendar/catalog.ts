import type {CalendarEvent} from './calendar';

// Publication snapshot: no speculative monthly dates or invented availability.
// Keep the original organizer's event URL and the date each listing was checked.
const checkedOn = '2026-12-29';
const dgs = (slug: string) => `https://www.discgolfscene.com/tournament/${slug}`;
const tournament = (record: Omit<CalendarEvent,'category'|'source'|'checkedOn'>): CalendarEvent => ({...record,category:'tournament',source:'Disc Golf Scene',checkedOn});

export const externalEvents: CalendarEvent[] = [
  tournament({id:'dgs-hangover-2027',title:'8th Annual Hangover Classic',shortTitle:'Hangover Classic',host:'Greenville Disc Golf Club',course:'West Meadowbrook Park',locality:'Greenville, NC',region:'Greenville / Pitt County',startDate:'2027-01-01',time:'9:30 AM',tier:'PDGA XC-tier',registration:'open',closesOn:'2026-12-31',url:dgs('8th_Annual_Hangover_Classic_2027')}),
  tournament({id:'dgs-chili-open-9',title:'The Chili Open 9',host:'Another Round Myrtle Beach',course:'Splinter City DGC',locality:'Myrtle Beach, SC',region:'Grand Strand',startDate:'2027-01-02',time:'9:05 AM',tier:'PDGA C-tier',registration:'waitlist',closesOn:'2027-01-01',spots:{registered:90,capacity:90},url:dgs('The_Chili_Open_9_2027')}),
  tournament({id:'dgs-leftovers-2027',title:'Tournament of Leftovers 2027 Presented by Discmania',shortTitle:'Tournament of Leftovers',host:'Bone Beaupre',course:'Smith Jones Park',locality:'Conway, SC',region:'Grand Strand',startDate:'2027-01-09',time:'9:15 AM',tier:'PDGA C-tier',registration:'open',closesOn:'2027-01-09',url:dgs('Tournament_of_Leftovers_2027_Presented_by_Discmania')}),
  tournament({id:'dgs-joel-finale-2027',title:'Joel Smith Memorial Birdie Shootout — Finale',shortTitle:'Joel Smith Memorial',host:'Scorpion Disc Golf',course:'Barnet Park & Bill Fay Park',locality:'Kinston, NC',region:'Kinston / Lenoir',startDate:'2027-01-10',time:'9:00 AM',tier:'PDGA C-tier',registration:'open',closesOn:'2027-01-09',url:dgs('The_Joel_Smith_Memorial_Finale_2026')}),
  tournament({id:'dgs-usdgc-doubles-2027',title:'USDGC Doubles Qualifier at Glenburnie Park',shortTitle:'USDGC Doubles Qualifier',host:'252DiscGolf',course:'Glenburnie Park',locality:'New Bern, NC',region:'New Bern / Craven',startDate:'2027-02-07',time:'10:30 AM',tier:'Doubles tournament',registration:'open',closesOn:'2027-02-06',url:dgs('INNOVA_Disc_Golf_presents_the_USDGC_Doubles_qualifier_at_Glenburnie_Park_2027')}),
  tournament({id:'dgs-gvdg-chili-2027',title:'GVDG Chili Bowl',host:'Greenville Disc Golf Club',course:'Covenant Church',locality:'Winterville, NC',region:'Greenville / Pitt County',startDate:'2027-02-13',time:'10:00 AM',tier:'PDGA XC-tier',registration:'opening',opensOn:'2027-01-11',opensTime:'7:00 PM ET',url:dgs('2027_GVDG_Chili_Bowl_2027')}),
  tournament({id:'dgs-scorpion-invitational-2027',title:'Scorpion Disc Golf Match Play Invitational',shortTitle:'Scorpion Invitational',host:'Scorpion Disc Golf',course:'Barnet Park & Bill Fay Park',locality:'Kinston, NC',region:'Kinston / Lenoir',startDate:'2027-02-20',endDate:'2027-02-21',tier:'Teams tournament',registration:'invite',url:dgs('Scorpion_Disc_Golf_Match_Play_Invitational_2026')}),
  tournament({id:'dgs-haunted-2027',title:'Haunted Hills Havoc II',host:'252DiscGolf',course:'Glenburnie Park & West Craven Park',locality:'New Bern / Vanceboro, NC',region:'New Bern / Craven',startDate:'2027-10-31',tier:'Singles tournament',registration:'opening',opensOn:'2027-07-01',opensTime:'12:00 AM ET',url:dgs('Haunted_Hills_Havoc_II_2027')}),
  tournament({id:'dgs-kings-cup-2027',title:'Kings Cup XXII Pro / Am',host:'Scorpion Disc Golf',course:'Barnet Park',locality:'Kinston, NC',region:'Kinston / Lenoir',startDate:'2027-01-30',endDate:'2027-01-31',time:'9:00 AM',tier:'PDGA B-tier',registration:'open',closesOn:'2027-01-30',url:dgs('Kings_Cup_XXII_Pro_Am_2027')}),
  ...[{date:'2027-03-05',slug:'sGkpy6'},{date:'2027-03-26',slug:'3fS9dQ'}].map(({date,slug}): CalendarEvent => ({
    id:`udisc-friday-night-lights-${date}`,title:'Friday Night Lights',category:'weekly',host:'Pleasure Island Disc Golf 458',course:'Trinity at Good Hops',locality:'Carolina Beach, NC',region:'Wilmington / Cape Fear',startDate:date,time:'7:00 PM',source:'UDisc',checkedOn,url:`https://udisc.com/events/pleasure-island-disc-golf-458-friday-night-lights-${slug}/about`,
  })),
  // These individual UDisc dates are explicitly published. Never extrapolate indefinitely.
  ...['2027-01-04','2027-01-11','2027-01-18','2027-01-25','2027-02-01','2027-02-08','2027-02-15','2027-02-22','2027-03-01','2027-03-08','2027-03-15','2027-03-22','2027-03-29','2027-04-05'].map((date): CalendarEvent => ({
    id:`udisc-splinter-monday-${date}`,title:'Monday League at Splinter City',shortTitle:'Monday League',category:'weekly',host:'Monday League',course:'Splinter City DGC',locality:'Myrtle Beach, SC',region:'Grand Strand',startDate:date,time:'3:00 PM',source:'UDisc',checkedOn,url:'https://udisc.com/leagues/monday-league-47uUc0/schedule',
  })),
  ...([{date:'2027-01-05',slug:'9xdQTm'},{date:'2027-01-12',slug:'tKxKGw'}]).map(({date,slug}): CalendarEvent => ({
    id:`udisc-bill-smith-${date}`,title:'Tuesday Night Glow Dubs',shortTitle:'Glow Dubs',category:'weekly',host:'Tuesday Night Glow Dubs',course:'Bill Smith Park',locality:'Southport, NC',region:'Brunswick County',startDate:date,time:'6:00 PM',source:'UDisc',checkedOn,url:`https://udisc.com/events/tuesday-night-glow-dubs-${slug}/about`,
  })),
  {id:'udisc-castle-dec-2026',title:'Castle Monthly',category:'monthly',host:'New Hanover Disc Golf Club',course:'Castle Hayne Park',locality:'Castle Hayne, NC',region:'Wilmington / Cape Fear',startDate:'2026-12-12',time:'10:00 AM',source:'UDisc',checkedOn,url:'https://udisc.com/events/new-hanover-disc-golf-club-castle-monthly-vUHQ0n/about'},
  {id:'udisc-arrowhead-dec-2026',title:'Holiday Monthly at Arrowhead',shortTitle:'Arrowhead Monthly',category:'monthly',host:'New Hanover Disc Golf Club',course:'Arrowhead Park',locality:'Wilmington, NC',region:'Wilmington / Cape Fear',startDate:'2026-12-26',time:'8:00 AM',source:'UDisc',checkedOn,url:'https://udisc.com/events/new-hanover-disc-golf-club-the-holiday-monthly-morning-IRJvVZ/about'},
];

export const clubSources: {name:string; region:string; details:string; url:string; source:string}[] = [
  {name:'New Hanover Disc Golf Club',region:'Wilmington / Cape Fear',details:'Castle Hayne and Arrowhead monthlies',source:'UDisc',url:'https://udisc.com/leagues/new-hanover-disc-golf-club-ylnkkB/schedule'},
  {name:'Leland Disc Golf Club',region:'Brunswick County',details:'Monthly, tags and club rounds',source:'UDisc',url:'https://udisc.com/leagues/leland-monthly-qEpyjh/schedule'},
  {name:'Onslow Flying Disc Association',region:'Jacksonville / Onslow',details:'Jacksonville and Richlands monthlies',source:'UDisc',url:'https://udisc.com/leagues/ofda-events-mPKtme/schedule'},
  {name:'JDC of NC',region:'Jacksonville / Onslow',details:'Doubles, tags, tournaments and fundraisers',source:'Facebook',url:'https://www.facebook.com/share/g/1aV4ptYVqN/'},
  {name:'Pleasure Island Disc Golf Club',region:'Wilmington / Cape Fear',details:'Doubles, singles and tag rounds',source:'Disc Golf Scene',url:'https://www.discgolfscene.com/club/8290/pleasure-island-disc-golf-club'},
  {name:'Throw Coast / local club directory',region:'Wilmington / Cape Fear',details:'Brunswick, Leland, Port City Disc Chicks and more',source:'Club website',url:'https://throwcoast.com/pages/local-events'},
  {name:'Greenville Disc Golf Club',region:'Greenville / Pitt County',details:'Monthly tournaments and doubles',source:'Club website',url:'https://gvdgclub.com/'},
  {name:'Discin’ Disciples of Eastern NC',region:'New Bern / Craven',details:'Weekend bag tag events and monthlies',source:'UDisc',url:'https://udisc.com/events/discin-disciples-of-eastern-nc-monthly-ShnOcw/about'},
  {name:'Kinston Disc Golf',region:'Kinston / Lenoir',details:'Monthly mini tournaments',source:'City website',url:'https://www.kinstonnc.gov/387/Disc-Golf'},
  {name:'Fayetteville / Fort Bragg DGC',region:'Fayetteville / Sandhills',details:'Club tournaments and rated leagues',source:'Disc Golf Scene',url:'https://www.discgolfscene.com/club/6453/fayetteville-fort-bragg-dgc'},
  {name:'Level Up Youth Disc Golf',region:'Wilmington / Cape Fear',details:'Youth league and events',source:'League website',url:'https://levelupdg.com/'},
];
