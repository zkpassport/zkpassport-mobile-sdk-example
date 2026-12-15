# ZKPassport Mobile SDK examples

Example apps for the [ZKPassport Mobile SDK](https://github.com/zkpassport/zkpassport-packages/blob/rb/mobile-sdk-crate/mobile-sdk/README.md),
and a small server that verifies their proofs. Use them to try the SDK or as a starting point for your own app.

| Folder | What's inside |
|---|---|
| [`server/`](server) | Node.js server that verifies proofs with [`@zkpassport/sdk`](https://www.npmjs.com/package/@zkpassport/sdk) |
| [`ios/`](ios) | **SDK Host**, a SwiftUI app |
| [`android/`](android) | **SDK Host**, a Jetpack Compose app |
| [`react-native/`](react-native) | **SDK Host RN**, an Expo app for iOS and Android |

**How it works:** the app asks for a proof, such as "18 or older". The SDK reads the user's ID and creates the proof.
The app sends the proof to the server, and the server verifies it.

| 1. Tap a button in the example app | 2. The SDK shows the request | 3. The server's answer appears |
|:-:|:-:|:-:|
| <img src="screenshots/app.png" width="240" alt="SDK Host with the server address and the list of buttons"> | <img src="screenshots/request.png" width="240" alt="The SDK's screen asks to check that you are 18 or older"> | <img src="screenshots/result.png" width="240" alt="SDK Host shows verified: true below the buttons"> |

<sub>The Android app. Between steps 2 and 3, the SDK scans the ID and reads its chip.</sub>

## Before you start

You need Node.js 22.13 or newer for the server, a passport or ID card with a chip, and the tools for one platform:

| Platform | Phone | Tools |
|---|---|---|
| iOS | iPhone with iOS 16.4 or newer | Mac with Xcode (tested with 26.6) and a paid Apple Developer account, which NFC requires |
| Android | Android 8 or newer, 64-bit ARM, with NFC | JDK 17 and the Android SDK |
| React Native | Same as above | Same as above, plus CocoaPods for iOS |

> [!TIP]
> No passport or phone at hand? The Android app includes a [test passport](#try-it-without-an-id) that also works in an
> emulator.

## Quick start

### 1. Start the server

```sh
git clone https://github.com/zkpassport/zkpassport-mobile-sdk-example.git
cd zkpassport-mobile-sdk-example/server
npm install
npm run dev
```

The server prints its addresses. You'll enter the one with your computer's IP address in the app, for example
`http://192.168.1.11:3000`.

Leave the server running, and make sure your phone and computer are on the same Wi-Fi network.

### 2. Run an app

Pick one platform. Open a second terminal in the root folder of this repo.

#### iOS

1. Open `ios/ZKPassportHost.xcodeproj` in Xcode.
2. Select the `ZKPassportHost` target. Under **Signing & Capabilities**, choose your team and enter your own bundle
   identifier.
3. Connect your iPhone, select it at the top of the window, and press **Run**.

#### Android

1. Turn on USB debugging on your phone and connect it to your computer.
2. Install the app:

   ```sh
   cd android
   ./gradlew :app:installRelease
   ```

3. Open **SDK Host** on your phone.

#### React Native

1. Connect your phone. On Android, turn on USB debugging first.
2. For iOS only: set your own `appleTeamId` and `bundleIdentifier` in `react-native/app.config.js`.
3. Install and start the app:

   ```sh
   cd react-native
   npm install
   npm run android   # for iOS: npm run ios
   ```

### 3. Create your first proof

1. Enter the server address from step 1 and tap **Check server**. You should see `{"ok":true}`. If your iPhone asks for
   access to your local network, allow it.
2. Tap **Prove age 18+** and follow the instructions on the screen.
3. Look at the server's answer below the buttons. `"verified":true` means that the proof is valid.

## Try it without an ID

In the Android app, tap **Prove age 18+ with test passport**. It uses a made-up passport, so there is nothing to scan.

This also works in a 64-bit ARM emulator, the default on Macs with Apple silicon. There, enter `http://10.0.2.2:3000` as
the server address.

## What you can try

| Button | What it shows | iOS | Android | React Native |
|---|---|:-:|:-:|:-:|
| Prove age 18+ | The simplest request | ✅ | ✅ | ✅ |
| … and show nationality | Reveals one detail from the ID | ✅ | ✅ | |
| … without a unique id | The server can't recognize a returning user | ✅ | ✅ | |
| … as one proof for a contract | A single proof for a contract on an EVM chain | ✅ | ✅ | ✅ |
| … as one proof for Aztec | A single proof for a contract on Aztec | ✅ | ✅ | ✅ |
| … with more conditions | Expiry date, nationality, issuing country and sanctions, linked to a wallet address | ✅ | ✅ | ✅ |
| … with test passport | No ID needed | Debug builds | ✅ | |
| Prove with a dashboard policy | Uses conditions set in the ZKPassport dashboard | ✅ | ✅ | ✅ |

Face match, Aadhaar and IDs without a chip don't work in third-party apps yet. See the
[current limits](https://github.com/zkpassport/zkpassport-packages/blob/rb/mobile-sdk-crate/mobile-sdk/README.md#known-to-fail-in-this-version).

## Change a request

Each request is defined twice: in the app, which asks for the proof, and on the server, which verifies it. This way, the
server never has to trust what the app says it asked for. Always change both, or verification will fail.

| Where | What to change |
|---|---|
| Server | `checks` in [`server.mjs`](server/server.mjs) |
| iOS | `Check` in [`ContentView.swift`](ios/ZKPassportHost/ContentView.swift) |
| Android | `Check` in [`MainActivity.kt`](android/app/src/main/java/app/zkpassport/sdkhost/MainActivity.kt) |
| React Native | `CHECKS` in [`App.tsx`](react-native/App.tsx) |

The examples use `localhost` as their domain. In your own app and server, use your website's domain.

## Troubleshooting

| Problem | What to do |
|---|---|
| **Check server** fails | Check that both devices are on the same Wi-Fi and that the address is right. On iPhone, also turn on the app under Settings > Privacy & Security > Local Network. |
| `EADDRINUSE` when the server starts | Port 3000 is already in use. Run `PORT=3001 npm run dev` and use the new address in the app. |
| `SDK location not found` on Android | Set `ANDROID_HOME` to your Android SDK folder. On a Mac, this is usually `~/Library/Android/sdk`. |
| Changes to `app.config.js` have no effect | Run `npx expo prebuild --clean` in `react-native/`, then start the app again. |
