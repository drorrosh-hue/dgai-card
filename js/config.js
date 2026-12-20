// Public values only: the publishable key is designed to ship in the browser.
// Access is enforced in the database by row-level security and storage policies.
window.DG_CONFIG = {
  SUPABASE_URL: "https://zkdgiqkbfdnfjhstnuet.supabase.co",
  SUPABASE_KEY: "sb_publishable_b0rkRaxzxQI2M-sGaCBQNQ_fbQn-IGg",
  BUCKET: "client-uploads",
  MAX_FILE_BYTES: 50 * 1024 * 1024,
  MAX_FILES: 10,
  // SHA-256 of the admin email (keeps the address out of the public source; real access is enforced by the database)
  ADMIN_EMAIL_SHA256: "ebabd2bc083a2fcf0ff20c7333f622321efb059ac7caed37be0f1fb196a578ab",
  WHATSAPP: "972532405999",
  EMAIL: "dgai.creative@gmail.com"
};
