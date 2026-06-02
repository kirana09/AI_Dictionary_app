# Quick Start Guide - Mobile App Development

## What Just Happened?

Your web application has been configured to become a native iOS and Android app using **Capacitor**. Capacitor wraps your existing web code and gives it access to native mobile features.

## System Requirements

### For Android Development:
- **Node.js** v14+ (from nodejs.org)
- **Android Studio** (free, from developer.android.com)
- Windows 10+, macOS 10.14+, or Linux

### For iOS Development (macOS only):
- **Xcode** (free from App Store)
- **macOS 11+**

## Quick Start

### 1. Run the Setup Script

**Windows:**
```bash
setup-mobile.bat
```

**macOS/Linux:**
```bash
bash setup-mobile.sh
```

### 2. Add Your Target Platform

**For Android:**
```bash
npx capacitor add android
```

**For iOS (macOS only):**
```bash
npx capacitor add ios
```

### 3. Open Your IDE

**Android:**
```bash
npx capacitor open android
```
Then build and run in Android Studio.

**iOS:**
```bash
npx capacitor open ios
```
Then build and run in Xcode.

## How It Works

1. **Your web code** (HTML, CSS, JS) runs in a WebView
2. **Capacitor** provides a bridge to native APIs
3. **Your Flask backend** handles business logic
4. **Native wrapper** makes it installable as an app

## File Generated

```
ai_dictionary_app/
├── android/                    # Android native project (after npx capacitor add android)
├── ios/                        # iOS native project (after npx capacitor add ios)
├── node_modules/               # JavaScript dependencies
├── package.json                # Project dependencies
├── capacitor.config.json       # Capacitor configuration
├── templates/index.html        # Web app (shared with mobile)
├── static/                     # CSS, JavaScript, assets
├── app.py                      # Flask backend
├── MOBILE_APP_SETUP.md         # Detailed setup guide
└── setup-mobile.bat/sh         # Automated setup script
```

## Important: Backend Server

Your mobile app is configured to connect to:
```
http://localhost:5000
```

**For Development:**
- Run your Flask app: `python app.py`
- The mobile emulator/device will connect to your backend

**For Production:**
- Update `capacitor.config.json`:
  ```json
  "server": {
    "url": "https://your-production-api.com"
  }
  ```
- Run: `npx capacitor sync`

## Native Features Available

✅ Voice input (microphone)  
✅ Text-to-speech  
✅ Status bar styling  
✅ Keyboard management  
✅ App lifecycle hooks  

## Troubleshooting

### Can't find npm?
Install Node.js from https://nodejs.org/

### Android build fails?
- Open Android Studio and update SDKs
- Clear Gradle cache: `./gradlew clean` (in android folder)

### iOS build fails?
- Update CocoaPods: `pod repo update`
- Check Xcode version (latest recommended)

### App can't reach backend?
- Ensure Flask app runs on `http://localhost:5000`
- Check firewall settings
- On emulator: use `10.0.2.2` instead of `localhost`

## Publishing

### To Google Play Store:
1. Sign app in Android Studio
2. Generate AAB (Android App Bundle)
3. Upload to Google Play Console

### To Apple App Store:
1. Create App ID in Apple Developer Portal
2. Sign code in Xcode
3. Archive and upload via Transporter

## Documentation Links

- [Capacitor Docs](https://capacitorjs.com/docs)
- [Android Setup](https://capacitorjs.com/docs/android)
- [iOS Setup](https://capacitorjs.com/docs/ios)
- [Deploying Apps Guide](https://capacitorjs.com/docs/deploying)

## Need Help?

- Check the full `MOBILE_APP_SETUP.md` file
- Visit Capacitor documentation
- Check Flask-CORS for backend configuration

Good luck with your mobile app! 🚀
