# 42 Login Tracker extension

A browser extension for Chrome, Brave and Edge (version 120 or later) that notifies you when a 42 user logs in or out of a school computer.

Based on the terminal tool [42-login-tracker](https://github.com/jbelkerf/42-login-tracker).

## Install

1. Clone this repo, or click **Code → Download ZIP** and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.

## Use

1. On 42 intra, go to **Settings → API → Register a new app**. Any valid redirect URI works (e.g. `http://localhost`), and the default public scope is enough.
2. Click the extension icon, enter the 42 login to track and your app's UID and secret, then click **Track**.

It checks every 30 seconds (the browser's minimum) and only while the browser is open.

## Privacy

- The extension stores the login you track, that user's last known location, and your API UID and secret in your browser profile. The secret is not encrypted.
- It only contacts `api.intra.42.fr`. Nothing is sent to the developer or anyone else, and there are no analytics.
- **Stop** deletes the tracked user's location. Uninstalling the extension deletes everything.

Never commit or share your API secret.

## Test

```sh
node background.test.js
```
