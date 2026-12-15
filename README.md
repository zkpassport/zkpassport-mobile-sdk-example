# ZKPassport mobile SDK examples

Small apps that use the [ZKPassport mobile SDK](https://github.com/zkpassport/zkpassport-packages/blob/rb/mobile-sdk-crate/mobile-sdk/README.md),
and a server that checks their proofs.

| Folder | What it is |
|---|---|
| `server/` | Node server that checks the proofs with `verify()` from `@zkpassport/sdk` |
| `ios/` | iOS app "SDK Host" (SwiftUI) |
| `android/` | Android app "SDK Host" (Jetpack Compose) |
| `react-native/` | Expo app "SDK Host RN" |

Each app asks for a proof, such as "18 or older", shows the SDK's screens, and sends the proofs to the server.

You need an iPhone or a 64-bit ARM Android phone with NFC, and a passport or ID card with a chip.

## 1. Start the server

Needs Node 22 or newer.

```sh
cd server
npm install
npm run dev
```

It prints the addresses to enter in the apps. The phone and the computer must be on the same Wi-Fi.

## 2. Run an app

**iOS** (Xcode)

1. Open `ios/ZKPassportHost.xcodeproj` and pick your iPhone.
2. In Signing & Capabilities, set your own team and bundle id.
3. Press Run.

**Android** (JDK 17 and the Android SDK; phone with USB debugging on)

```sh
cd android
./gradlew :app:installRelease
```

**React Native** (Expo)

```sh
cd react-native
npm install
npx expo prebuild
npm run android   # or: npm run ios
```

For iOS, first set your own `appleTeamId` and `bundleIdentifier` in `react-native/app.config.js`.

## 3. Prove something

1. Enter the server's address and tap "Check server". On iOS, allow local network access when asked.
2. Tap "Prove age 18+" and follow the screens.
3. The server's answer shows below the buttons: `"verified":true`.

## Change a check

The app and the server each hold their own copy of a check, so that the server never trusts the app's. Change both:

- server: `checks` in `server/server.mjs`
- iOS: `Check` in `ios/ZKPassportHost/ContentView.swift`
- Android: `Check` in `android/app/src/main/java/app/zkpassport/sdkhost/MainActivity.kt`
- React Native: `CHECKS` in `react-native/App.tsx`

What does not work yet, such as a face match, is in the
[SDK's readme](https://github.com/zkpassport/zkpassport-packages/blob/rb/mobile-sdk-crate/mobile-sdk/README.md#known-to-fail-in-this-version).
