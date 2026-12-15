import 'server-only';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

// Commissioner-approved photography. Until assets arrive in the repository,
// existing designed placeholders remain visible instead of broken images.
export type RewindPhoto = {src:string; alt:string; position?:string; caption?:string};
function localPhoto(filename:string, alt:string, caption:string):RewindPhoto|null {
 const src='/rewind/first-half/'+filename;
 return existsSync(join(process.cwd(),'public','rewind','first-half',filename))?{src,alt,caption}:null;
}
export const rewindPhotos: {meal:RewindPhoto|null; volunteers:RewindPhoto|null; community:RewindPhoto|null; finale:RewindPhoto[]} = {
 meal:null,
 volunteers:localPhoto('burnt-mill-temporary-course.webp','Blue portable disc golf basket on the grassy course at Burnt Mill Creek','Building temporary courses'),
 community:localPhoto('burnt-mill-community-montage.webp','Six photographs of players, baskets and cypress-lined fairways at Burnt Mill Creek','Introducing Burnt Mill Creek'),
 finale:[],
};
