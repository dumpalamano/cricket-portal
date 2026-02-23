# 🏏 U16–U18 Cricket County Players Portal — Setup Guide

## What You're Deploying

A multi-user web app with:
- **Google Sign-In** authentication
- **3 role-based portals**: Admin, Player, Parent
- **Firebase Firestore** for real-time data sync (checklist, subjects, progress)
- **GitHub Pages** for free hosting

---

## Step 1 — Create a Firebase Project (Free)

1. Go to **[console.firebase.google.com](https://console.firebase.google.com)**
2. Click **"Add project"**
3. Name it: `cricket-county-portal` (or anything you like)
4. Disable Google Analytics (not needed) → **Create project**

---

## Step 2 — Enable Google Sign-In

1. In Firebase Console → **Authentication** → **Get started**
2. Click **Google** provider → **Enable** → Add your email as support email → **Save**

---

## Step 3 — Create Firestore Database

1. In Firebase Console → **Firestore Database** → **Create database**
2. Choose **"Start in test mode"** (we'll add security rules later)
3. Choose region: `europe-west2` (London) — closest for Surrey → **Done**

---

## Step 4 — Get Your Config Keys

1. In Firebase Console → **Project Settings** (gear icon) → **General**
2. Scroll to **"Your apps"** → Click **"Add app"** → Choose **Web (`</>`)**
3. Register app name: `cricket-portal` → **Register app**
4. Copy the `firebaseConfig` object shown

---

## Step 5 — Add Your Config to the Project

Open **`firebase-config.js`** and replace the placeholder values:

```javascript
const FIREBASE_CONFIG = {
  apiKey:            "AIzaSy...",         // ← your actual values
  authDomain:        "your-project.firebaseapp.com",
  projectId:         "your-project-id",
  storageBucket:     "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123:web:abc123"
};

const ADMIN_EMAILS = [
  "your.email@gmail.com"   // ← your Google account
];
```

---

## Step 6 — Deploy Security Rules

1. Install Firebase CLI (one-time):
   ```bash
   npm install -g firebase-tools
   firebase login
   ```

2. In your project folder:
   ```bash
   firebase init firestore
   # Select your project, use existing firestore.rules file
   firebase deploy --only firestore:rules
   ```

   **Or** paste the contents of `firestore.rules` manually:
   - Firebase Console → Firestore → **Rules** tab → paste → **Publish**

---

## Step 7 — Add Authorised Domain (for GitHub Pages)

1. Firebase Console → **Authentication** → **Settings** → **Authorised domains**
2. Click **Add domain**
3. Add: `YOUR-USERNAME.github.io`

---

## Step 8 — Deploy to GitHub Pages

1. Create a new **public** repo on [github.com](https://github.com)
2. Upload all files:
   - `index.html`
   - `player.html`
   - `admin.html`
   - `parent.html`
   - `styles.css`
   - `app.js`
   - `firebase-config.js`
   - `README.md`
3. Go to **Settings → Pages → Deploy from branch → main → / (root)**
4. Your site is live at: `https://YOUR-USERNAME.github.io/YOUR-REPO/`

---

## Step 9 — First Sign-In (You Become Admin)

1. Go to your live site
2. Sign in with the Google account matching the email in `ADMIN_EMAILS`
3. You'll be automatically routed to the **Admin Portal**

---

## How Your Teammates Sign Up

1. Share the link: `https://YOUR-USERNAME.github.io/YOUR-REPO/`
2. They sign in with Google → automatically become **Players**
3. They get the full player portal

---

## How Parents Join

1. Parent visits the same link and signs in with Google
2. They get the Player portal by default (same as everyone)
3. **You (admin)** go to Admin → Players tab → find the parent → change their role to **"Parent"**
4. Then go to **Admin → Parents tab** → click **"Link Player"** → select their child
5. Parent refreshes — they now see the Parent Portal with their child's progress

---

## Role Summary

| Role   | What They See |
|--------|--------------|
| **Admin** (you) | Full team dashboard, manage all users, roles, parent links, gap alerts |
| **Player** (teammates) | Their personal portal: phases, subjects, checklist (synced to Firestore) |
| **Parent** | Read-only view of their child's progress, subjects, checklist, gap alerts |

---

## Firestore Collections Created Automatically

| Collection | Contents |
|------------|----------|
| `users` | All user profiles, roles, phases |
| `checklists` | Weekly checklist state per user per week |
| `subjects` | Subject list per user |
| `customTasks` | Custom checklist tasks per user |

---

## Troubleshooting

**Sign-in popup blocked?**
→ Allow popups in your browser for the site

**"Permission denied" from Firestore?**
→ Make sure your GitHub Pages domain is added to Firebase Auth → Authorised domains

**Admin not routing to admin portal?**
→ Check your email exactly matches `ADMIN_EMAILS` in `firebase-config.js` (case-insensitive but must match)

**Parent can't see child's data?**
→ Confirm the parent role is set AND the parent is linked to a player in Admin → Parents

---

## Costs

The Firebase Spark (free) plan includes:
- 50,000 reads / day
- 20,000 writes / day
- 1 GB storage
- Sufficient for 30–100 active users with room to grow

GitHub Pages: **free** for public repos.

**Total cost: £0/month** for this scale.
