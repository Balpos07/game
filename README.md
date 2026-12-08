# THE UNPACKING — Play Along

**Think. Play. Unpack.**

A cross-platform game experience inspired by meaningful conversations, faith, culture, everyday life, knowledge and entertainment.

## Branding

The app uses `assets/TOR.png` for its logo, app icon, splash screen, and web favicon. Its core palette is the image’s red (`#DE2B2B`), near-black (`#0D0D11`), and white.

## Run locally

```bash
npm install
npm run web
```

For Android or iOS:

```bash
npm run android
npm run ios
```

Open the general Expo development menu with:

```bash
npm start
```

Vercel builds the static web app with `npx expo export --platform web` and publishes `dist/`.

## Firebase setup

Copy `.env.local.example` to `.env.local` and add your Firebase web configuration.
Expo uses `EXPO_PUBLIC_FIREBASE_*` variable names. Enable Email/Password and Google providers in Firebase Authentication.

Firebase is used for authentication, cloud progress, question updates, friend challenges, and leaderboards.

### Google sign-in

Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` in `.env.local`.
The Expo config derives the iOS URL scheme from the iOS client ID. Add the Android app's signing SHA-1
fingerprint to the matching OAuth client in Google Cloud Console. Native Google sign-in requires a
development build; it is not available in Expo Go. The web flow uses Firebase's Google provider.

### Firestore rules

`firebase.json` points Firebase CLI at `firestore.rules`. After reviewing the rules, deploy them to the
project selected in `.firebaserc` with:

```bash
firebase deploy --only firestore:rules
```

The local rules allow public reads of the bundled question collection. A remote permission warning
continues until the updated rules are deployed to the same Firebase project the app uses.
