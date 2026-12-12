# Putting Notcher on the Microsoft Store

## 1. Create your developer account (free)
1. Go to https://storedeveloper.microsoft.com and click **Get started**.
2. Choose **Individual** (your own name) or **Company** (needs your company's registration documents, for example the OPC).
3. Verify your identity with a government ID and a selfie when asked.
4. In Partner Center, open **Payout and tax** and add your bank account and tax details. You can't be paid without these.

## 2. Reserve the name
Partner Center → **Apps and games** → **New product** → **MSIX or PWA app** → reserve **Notcher**.
Then open **Product management → Product identity** and copy three values into `package.json` → `build.appx`:

| package.json field       | Partner Center value                |
|--------------------------|-------------------------------------|
| `identityName`           | Package/Identity/Name               |
| `publisher`              | Package/Identity/Publisher (CN=...) |
| `publisherDisplayName`   | Package/Properties/PublisherDisplayName |

## 3. Build the Store package
On the Windows laptop, double-click **build-store.bat**. It makes a `.appx` file in the `dist` folder.
You don't need to sign it: the Store signs it for you.

Optional check before uploading: run the **Windows App Certification Kit** (comes with the Windows SDK) on the `.appx` file.

## 4. Submission
- **Pricing and availability** → Paid → base price **₹100** (or the nearest price tier the Store offers in INR). Pick the markets, for example India only at first, or worldwide with a USD price for other markets.
- **Free trial**: off for the first release. Switch it on later if you want people to try before buying.
- **Properties** → Category: Productivity (or Personalization). Tick that the app uses the microphone and camera (call tab: mic test, camera check).
- **Age ratings** → fill in the questionnaire (no user-generated content, no ads).
- **Packages** → upload the `.appx` file.
- **Store listing** → description, features, screenshots (at least one; 1920×1080 or 1366×768 look best), logo. Use the screenshots from the landing page.
- **Privacy policy URL**: required, because the app uses the internet, microphone and camera. Put a privacy page on the landing site and paste its link.

Microsoft then reviews the app (usually a few days). If it fails, the report says which policy and why.

## Things the reviewers look at in this app
- **Changing the Windows taskbar**: Store policy requires the user's consent before changing how Windows looks. The Dock is off until the user turns it on, and Ctrl+Alt+T or quitting brings the taskbar back. Say this in the submission notes.
- **The PowerShell helper**: the app runs its own bundled scripts for media, volume and window info. Mention it in the notes for reviewers ("Notes for certification") so it doesn't look suspicious.
- **Launch at login**: in the Store version this is a Windows startup task the user can switch off in Settings → Apps → Startup.

## Money
- With Microsoft's payment system the Store keeps 15% (you get 85%). If someone buys through a direct link to your listing (for example from your landing page or Instagram), the cut can be lower. Check the current App Developer Agreement in Partner Center for the exact numbers.
- Payouts go to the bank account in Payout and tax.
