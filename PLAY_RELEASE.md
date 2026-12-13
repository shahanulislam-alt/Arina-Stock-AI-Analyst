# Arina Stock AI Analysis · Android release notes

The web app is installable. This repository does not contain a signed Android app bundle. No Google Play submission is automated.

## Surface to package

Use https://arinaplatform.com/play.webmanifest with a Trusted Web Activity. The launch address is https://arinaplatform.com/play/ including the trailing slash. Keep Android intent filters scoped to /play/. The website at / keeps its existing receipt review. The Play route shows market research and supports sign-in for existing subscribers. It excludes membership checkout, receipt collection, external purchase links and approval controls. Do not use the website root as the Android start URL. New sales inside a Play build require a separate billing implementation or an applicable exception.

## Release checklist

1. Review the hosted privacy notice, actual data processing and account deletion process with the operator. Ensure shahanul.islam@gmail.com is monitored and verify every request before removing any data. Test /privacy.html and /delete-account.html outside the app and from All tools.
2. Choose a permanent application ID and install the current Bubblewrap CLI. In a new Android project directory, run the following commands. Keep the upload keystore and passwords outside this repository.

   ```sh
   bubblewrap init --manifest=https://arinaplatform.com/play.webmanifest
   bubblewrap build
   ```
3. Inspect the generated Android manifest and launch URL. Check current target SDK requirements and Play App Signing. Upload a signed bundle to an internal test track. Publish the application ID and the SHA-256 fingerprint of the Play app signing certificate in /.well-known/assetlinks.json on the exact launch host. Do not substitute the upload certificate. Verify the installed app launches without browser chrome.
4. Test Android Back, the keyboard, rotation, text scaling, network failure, returning after a site update, account deletion requests, sign-in and expiry on real devices. Confirm no payment or external subscription prompts appear in the Android build. The offline screen does not store prices.
5. Complete Play Console app access instructions, reviewer test login, financial features declaration, Data safety form, content rating and store listing. Identify the app as independent Dhaka Stock Exchange research. Verify applicable financial licensing, data rights and every performance claim before release. Never promise a return.
6. Review the current Play Console testing and publication requirements before requesting production access.

## References

- [Trusted Web Activities](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/)
- [Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738)
- [User data and account deletion](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Financial features](https://support.google.com/googleplay/android-developer/answer/9876821)
- [Target SDK policy](https://support.google.com/googleplay/android-developer/answer/16561298)
