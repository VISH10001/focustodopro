# Focus Pro Personal Edition — Android 1.0.6

Version code: 7. Android application ID remains com.focustodopro.app for upgrades.

Android-only source snapshot; web and Windows deployments are unchanged. Includes account isolation, optional project scheduling, reminder validation, themes, task-timer synchronization, foreground focus notifications and update notifications. Empty initial workspace. Build with npm ci, configured public Supabase URL/publishable key, npm run build, npx cap sync android, and Gradle assembleRelease. Do not commit signing keys or local environment files.

QA: 199 automated tests in 23 files passed, release APK built, installed on physical Android device, and Supabase user_data RLS verified. Full live cross-device synchronization and future update installation lifecycle not yet verified. Release uses existing Android signing certificate for upgrade compatibility; signing configuration still uses the existing local debug keystore. Do not distribute that keystore. Force-stop/restart timer recovery is not guaranteed.
