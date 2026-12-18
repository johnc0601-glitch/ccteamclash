// UDisc league schedule: https://udisc.com/leagues/level-up-youth-league-CkFWkJ/schedule
// Historical listings and confirmed aggregate attendance; unconfirmed dates remain null.
// Spring recaps adapted from the league's existing public website, https://www.levelupdg.com/.
// Album links are copied from the original publicly shared recap links; no photo files copied.
export type LeagueEvent = {
  slug: string;
  date: string | null;
  dateLabel?: string;
  attendance?: number;
  course: string;
  city: string;
  detail?: string;
  recap?: string;
  photo?: { src: string; alt: string };
  albumUrl?: string;
  recapSource?: string;
};

export const leagueScheduleUrl = "https://udisc.com/leagues/level-up-youth-league-CkFWkJ/schedule";

export const seasonEvents: readonly LeagueEvent[] = [
  { slug: "2026-fall-castle-hayne-finale", date: null, dateLabel: "Fall 2026 · Season finale", course: "Castle Hayne Back 9 Finale", city: "Castle Hayne", detail: "Event 8 of 8 · Rescheduled", attendance: 14, recap: "Fourteen young disc golfers took part in the final recorded event of the fall season at Castle Hayne Park. The Back 9 finale brought the 2026 fall schedule to a close. Thank you to all the players and families who joined Level Up this year." },
  { slug: "2026-11-29-uncw", date: "2026-11-29", course: "UNCW", city: "Wilmington" },
  { slug: "2026-11-01-avalon-oaks", date: "2026-11-01", course: "Avalon Oaks", city: "Wilmington" },
  { slug: "2026-10-18-leland", date: "2026-10-18", course: "Leland Disc Golf Course", city: "Leland" },
  { slug: "2026-09-20-harbor", date: "2026-09-20", course: "Harbor Park UMC", city: "Wilmington" },
  { slug: "2026-09-06-arrowhead", date: "2026-09-06", course: "Arrowhead Park", city: "Wilmington" },
  { slug: "2026-05-17-uncw", date: "2026-05-17", course: "UNCW", city: "Wilmington" },
  { slug: "2026-05-03-castle-hayne", date: "2026-05-03", course: "Castle Hayne Park", city: "Castle Hayne", detail: "Back nine", recap: "Alex Wetherell demonstrated forehand upshots before players tackled the challenging back nine. Groups finished in roughly 90 minutes; AJ Lehmann led scoring. The spring roster reached 36.", albumUrl: "https://photos.app.goo.gl/84m8yviAKZbFjWDZ6", recapSource: "https://www.levelupdg.com/" },
  { slug: "2026-04-19-good-hops", date: "2026-04-19", course: "Trinity at Good Hops", city: "Carolina Beach", recap: "Twenty-two kids learned putting adjustments for headwinds and tailwinds, then competed closely on their cards. Hudson Perez posted the day's best score.", albumUrl: "https://photos.app.goo.gl/NEH3Zwr5ArQ36Rnm9", recapSource: "https://www.levelupdg.com/" },
  { slug: "2026-04-12-castle-hayne", date: "2026-04-12", course: "Castle Hayne Park", city: "Castle Hayne", detail: "Front nine", recap: "Eighteen kids tackled the Castle's front nine after Mitchell Puttbach demonstrated forehand approach shots.", albumUrl: "https://photos.app.goo.gl/nYQZBxn1vpKmzHu29", recapSource: "https://www.levelupdg.com/" },
  { slug: "2026-03-22-leland", date: "2026-03-22", course: "Leland Disc Golf Course", city: "Leland", recap: "Fifteen kids measured forehand and backhand speed using TechDisc at Throw Coast, then learned reach-back technique from Mitchell Puttbach and played Leland.", albumUrl: "https://photos.app.goo.gl/mvq34GrpjGyXBgiT9", recapSource: "https://www.levelupdg.com/" },
  { slug: "2026-03-08-avalon-oaks", date: "2026-03-08", course: "Avalon Oaks", city: "Wilmington", recap: "Eighteen players practiced putting from the treehouse, reviewed grips, and learned standstill throwing technique from Mitchell Puttbach.", albumUrl: "https://adobe.ly/3PqUQiM", recapSource: "https://www.levelupdg.com/" },
  { slug: "2026-03-01-harbor", date: "2026-03-01", course: "Harbor Park UMC", city: "Wilmington", recap: "Sixteen kids, including four newcomers, learned backhand and forehand grips with Andrew Lamont. Carson Ham assisted advanced players, and everyone practiced recording their own scores.", albumUrl: "https://photos.app.goo.gl/ebTSjTjdThUiTaii9", recapSource: "https://www.levelupdg.com/" },
  { slug: "2026-02-22-harbor", date: "2026-02-22", course: "Harbor Park UMC", city: "Wilmington" },
  { slug: "2026-02-08-arrowhead", date: "2026-02-08", course: "Arrowhead Park", city: "Wilmington", recap: "Despite cold, windy weather, 18 kids practiced putting and distance throws before playing age-appropriate layouts. Hunter Feil reached 355 feet; AJ Lehmann finished at −2. Volunteers and sponsors helped launch the season.", recapSource: "https://www.levelupdg.com/" },
];

export const formatEventDate = (date: string) => new Intl.DateTimeFormat("en-US", {
  month: "long", day: "numeric", year: "numeric", timeZone: "UTC"
}).format(new Date(date + "T12:00:00Z"));

// Only these seven spring slots have source recaps. Do not use the same recap for fall.
export const springRecapSlugs = ["2026-02-08-arrowhead","2026-03-01-harbor","2026-03-08-avalon-oaks","2026-03-22-leland","2026-04-12-castle-hayne","2026-04-19-good-hops","2026-05-03-castle-hayne"] as const;
export function springRecapForSlot(slot:number){return seasonEvents.find(e=>e.slug===springRecapSlugs[slot-1]);}
