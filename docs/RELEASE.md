# Release checklist

1. Make a clean build with no GMAIL_CLIENT_ID. Confirm the default manifest lacks identity and gmail.send. Run the checks in QA.md.
2. Inspect screenshots and staged files for personal data. Keep .env, local profiles, exports, installed models and generated bundles out of Git. Run python scripts/package.py to create validated archives in release/.
3. Publish the source as a new repository. Include the ZIP archives and standalone HTML as release assets. The default branch contains source only. Report issues with fictional data.
4. Before Chrome Web Store distribution, set up a public privacy notice, operator contact and deletion support, review provider and branding requirements and complete any applicable Google verification. Test upgrades and revoke permissions in a separate test profile.

## Optional Gmail build

Enable Gmail API in a dedicated Google Cloud project. Configure the consent screen, test users and gmail.send scope. Load dist in Chrome, note the extension ID and create a Chrome Extension OAuth client tied to that ID. Use the same directory for rebuilds. In PowerShell set $env:GMAIL_CLIENT_ID to the public OAuth client ID ending in .apps.googleusercontent.com, run npm run build, and reload the extension. Never embed secrets. Changing paths or distribution IDs may require a different client.

Review all drafts and permissions before confirming a batch. Use only consenting test accounts for live QA. Stop affects subsequent messages. Check Gmail Sent before clearing any unconfirmed hold. Manually mark opt-outs as Do not contact. The app does not read replies or handle unsubscribe requests automatically. Clearing browser storage or restoring a backup can lose send history and holds. Reconcile with Sent first.
