# 42 Login Tracker extension

A browser extension for Chrome, Brave and Edge (version 120 or later) that notifies you when a 42 user logs in or out of a school computer.

Based on the terminal tool [42-login-tracker](https://github.com/jbelkerf/42-login-tracker).

## Install

1. Clone this repo, or click **Code → Download ZIP** and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.

## Use

1. Sign in to [42 intra](https://profile.intra.42.fr) in the same browser.
2. Click the extension icon, enter the 42 login to track, then click **Track**.
3. To see how many hours that user has left this month, enter a monthly target. A month runs from the 28th to the 27th.
4. The auto-logout countdown starts from 30 minutes when the tracked user logs in. When you lock a 42 computer, click **I locked my screen** to restart it, because 42 doesn't share when a screen is locked. **Clear** stops it. The time left also shows on the extension icon.

If your 42 session expires, the extension asks you to sign in again, then carries on.

It checks every 30 seconds (the browser's minimum) and only while the browser is open.

## Privacy

- The extension stores the login you track, your monthly target, when the countdown started, and that user's last known location in your browser profile.
- It uses your browser's 42 session to load profiles. It never sees your password and does not read or store your cookies.
- It only contacts `profile.intra.42.fr` and `translate.intra.42.fr`. Nothing is sent to the developer or anyone else, and there are no analytics.
- **Stop** deletes the tracked user's location. Uninstalling the extension deletes everything.

## Test

```sh
node --test
```
