# School Gateway

Visitor tokens, appointments and student leave for a school, built with Vite and packaged for Android with Capacitor.

Areas: Parents / Visitor (open), Security, Administration and Headquarters (password protected).
The demo passwords and the empty-password demo bypass are in the comment block that starts with
`DEMO ACCESS` in `src/app.js`. The sample campus rooms and walking directions are in the
`CAMPUS DIRECTORY` block in the same file.

## Folder layout

```
index.html                    app shell, loads src/main.js
src/main.js                   entry point
src/app.js                    screens, password gate, visitor pass, campus directory
src/data.js                   made-up sample records
src/styles.css                colours, layout, light and dark themes
vite.config.js                Vite settings (relative paths for Android)
capacitor.config.json         appId com.demo.campusapp, webDir dist
package.json                  scripts and dependencies
.github/workflows/build-apk.yml   builds the debug APK on GitHub
```

## Run in a browser

```
npm install
npm run dev
```

## Get the APK from GitHub (no Android Studio)

1. Push this folder to the `main` branch of a GitHub repository.
2. Open the **Actions** tab. The **Build APK** workflow runs by itself, or start it with **Run workflow**.
3. When it finishes, open the run and download **app-debug-apk** from **Artifacts**. Unzip it to get `app-debug.apk`.
4. Copy the APK to an Android phone and open it. Allow installs from that source when asked.

The workflow uses Node 22 and Java 21, which Capacitor 8 requires.
