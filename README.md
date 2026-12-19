# PitchLens AI

**0.3.0 · Open-source preview · Abhimanyu · MIT**

![Worldwide discovery](docs/10-Worldwide.png)

Find an opportunity, choose relevant work, write a pitch and remember the follow-up. Start with any of eight role presets or supply your own service. No credentials, Node runtime or subscription are needed for local work.

## Find people and teams

Worldwide searches English Wikipedia and Wikidata by topic and location keyword. Coverage is partial. Check the linked site to confirm each identity and region. Use the curated examples offline or follow external search links for wider coverage. Contact finder extracts supported business inboxes from permitted text or a page selected in Chrome. Optional local AI can recommend one of the detected roles. No addresses are guessed.

## Personalised outreach

Campaigns prepares up to ten separate drafts from eligible saved contacts. Review each name, source, proof of permission, address and unsubscribe wording. Use Gmail compose individually in the default build. Direct batch sending needs a [Gmail OAuth build](docs/RELEASE.md). Log manual sends, handle replies and mark objections as Do not contact. An uncertain Gmail result blocks retry until reviewed.

![Campaign review](docs/11-Campaigns.png)

## Morning shortlist

See [the setup guide](public/START-HERE.txt) for daily runs and optional Ollama setup. The extension uses a local Chrome alarm per scheduler, checking all enabled profiles. It reads up to one page from Himalayas and eligible manually added or imported prospects. It filters exclusions and suppressions, ranks by keyword overlap and recency, selects a sample and drafts an application or pitch. Once the profile has at least two wins and two losses, an on-device classifier learns from role and tag frequencies. Its contribution is capped at three points in either direction and displayed on affected matches. The score is a ranking aid, not a probability of success. Optional Ollama reorders the finalists and proposes a specific line per draft. Verify claims before use. Scheduled runs only prepare drafts. The standalone file supports manual runs only. Enable scheduling again after a backup restore.

## Choose one workspace

1. For Chrome, extract the extension ZIP into a permanent folder. In chrome://extensions turn on Developer mode, choose **Load unpacked** and select the folder that contains manifest.json. Pin the extension and choose **Open workspace**. The included dist folder is also loadable as-is.
2. For a quick standalone trial, open release/PitchLens.html in a regular desktop Chrome window. Keep that file in a stable location. The standalone build lacks the selected-tab action and system notifications. Direct job searches may be restricted by browser cross-origin rules.
3. Start a profile. Save a work URL under Portfolio. Under Hot leads search for a role or choose Add lead. Test your own data using Pipeline → Import → Get CSV template.
4. A lead opens with Details, Fit, Pitch and Timeline. Add one evidence-backed observation, choose a sample, generate and edit the message and save. Log messages sent outside the extension manually. Schedule the next check in local time. Enable desktop alerts in Settings if desired.
5. Use Settings → Back up profile before moving or uninstalling. Restore copy creates a separate profile. The extension and single-file dashboard use separate stores. Neither is a cloud account.

## Scope and data quality

- Hot leads uses the public Himalayas search API on demand. An API listing represents a source claim, not confirmation from an employer. View the original for restrictions, requirements, compensation, time zones and whether applications are still open. Every application link routes through Himalayas. No signup wall. No scraping. No job feed redistribution.
- Check the date on listings. The provider's pubDate is an update timestamp. The expiry time is an upper bound. A listing saved more than 24 hours ago is flagged for rechecking. Results can be stale or disappear earlier. Use manual records when the network is unavailable.
- The flag for active hiring needs an original source URL. User-imported active rows have to be rechecked. Never assume a channel, pay band, editing flaw, interest or budget based on popularity.
- Fit uses your independent service observations only. Ratings use 0, half or full weight. A lack of evidence or less than 70% coverage or missing service need prevents a score. An interval shows the minimum and maximum possible score when data is incomplete. A complete score of 85 or more is priority, 70 high, 50 moderate, 30 low and below 30 low priority. This does not measure conversion probability.
- Similarity uses overlapping role, service and tag words among your records. You can launch a keyword search for new channels. No opaque recommendation system or inferred YouTube categories are used.
- Templates are local. Review claims, proposed scope, credentials, sample rights, sender identification, business address, permission and opt-out wording before sending. An email published online does not by itself establish permission to contact someone. Relevant requirements vary by jurisdiction and recipient. The scheduled job never sends email.
- Do not contact takes precedence over reminders and message generation within the profile. Match keys include source URL, normalised name and entered contact. It is not an identity verification service. Keep suppression records and check across profiles before contacting anybody. Follow-up limits count logged follow-up events.
- Feed records are excluded from CSV and JSON exports. Store user-owned notes that need to survive separately. CSV is for tabular exchange and escapes formula-leading text. JSON preserves manual drafts, timeline and samples. Import limits are 500 CSV rows and 2 MB. Restore accepts up to 5 MB and 3,000 manual leads. Browser storage quotas apply.
- The dashboard counts contact events from the Timeline. Changing a stage alone never creates a send event. Reminders are stored as UTC instants with the originating time zone and shown in the device's current zone. Alerts can be delayed when Chrome is closed or the device is asleep.

## Developer build

Use Node.js 24 and npm with the supplied lockfile. Rebuilding from source requires npm registry access for the initial install.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run e2e
```

The build creates dist and release/PitchLens.html. Load dist or zip its contents with manifest.json at the root. Source archives and the extension ZIP are different. The extension has no external executable code or runtime CDN. A rebuild uses esbuild and React, a strict TypeScript domain module and JSX/CSS interfaces. The extension uses Manifest V3 directly. All fonts and the Lucide vector subset are bundled with notices under public/licenses.

The UI suite uses temporary, isolated Chrome profiles with Playwright. The toolbar test requires a recent Chrome version that supports the DevTools Protocol Extensions.triggerAction command. Test code never installs into your everyday Chrome profile. The output directory qa contains temporary test profiles and screenshots. Only reviewed PNGs are suitable for shipping.

## Optional YouTube developer connector

Public manual research works without configuration. Live metadata is an additional local development feature.

1. In a dedicated [Google Cloud project](https://console.cloud.google.com/apis/library/youtube.googleapis.com) for this client, enable YouTube Data API v3. Create an API key restricted to that API and apply appropriate host or IP restrictions where practical. Never share it in chat, the repository or the extension.
2. Load dist and copy the extension ID shown by Chrome. Copy .env.example to .env in the project root and fill in the two values locally. Never distribute .env.
3. With Node 24 installed, run `npm run youtube`. The connector listens only on 127.0.0.1 port 4179. Keep the terminal running. Stop it with Ctrl+C when finished.
4. In the extension choose Creator research, enter an @handle, a public video URL or a channel ID, expand Optional live metadata and select Quick scan. Grant localhost access only for this feature. The Chrome permission covers the loopback host and the content security policy limits outgoing connections to this port.
5. Switch between channels, Shorts and videos in the same YouTube tab. A search URL can return up to ten channel results. Select a channel and request a scan to review it. Legacy custom URLs may require the current @handle.
6. Verify name, source date, hidden values, public counts, raw video durations and links against the original. No extracted or downloaded footage is processed. Scan output is transient and stays separate from your metrics. Never use YouTube API data to fill the Fit calculator.

The local connector checks request origin, Host and the expected extension ID, accepts only documented lookups and limits requests to one every 1.8 seconds and 80 per running process per Pacific day. Restarting clears the in-memory counters. Browser origin checks are not authentication against other local software. Do not expose this service publicly. An eventual public release would need a separate authenticated server, rate limits by account, protected secrets, provider review and a revised privacy notice.

## Repository guide

| Location | Purpose |
| --- | --- |
| public | Manifest, icons, licensed fonts, setup and privacy notice |
| src/core.ts | Typed record model, opportunity scoring, evidence, deduplication and import/export |
| src/app.jsx, ui.jsx | Navigation, profiles, onboarding and controls |
| src/world.js, world.jsx | Directory search and contact review |
| src/mail.js, campaign.jsx | Drafts, review and optional Gmail delivery |
| src/radar.js, brief.jsx | Morning scheduling and local AI |
| src/discover.jsx, providers.js | Job search and YouTube link research |
| src/workspace.jsx, editor.jsx | Pipeline, samples, settings, templates and timeline |
| src/popup.js, worker.js, store.js | Browser action, alarms and versioned local persistence |
| api/youtube.mjs | Optional local connector with no dependencies |
| tests, scripts | Regression checks and build |
| docs | Test report, screenshots, architecture and publication checklist |

See [QA and release status](docs/QA.md), [architecture and release checks](docs/RELEASE.md) and [privacy details](public/PRIVACY.txt).
