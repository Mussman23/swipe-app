# swipe on a phone (Expo Go)

A small Expo SDK 58 app that shows the live site, https://swipe.13-53-228-92.sslip.io, full screen.

1. Install **Expo Go** on the phone, and join the same Wi-Fi as this PC.
2. Here: `npm install`, then `npx expo start`.
3. iPhone: scan the QR code with the Camera app. Android: scan it inside Expo Go.

If the phone can't connect, set `REACT_NATIVE_PACKAGER_HOSTNAME` to this PC's Wi-Fi address first, or run `npx expo start --tunnel`.
