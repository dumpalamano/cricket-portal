// ============================================================
//  firebase-config.js
//  U16–U18 Cricket County Players Portal
//
//  SETUP: Replace the placeholder values below with your own
//  Firebase project config. See SETUP.md for instructions.
// ============================================================

const FIREBASE_CONFIG = {
  apiKey:            "PASTE_YOUR_API_KEY_HERE",
  authDomain:        "PASTE_YOUR_AUTH_DOMAIN_HERE",
  projectId:         "PASTE_YOUR_PROJECT_ID_HERE",
  storageBucket:     "PASTE_YOUR_STORAGE_BUCKET_HERE",
  messagingSenderId: "PASTE_YOUR_MESSAGING_SENDER_ID_HERE",
  appId:             "PASTE_YOUR_APP_ID_HERE"
};

// ── Admin email addresses ────────────────────────────────────
// Add the Google account email(s) that should have admin access.
// The first user to sign in whose email matches this list gets
// auto-assigned the 'admin' role in Firestore.
const ADMIN_EMAILS = [
  "YOUR_GOOGLE_EMAIL_HERE@gmail.com"
  // Add more admin emails here if needed:
  // "another_admin@gmail.com",
];

// ── App metadata ─────────────────────────────────────────────
const APP_META = {
  name:    "U16–U18 Cricket County Players Portal",
  version: "2.0.0",
  phases: [
    { id: 1, label: "Foundation",  dates: "Now → April",     color: "#52b788" },
    { id: 2, label: "Intensify",   dates: "April → May",     color: "#c8a84b" },
    { id: 3, label: "Exam Mode",   dates: "May",             color: "#e87c82" },
    { id: 4, label: "Cricket Season", dates: "June onwards", color: "#a78bfa" }
  ]
};
