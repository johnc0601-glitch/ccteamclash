
// Commissioner-approved first-half photography. The images are committed in public/rewind/first-half.
export type RewindPhoto = {src:string; alt:string; position?:string; caption?:string};
function localPhoto(filename:string, alt:string, caption:string):RewindPhoto {
 return {src:'/rewind/first-half/'+filename,alt,caption};
}
export const rewindPhotos: {meal:RewindPhoto|null; volunteers:RewindPhoto|null; community:RewindPhoto|null; finale:RewindPhoto[]} = {
 meal:null,
 volunteers:localPhoto('burnt-mill-temporary-course.webp','Blue portable disc golf basket on the grassy course at Burnt Mill Creek','Building temporary courses'),
 community:localPhoto('burnt-mill-community-montage.webp','Six photographs of players, baskets and cypress-lined fairways at Burnt Mill Creek','Introducing Burnt Mill Creek'),
 finale:[],
};

export type MealPhoto = RewindPhoto & {layout:'feature'|'wide'|'portrait'};
export const mealGallery: MealPhoto[] = [
  {
    "src": "/rewind/first-half/meal-05.webp",
    "alt": "Smiling players serving themselves from the potluck buffet",
    "layout": "feature",
    "position": "center 65%"
  },
  {
    "src": "/rewind/first-half/meal-03.webp",
    "alt": "Players sharing lunch at tables in a community hall",
    "layout": "wide",
    "position": "center 60%"
  },
  {
    "src": "/rewind/first-half/meal-10.webp",
    "alt": "Players gathering around a sunny outdoor potluck table",
    "layout": "portrait",
    "position": "center"
  },
  {
    "src": "/rewind/first-half/meal-06.webp",
    "alt": "Players lining up for a hot meal",
    "layout": "portrait",
    "position": "center 68%"
  },
  {
    "src": "/rewind/first-half/meal-02.webp",
    "alt": "Players setting out food on a kitchen counter",
    "layout": "portrait",
    "position": "center 72%"
  },
  {
    "src": "/rewind/first-half/meal-04.webp",
    "alt": "Indoor lunch gathering with buffet and tables",
    "layout": "wide",
    "position": "center 60%"
  },
  {
    "src": "/rewind/first-half/meal-07.webp",
    "alt": "Players serving dessert and sides at an outdoor buffet",
    "layout": "portrait",
    "position": "center"
  },
  {
    "src": "/rewind/first-half/meal-08.webp",
    "alt": "Trays of pulled pork and slow cookers at the potluck",
    "layout": "portrait",
    "position": "center"
  },
  {
    "src": "/rewind/first-half/meal-09.webp",
    "alt": "Young player choosing food under a picnic shelter",
    "layout": "portrait",
    "position": "center"
  },
  {
    "src": "/rewind/first-half/meal-01.webp",
    "alt": "Players gathering under canopies among pine trees",
    "layout": "wide",
    "position": "center 64%"
  }
];

// Matchday action supplied for the Christmas release. Keep each landscape frame intact.
export const competitionGallery: RewindPhoto[] = [
 {src:'/rewind/first-half/matchday-basket.webp',alt:'A disc golfer walks beside a yellow basket with other players behind him'},
 {src:'/rewind/first-half/matchday-wooded-throw.webp',alt:'A player releases a pink disc down a wooded fairway'},
 {src:'/rewind/first-half/matchday-sandy-fairway.webp',alt:'A player follows through on a throw from a green tee pad into a sandy fairway'},
];
