# DANCERA for iOS and Android

This Expo / React Native app uses the existing FastAPI backend. It includes native navigation, registration and sign-in, onboarding, a personalized dashboard, tutorial search, lesson practice, progress, challenges, profile settings and private video uploads.

## Try it on a phone

1. Start the backend from the repository root. On Windows PowerShell

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
   ```

2. Connect the phone and computer to the same trusted Wi-Fi network. Run `ipconfig` in PowerShell and find the IPv4 address of the Wi-Fi adapter.
3. In a second terminal, enter the mobile directory and install dependencies

   ```powershell
   cd mobile
   npm install
   npm start
   ```

4. Install a compatible version of Expo Go on the phone, then scan the QR code. On the sign-in screen, tap **Server** and enter the computer's address, for example `http://192.168.1.10:8000`. Tap **Test and save server**. The app may suggest the Expo host address in development.
5. Sign in using the email and password registered on this server. If you have no account on it, choose **Create account**. **Explore demo studio** opens a separate guest session.

An Android emulator defaults to `http://10.0.2.2:8000`. The iOS simulator defaults to `http://127.0.0.1:8000`. You can also set `EXPO_PUBLIC_DANCERA_API_URL` in a local `.env` file before starting Expo.

If the phone cannot connect, check the LAN address, Wi-Fi isolation and the computer's firewall. Only expose the development server on a trusted network.

If Metro reports a Windows file-link error, move the project outside OneDrive and install dependencies again. With pnpm, `pnpm install --package-import-method=copy` can avoid hard-link issues.

## Build an installable app

Use an HTTPS deployment of the backend for distributed builds. Set `EXPO_PUBLIC_DANCERA_API_URL` in the build environment to that origin. Configure an Expo account and EAS Build, then run from `mobile`

```powershell
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform ios --profile preview
```

EAS builds require the appropriate platform credentials. The Android preview profile produces an APK. iOS internal distribution requires Apple provisioning for the target devices. Store releases require store accounts and review.

Native builds block cleartext HTTP by default. For a local native development build only, set `DANCERA_ALLOW_HTTP=1` before prebuild/build. Keep it unset for distributed builds.

## Checks

```powershell
npm run typecheck
```

The mobile app stores its bearer session in Expo SecureStore. Video uploads use the same private API and limits as the web app. Email verification and password-reset links use the configured public web URL and SMTP service. Development mode supports local verification and reset.
