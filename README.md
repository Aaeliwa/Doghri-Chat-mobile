# Doghri Chat (mobile)

The ZOHR Lab team chat for Android and iPhone, rebuilt from the Kotlin app in
**React Native + Expo (TypeScript)**, in the ZOHR LAB WEB colours.

## Features

- **Sign in** with payroll ID and password (same staff list and password rule as the Kotlin app); stays signed in.
- **Live team chat** on Firebase (`notifications-d1187` → `chatMessages`), shared with the ZOHR LAB WEB chat widget.
- Your messages on the right, colleagues' on the left with their name; times, *edited* mark, day separators.
- **Copy** a message: it collapses to "✓ Copied" and stays collapsed (remembered on the phone) so similar messages are not copied twice; tap it to show it again.
- **Share to WhatsApp** (or the share sheet), **edit** and **delete** your own messages, long-press for all options.
- **WhatsApp-style formatting**: select text in the message box to get Bold / Italic / Strikethrough / Monospace (`*bold*`, `_italic_`, `~strike~`, `` `code` ``, ```` ```block``` ````), shown styled in the bubbles and live while typing.
- **Message presets** for readings from lab devices: pick a preset (e.g. *Dual media filter · TOC*), fill in its inputs, check the preview, then put it in the message box or send it. Presets are managed by admins in **ZOHR LAB WEB → Admin panel → Chat presets** (`treatment-system-85965` → `chatPresets`).
- **Notifications** for new messages (on/off in the menu), light / dark theme (follows the phone by default), log out.

### Notifications: what Expo can and cannot do

The Kotlin app kept a permanent foreground service. An Expo app cannot, so this app:

1. notifies about new messages while it is running in the background, and
2. checks Firestore in the background about every 15 minutes (the system picks the exact time).

Instant notifications while the app is fully closed would need push messages sent from a server (for example a Cloud Function on new `chatMessages`), which is not part of this project.

## Project layout

```
App.tsx                  app root: theme, toasts, login ⇄ chat
index.ts                 entry (registers the background task first)
src/config/              Firebase connections (chat project, ZOHR LAB WEB main project)
src/data/users.ts        staff list and sign-in rule
src/services/            chat (Firestore), presets, notifications + background check
src/storage/prefs.ts     settings kept on the phone
src/theme/theme.tsx      ZOHR LAB WEB light / dark palettes
src/utils/format.ts      WhatsApp-style formatting parser and the selection toolbar logic
src/components/          bubbles, composer, presets sheet, side menu, action sheet, toast
src/screens/             Login and Chat
```

## Run and build

```bash
npm install
npx expo start              # development (needs a development build for notifications/background tasks)
npm run typecheck           # TypeScript check
npm run build:apk           # installable Android .apk (EAS "preview" profile), needs an Expo account
```

`eas.json` has a `preview` profile that builds an `.apk` (`buildType: apk`) and a `production` profile for the Play Store (`.aab`).
Expo creates and keeps the Android signing key for EAS builds. To keep updating installs of the old Kotlin app
(same package `com.doghri.chat`), upload the old release keystore to EAS (`npx eas-cli credentials`); never commit it.

## Security notes

- The password rule (ID + first letter of the name) is guessable and checked only on the phone. It is kept for
  compatibility; real protection comes from the Firestore rules.
- Firebase web keys in `src/config` are public client identifiers; access is controlled by each project's security rules.
