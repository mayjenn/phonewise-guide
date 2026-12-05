# Phonewise video desk

Two finished episodes use original scripts, diagrams and local synthetic narration. The prices are explicitly labeled worked examples. The publishing queue contains only these finished, editorially reviewed videos. It uploads at most one per invocation. A completed queue exits without making an upload.

| Episode | Master | Cover | Captions |
| --- | --- | --- | --- |
| Battery fading? Do this math before you replace your phone | [40-second Short](output/upgrade-check.mp4) | [Portrait cover](output/upgrade-check.jpg) | [English SRT](output/upgrade-check.srt) |
| How to compare two refurbished phones, including the hidden costs | [3-minute-48-second guide](output/refurbished-deal.mp4) | [Landscape cover](output/refurbished-deal.jpg) | [English SRT](output/refurbished-deal.srt) |

The catalog in [episodes.json](episodes.json) contains the original titles, descriptions, sources, narrative and scene directions. The masters include H.264 video, AAC speech and timed English subtitle tracks. The SRT files can also be imported into YouTube Studio. Source links accompany the uploaded descriptions.

## Channel setup

Use an owned YouTube channel. Add the deployed site's HTTPS address as a channel profile link in YouTube Studio under Customization → Profile. Use `utm_source=youtube&utm_medium=profile&utm_campaign=phonewise_launch` in that link to distinguish profile traffic. Shorts viewers hear and see a profile-link call to action. YouTube documents which link placements are clickable. [YouTube link guidance](https://support.google.com/youtube/answer/13748639?hl=en)

Enable YouTube Data API v3 in a free Google Cloud project. Create a Desktop app OAuth client in Google Auth Platform and download its JSON file outside this repository. Select the intended channel during authorization. This workflow uses YouTube's default quota. Private and unlisted uploads still consume quota. Review the OAuth app's publishing status for ongoing authorization because external apps in Testing can receive short-lived refresh tokens. [YouTube authorization](https://developers.google.com/youtube/v3/guides/authentication) · [OAuth token expiration](https://developers.google.com/identity/protocols/oauth2#expiration) · [YouTube quota](https://developers.google.com/youtube/data/determine_quota_cost)

From the repository root in PowerShell, using Python 3.9 or newer, run the following with the real OAuth file location.

```powershell
python -m pip install requests
python media/publish_youtube.py authorize "C:/path/to/desktop-client.json"
```

Set `PHONEWISE_SITE_URL` to the live site origin. Run the queue from Windows Task Scheduler or a scheduled GitHub Action. For a local runner, schedule one weekly invocation of the Python executable with the absolute path to `media/publish_youtube.py` and argument `queue`. The runner reads its refresh token automatically from the signed-in user's profile. The default visibility is public. The first run publishes the Short and the second publishes the longer guide.

```powershell
python media/publish_youtube.py queue
```

The `--visibility private` option uploads a private copy for a channel owner preview. That upload consumes the queue entry, so update its visibility in Studio when ready. The script attaches both covers through the API and waits for successful Short processing before setting its portrait cover. If processing continues, the next run resumes at the thumbnail step. [YouTube thumbnail upload](https://developers.google.com/youtube/data/reference/rest/v3/thumbnails/set)

For GitHub Actions, use repository secrets `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` and `YOUTUBE_REFRESH_TOKEN` from the authorized desktop client, plus a repository variable `PHONEWISE_SITE_URL`. Use one concurrency group for all publishing jobs and commit only `media/published.json` after each attempt. A matching marker in the authenticated channel's upload history allows recovery of an accepted upload if the public ledger was interrupted. Run a single publisher for a channel. Local resumable-upload session URIs and credentials stay in `~/.phonewise/youtube`. Never commit or include that directory in CI artifacts.

If YouTube returns a quota, account or policy error, resolve it before invoking the queue again. For an expired unfinished upload session, inspect Studio's uploads for the episode first. If the episode was accepted, the next queue run can recover it by its tag. If YouTube confirms it never arrived, remove only that episode's local session JSON and retry. [Resumable upload protocol](https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol) · [Official upload method](https://developers.google.com/youtube/v3/docs/videos/insert)

## Rebuild offline

On Windows, install free FFmpeg and Python packages Pillow and pywin32. The renderer uses the installed Microsoft Zira voice through Windows Speech API. Another installed SAPI voice can be selected with `PHONEWISE_VOICE_TOKEN`. Set `FFMPEG` to the executable path if needed.

```powershell
python -m pip install Pillow pywin32
python media/render.py all
```

Add a researched, human-readable script to the catalog and render it before scheduling a new episode. Review dimensions, voice, captions, pricing assumptions and source dates. Give a new editorial work its own stable episode identifier. The queue preserves published IDs when an existing script changes.
