# Falah · فلاح — Muslim Day Planner

**Plan your day around Salah.** A free, clean daily planner for iOS and Android: prayer times with adhan, Quran and dhikr that move with the prayers, a visual timeline, live countdowns and on-time reminders. No ads, no account, no tracking. Everything is stored on the device.

## Salah, Quran & dhikr
- **Prayer times for your city.** Calculated on the phone with the open-source [Adhan](https://github.com/batoulapps/adhan-js) library, so they're correct every day and work offline. Set your location with GPS or a city search.
- **Calculation method** is picked automatically for your region (Karachi, Umm al-Qura, MWL, ISNA, Egyptian, Singapore, Diyanet and more) and can be changed. **Asr** defaults to Shafi'i and can be switched to Hanafi.
- **Match your mosque:** nudge each prayer ± minutes, and set a fixed **Jumu'ah** time for Fridays.
- **Time at each prayer:** set how long you usually spend at each salah (sunnah, adhkar, walking to the masjid) and Jumu'ah. Prayers show as blocks on the timeline, "after" tasks start once you're done, and the Now card counts down your time at the prayer.
- **Alerts per prayer:** tap to cycle 🔊 adhan / 🔔 notification / 🔕 silent. A master switch mutes all adhan sound, and an optional reminder can come N minutes before each prayer.
- **Prayer tracker:** tick each prayer, with a 7-day grid.
- **Around Salah tasks:** pin any task *before* or *after* a prayer (e.g. Durood 10 min after Maghrib). It moves automatically as prayer times change.
- **Quran:** set reading by minutes or by pages. A page goal moves your bookmark (page, juz, khatm count) when you tick it.
- **Dhikr counts:** a task like "Durood ×100" opens a full-screen tasbih counter and completes itself at the target.
- **Hijri date:** calculated from the moon for your location (Umm al-Qura rule in the Gulf, crescent-visibility rule elsewhere), with a ±day adjustment to match local announcements.
- **Qibla:** a live compass pointing to the Kaaba, with distance.
- **Reliable adhan:** reminders are scheduled a week ahead and re-planned each time you open the app. The app asks for exact-alarm permission and gives brand-specific battery-saver steps.
- **Quick-add templates:** Quran, morning and evening adhkar, Durood Sharif, Tasbih, Surah Al-Mulk, and Surah Al-Kahf on Fridays.

| Welcome | Today | Salah | Around Salah |
|---|---|---|---|
| ![](docs/screenshots/1-welcome.png) | ![](docs/screenshots/2-today.png) | ![](docs/screenshots/3-salah.png) | ![](docs/screenshots/4-around-salah.png) |

## Day planner
- **Visual timeline.** Your day runs from ☀️ wake-up to 🌙 bedtime. Tasks show as colored capsules sized by duration, and free gaps can be tapped to fill them.
- **Now card.** A live countdown for the current task ("39:52 left"), with a progress bar and what's up next. When nothing is running, it counts down to the next task, to wake-up, or to bedtime.
- **Reminders.** Before a task starts (at start, 5, 10, 15, 30 or 60 minutes before), "time's up, next is…" alerts, a wake-up alarm that includes your plan for the day, and a wind-down nudge before bed.
- **Quick add.** The emoji is picked automatically from the title ("run" → 🏃), there are 8 colors, a scroll-wheel time picker, duration chips, and repeat options (once, daily, weekdays, weekly).
- **Anytime tasks** for to-dos without a set time.
- A week strip, a daily progress ring, light and dark themes, a 24-hour clock option, and haptics.

## Tech
Expo SDK 58 (React Native 0.88) with TypeScript. One codebase builds native Android and iOS apps.
- `adhan`: prayer-time calculation. `expo-location`: GPS (only when you tap "Use my location"). City search: Open-Meteo geocoding (free, no key).
- `expo-notifications`: local scheduled reminders. The next 7 days are rescheduled whenever the plan changes or the app opens. iOS allows at most 64 pending reminders.
- `@react-native-async-storage/async-storage`: stores data on the device.
- The UI font is Plus Jakarta Sans. `react-native-svg` draws the logo and progress ring.

```
App.tsx                 root: fonts, splash, onboarding vs. today, reminder sync
src/store.tsx           tasks / completions / settings (saved on the device)
src/notifications.ts    plans and schedules reminders (tasks, prayers, adhan)
src/prayer.ts           prayer times, methods, prayer-anchored tasks, city search
src/time.ts             date helpers and repeat rules
src/theme.ts            colors, light and dark palettes, fonts
src/components/         Today, Timeline, NowCard, WeekStrip, TaskSheet, Salah, Tasbih, Settings, Onboarding, WheelPicker, Logo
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
4. A privacy policy is required: "Falah collects no personal data. Plans are stored only on your device. Location is used on the device only, to calculate prayer times. City search sends the typed city name to Open-Meteo."
5. The bundle ID and package are `app.falah.planner`. Change them in `app.json` before the first upload if you prefer your own.
6. **Exact-alarm permission (Android).** The app declares `SCHEDULE_EXACT_ALARM` so reminders arrive on the minute. On the Play Console declaration form, select "Calendar / reminders app".

## Credits
- Adhan sound (`assets/sounds/adhan.wav`, a 26-second excerpt): *The Adhan – Muslim Call to Prayer* by Aaqib Azeez, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3). The excerpt was trimmed, loudness-normalized and faded; it is shared under the same license. The credit is also shown in the app (Settings → About).
- Prayer times: [Adhan](https://github.com/batoulapps/adhan-js) (MIT).
- City search: [Open-Meteo](https://open-meteo.com/) geocoding API.
