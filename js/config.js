
window.SUPABASE_URL =
  "https://xnmedlmrsiqfrrojjpys.supabase.co";

window.SUPABASE_ANON_KEY =
  "sb_publishable_zmmB6J0XdqjrgfRAaSbIog_nAq1zBR2";

window.STORAGE_BUCKET = "site-media";

if (!window.supabase) {
  throw new Error("Supabase SDK не загружен");
}

window.supabaseClient = window.supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_ANON_KEY
);
