# Depth

Depth is a calm, offline-first Android planner built around nested periods of time. It uses a minimal native Android launcher with a fully bundled local interface; it does not request internet access and stores planner data on the device.

## Install the APK

1. Download `dist/Depth.apk` from this repository or its pull request.
2. On your Android phone, open the downloaded APK from your file manager or browser.
3. If Android asks to install from an unknown source, allow it for that app in **Settings → Apps → Special access → Install unknown apps**, then retry.

You can also install it from a computer with Android SDK platform tools:

```bash
adb install -r dist/Depth.apk
```

The included APK is debug-signed so it can be installed directly. A Play Store release would need a separate release signing key.

## What is included

- Day, week, and month calendar spine
- Unlimited nested periods with breadcrumb navigation
- Place, People, Eventually, Work, and Personal starter categories
- Custom category names, monochrome icons, and muted matte colors
- Multi-category calendar filters and full-text search
- Create, edit, complete, schedule, reorder, nest, and delete periods
- Confirmation before deleting periods with nested children
- Touch drag handles for reordering, nesting, category reassignment, and scheduling
- Realistic nested starter periods created relative to the current date
- Local on-device persistence with no network permission

## Build

Requirements: JDK 17, Android SDK platform `android-34`, Android build tools `34.0.0`, and `zip`.

```bash
export ANDROID_HOME=/path/to/android-sdk
export JAVA_HOME=/path/to/jdk
./android/build.sh
```

The script compiles the native launcher, packages the offline assets, aligns and signs the APK, verifies the signature, and writes `dist/Depth.apk`.

## Test

```bash
node tests/model.test.js
node --check android/assets/app.js
node --check android/assets/model.js
```

## Structure

- `android/src/` — native Android activity
- `android/assets/` — offline planner interface and data model
- `android/res/` — matte-dark theme and launcher icon
- `android/build.sh` — reproducible APK build
- `tests/` — data-model tests
- `dist/Depth.apk` — installable debug build
