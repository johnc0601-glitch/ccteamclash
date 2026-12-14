// UDisc league schedule: https://udisc.com/leagues/level-up-youth-league-CkFWkJ/schedule
// Past event listings only; attendance and editorial recaps have not been inferred.
// Do not add a photo or album until approved for public sharing.
export type LeagueEvent = {
  slug: string;
  date: string;
  course: string;
  city: string;
  detail?: string;
  recap?: string;
  photo?: { src: string; alt: string };
  albumUrl?: string;
};

export const leagueScheduleUrl = "https://udisc.com/leagues/level-up-youth-league-CkFWkJ/schedule";

export const seasonEvents: readonly LeagueEvent[] = [
  { slug: "2026-11-29-uncw", date: "2026-11-29", course: "UNCW", city: "Wilmington" },
  { slug: "2026-11-01-avalon-oaks", date: "2026-11-01", course: "Avalon Oaks", city: "Wilmington" },
  { slug: "2026-10-18-leland", date: "2026-10-18", course: "Leland Disc Golf Course", city: "Leland" },
  { slug: "2026-09-20-harbor", date: "2026-09-20", course: "Harbor Park UMC", city: "Wilmington" },
  { slug: "2026-09-06-arrowhead", date: "2026-09-06", course: "Arrowhead Park", city: "Wilmington" },
  { slug: "2026-05-17-uncw", date: "2026-05-17", course: "UNCW", city: "Wilmington" },
  { slug: "2026-05-03-castle-hayne", date: "2026-05-03", course: "Castle Hayne Park", city: "Castle Hayne", detail: "Back nine" },
  { slug: "2026-04-19-good-hops", date: "2026-04-19", course: "Trinity at Good Hops", city: "Carolina Beach" },
  { slug: "2026-04-12-castle-hayne", date: "2026-04-12", course: "Castle Hayne Park", city: "Castle Hayne", detail: "Front nine" },
  { slug: "2026-03-22-leland", date: "2026-03-22", course: "Leland Disc Golf Course", city: "Leland" },
  { slug: "2026-03-08-avalon-oaks", date: "2026-03-08", course: "Avalon Oaks", city: "Wilmington" },
  { slug: "2026-03-01-harbor", date: "2026-03-01", course: "Harbor Park UMC", city: "Wilmington" },
  { slug: "2026-02-22-harbor", date: "2026-02-22", course: "Harbor Park UMC", city: "Wilmington" },
  { slug: "2026-02-08-arrowhead", date: "2026-02-08", course: "Arrowhead Park", city: "Wilmington" },
];

export const formatEventDate = (date: string) => new Intl.DateTimeFormat("en-US", {
  month: "long", day: "numeric", year: "numeric", timeZone: "UTC"
}).format(new Date(date + "T12:00:00Z"));
