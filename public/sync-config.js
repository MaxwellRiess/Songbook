/* The sync server everyone using this copy of Songbook signs in to.

   Fill these in and friends only ever see "enter your email, enter the
   code": the server step of the sign-in dialog is skipped. Leave them empty
   and each person connects their own Supabase project instead.

   Both values are safe to publish. The publishable key (or legacy anon key)
   only grants what Row Level Security allows, and supabase/schema.sql limits
   every signed-in person to their own songs and playlists. Never put a secret
   or service-role key here. */
export const DEFAULT_SYNC_SERVER = {
  url: "https://rrpwlccsbxthhfklcyzk.supabase.co",
  apiKey: "sb_publishable_auYnIzcEGQfR2HP2E7opJw_gp-5PNUK"
};
