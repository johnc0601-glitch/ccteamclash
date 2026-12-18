export type RegistrationChild={name:string;birth_year:number;requested:boolean;shirt_size:string|null;returning:boolean};
export type RegistrationInput={guardian_name:string;email:string;phone:string;email_opt_in:boolean;children:RegistrationChild[];method:"venmo"|"person"|"optout"};
export type RegistrationRequest=RegistrationInput&{id:string;season_id:string;status:"pending"|"approved"|"declined";submitted_at:string};
export type RegistrationReview={window:{season_id:string|null;label:string;is_open:boolean};requests:RegistrationRequest[];canOpen:boolean};
export type ReviewCommand={kind:"window";season_id:string;open:boolean}|{kind:"approve";id:string;matches:(string|null)[]}|{kind:"decline";id:string};
