# Ludo Family — Google Play Store & AdMob Publishing Guide

This project ships as a full-stack Ludo game (React + Express + WebSocket multiplayer server) structured to wrap cleanly into a native Android App Bundle (`.aab`) using **Capacitor** and **`@capacitor-community/admob`**.

## 1. Local Setup & Build

```bash
npm install
npm run build
```

For online multiplayer across devices, deploy this Node server (`server.ts`) to any HTTPS host (Cloud Run, Railway, Render, Fly.io, etc.) and point your Capacitor `server.url` (or WebSocket endpoint) to that live origin.

## 2. Create the Android Project with Capacitor

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor-community/admob
npx cap add android
npx cap sync android
```

## 3. Connect Your Real Google AdMob Account

1. Sign in to [Google AdMob](https://admob.google.com/) and create an **Android** app named `Ludo Family`.
2. Copy your **App ID** (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`).
3. Create ad units for:
   - **Rewarded** (used for +150 coins, 2× victory bonus, and Lucky Re-roll)
   - **Banner** (optional, bottom of lobby)
   - **Interstitial** (optional, between matches)
4. Update `android/app/src/main/AndroidManifest.xml` using the template in `android-setup/AndroidManifest.admob.xml`.
5. Create a `.env` file before building the production web bundle:

```env
VITE_ADMOB_APP_ID="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY"
VITE_ADMOB_REWARDED_ID="ca-app-pub-XXXXXXXXXXXXXXXX/1111111111"
VITE_ADMOB_BANNER_ID="ca-app-pub-XXXXXXXXXXXXXXXX/2222222222"
VITE_ADMOB_INTERSTITIAL_ID="ca-app-pub-XXXXXXXXXXXXXXXX/3333333333"
```

> Never click your own live ads during testing. Keep the default Google sample IDs in `src/services/admob.ts` until you are ready to submit to Google Play.

## 4. Generate a Signed `.aab` for Google Play Console

1. Run `npx cap sync android && npx cap open android`.
2. In Android Studio, choose **Build → Generate Signed App Bundle / APK…**.
3. Pick **Android App Bundle**, create/select your upload keystore (store it safely!), and export the **release** `.aab`.
4. In Google Play Console:
   - Upload the `.aab` to **Closed testing** first.
   - Complete **App content** (Privacy policy, **Contains ads = Yes**, Target audience, and Data safety).
   - Provide your launcher icon (`512x512` PNG), feature graphic (`1024x500`), and phone screenshots.
   - Publish to **Production** once closed testing passes Google's review.

## 5. Alternative: Build `.aab` in the Cloud with GitHub Actions (No Android Studio Needed)

This repo includes `.github/workflows/build-aab.yml`. Every push to `main` (or manual run under **Actions → Build Android AAB (Play Store) → Run workflow**) builds `app-release.aab` and uploads it as a downloadable artifact.

### Optional GitHub Secrets (`Settings → Secrets and variables → Actions`)

| Secret | Purpose |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded upload `.jks` keystore (required for a **signed** `.aab`) |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias inside the keystore |
| `ANDROID_KEY_PASSWORD` | Key password |
| `VITE_ADMOB_APP_ID` | Live Google AdMob App ID (`ca-app-pub-...~...`) |
| `VITE_ADMOB_REWARDED_ID` | Live Rewarded Ad Unit ID |
| `VITE_ADMOB_BANNER_ID` | Live Banner Ad Unit ID |
| `VITE_ADMOB_INTERSTITIAL_ID` | Live Interstitial Ad Unit ID |
| `CAPACITOR_SERVER_URL` | Live HTTPS server URL (required for online rooms & Facebook Login) |

Without the 4 `ANDROID_KEYSTORE_*` secrets, the workflow still runs and produces an **unsigned** test `.aab`. Generate a keystore once with:

```bash
keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
base64 -w 0 upload-keystore.jks
```

Keep `upload-keystore.jks` and its passwords backed up safely outside Git.

