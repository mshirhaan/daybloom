# Daybloom 🌸

**Plan your day in seconds.** A free, clean daily planner for iOS and Android, with a visual timeline, live countdowns and on-time reminders. No ads, no account, no tracking. Everything is stored on the device.

| Welcome | Today | New task | Dark |
|---|---|---|---|
| ![](docs/screenshots/1-welcome.png) | ![](docs/screenshots/3-today.png) | ![](docs/screenshots/4-new-task.png) | ![](docs/screenshots/5-today-dark.png) |

## Features
- **Visual timeline.** Your day runs from ☀️ wake-up to 🌙 bedtime. Tasks show as colored capsules sized by duration, and free gaps can be tapped to fill them.
- **Now card.** A live countdown for the current task ("39:52 left"), with a progress bar and what's up next. When nothing is running, it counts down to the next task, to wake-up, or to bedtime.
- **Reminders.** Before a task starts (at start, 5, 10, 15, 30 or 60 minutes before), "time's up, next is…" alerts, a wake-up alarm that includes your plan for the day, and a wind-down nudge before bed.
- **Quick add.** The emoji is picked automatically from the title ("run" → 🏃), there are 8 colors, a scroll-wheel time picker, duration chips, and repeat options (once, daily, weekdays, weekly).
- **Anytime tasks** for to-dos without a set time.
- A week strip, a daily progress ring, light and dark themes, a 24-hour clock option, and haptics.

## Tech
Expo SDK 58 (React Native 0.88) with TypeScript. One codebase builds native Android and iOS apps.
- `expo-notifications`: local scheduled reminders. The next 7 days are rescheduled whenever the plan changes or the app opens. iOS allows at most 64 pending reminders.
- `@react-native-async-storage/async-storage`: stores data on the device.
- The UI font is Plus Jakarta Sans. `react-native-svg` draws the logo and progress ring.

```
App.tsx                 root: fonts, splash, onboarding vs. today, reminder sync
src/store.tsx           tasks / completions / settings (saved on the device)
src/notifications.ts    plans and schedules reminders
src/time.ts             date helpers and repeat rules
src/theme.ts            colors, light and dark palettes, fonts
src/components/         Today, Timeline, NowCard, WeekStrip, TaskSheet, Settings, Onboarding, WheelPicker, Logo
```

## Run it
```bash
npm install
npx expo start          # then press "a" (Android) or "i" (iOS), or "w" for the browser
```

## Build an installable APK (Android)
**Option A: Expo's cloud build.** Free tier, no Android SDK needed.
```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
This gives you a download link and a QR code for the `.apk`. Open it on the phone to install.

**Option B: local build.** Needs the Android SDK (with its licenses accepted) and JDK 17+.
```bash
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

## Publish to the stores
1. **Google Play.** A developer account has a one-time $25 fee. Build an app bundle with `npx eas-cli build -p android --profile production`, then upload it in Play Console or run `npx eas-cli submit -p android`.
2. **App Store.** Needs an Apple Developer Program membership ($99/year). Run `npx eas-cli build -p ios --profile production`, then `npx eas-cli submit -p ios`. No Mac is needed: EAS builds iOS in the cloud.
3. Store assets: `docs/store-icon-512.png` (Play icon) and the screenshots in `docs/screenshots/`.
4. A privacy policy is required: "Daybloom collects no data. All plans are stored only on your device."
5. The bundle ID and package are `app.daybloom.planner`. Change them in `app.json` before the first upload if you prefer your own.
6. **Exact-alarm permission (Android).** The app declares `SCHEDULE_EXACT_ALARM` so reminders arrive on the minute. On the Play Console declaration form, select "Calendar / reminders app".
