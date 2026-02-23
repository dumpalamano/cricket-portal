// ============================================================
//  firebase-config.js
//  U16–U18 Cricket County Players Portal
//
//  SETUP: Replace the placeholder values below with your own
//  Firebase project config. See SETUP.md for instructions.
// ============================================================

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDlnUOlhbpE1JUMwAEFxeZ7zjsUmaVftkI",
  authDomain: "cricket-county-portal.firebaseapp.com",
  projectId: "cricket-county-portal",
  storageBucket: "cricket-county-portal.firebasestorage.app",
  messagingSenderId: "308924717",
  appId: "1:308924717:web:317ffd61acfa80796cc3a4"
};

// ── Admin email addresses ────────────────────────────────────
// Add the Google account email(s) that should have admin access.
// The first user to sign in whose email matches this list gets
// auto-assigned the 'admin' role in Firestore.
const ADMIN_EMAILS = [
  "venugopala.dumpala@gmail.com"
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
