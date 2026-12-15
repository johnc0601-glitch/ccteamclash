// Replace the optional slots with commissioner-approved photos.
// Empty slots intentionally render a designed, photo-ready placeholder.
// Do not use private player photos or invent documentary images.
export type RewindPhoto = {src:string; alt:string; position?:string; caption?:string};
export const rewindPhotos: {meal:RewindPhoto|null; volunteers:RewindPhoto|null; community:RewindPhoto|null; finale:RewindPhoto[]} = {
 meal:null,
 volunteers:null,
 community:null,
 finale:[],
};
