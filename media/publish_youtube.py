"""Publish the next original episode to the owner's YouTube channel using OAuth."""
import argparse
import base64
import contextlib
import hashlib
import http.server
import json
import os
import secrets
import sys
import time
import urllib.parse
import webbrowser
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
EPISODES = json.loads((HERE / "episodes.json").read_text(encoding="utf-8"))
STATE = Path(os.getenv("PHONEWISE_MEDIA_STATE", Path.home() / ".phonewise" / "youtube"))
LEDGER = HERE / "published.json"
TOKEN_URL = "https://oauth2.googleapis.com/token"
DATA = "https://www.googleapis.com/youtube/v3"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3"
SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly"


def read(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def save(path, obj):
    path.parent.mkdir(exist_ok=True, parents=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")
    if os.name != "nt":
        temp.chmod(0o600)
    temp.replace(path)


@contextlib.contextmanager
def single_runner():
    STATE.mkdir(parents=True, exist_ok=True)
    with (STATE / "queue.lock").open("ab+") as lock:
        if not lock.tell():
            lock.write(b"0")
            lock.flush()
        lock.seek(0)
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def checked(response):
    if not response.ok:
        try:
            error = response.json()["error"]
            message = error.get("message", "request failed") if isinstance(error, dict) else str(error)
        except (KeyError, ValueError):
            message = "request failed"
        raise RuntimeError(f"Google returned HTTP {response.status_code}. {message}")
    return response


def authorize(file):
    installed = read(file, {}).get("installed", {})
    if not installed.get("client_id") or not installed.get("client_secret"):
        raise RuntimeError("Choose the Desktop app OAuth client JSON downloaded from Google Cloud.")
    result = {}
    state, verifier = secrets.token_urlsafe(30), secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *unused):
            pass

        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
            if q.get("state") != [state]:
                self.send_error(400)
                return
            result["code"] = q.get("code", [""])[0]
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"Google has returned control. You can close this tab.")

    with http.server.HTTPServer(("127.0.0.1", 0), Handler) as server:
        redirect = f"http://127.0.0.1:{server.server_port}/"
        params = dict(client_id=installed["client_id"], redirect_uri=redirect, response_type="code",
                      scope=SCOPES, state=state, code_challenge=challenge, code_challenge_method="S256",
                      access_type="offline", prompt="consent")
        print("Select the Google account and channel you own in your browser.", flush=True)
        webbrowser.open("https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode(params))
        server.timeout = 2
        until = time.monotonic()+300
        while "code" not in result and time.monotonic() < until:
            server.handle_request()
    if not result.get("code"):
        raise RuntimeError("Channel authorization was cancelled or expired.")
    creds = {key: installed[key] for key in ("client_id", "client_secret")}
    token = checked(requests.post(TOKEN_URL, data=dict(creds, grant_type="authorization_code",
                    code=result["code"], redirect_uri=redirect, code_verifier=verifier), timeout=30)).json()
    creds["refresh_token"] = token["refresh_token"]
    save(STATE / "credentials.json", creds)
    print("Authorization saved under your user profile.")


def session():
    credentials = read(STATE / "credentials.json", {})
    for key in ("client_id", "client_secret", "refresh_token"):
        credentials[key] = os.getenv("YOUTUBE_"+key.upper(), credentials.get(key))
        if not credentials[key]:
            raise RuntimeError("YouTube channel authorization is required. See media/README.md.")
    res = checked(requests.post(TOKEN_URL, data=dict(credentials, grant_type="refresh_token"), timeout=30)).json()
    client = requests.Session()
    client.headers["Authorization"] = "Bearer "+res["access_token"]
    return client


def api(client, method, **params):
    return checked(client.get(DATA+"/"+method, params=params, timeout=30)).json()


def find_remote(client, playlist, marker):
    # The same marker recovers accepted uploads after a runner or ledger failure.
    page = None
    for _ in range(10):
        params = dict(part="contentDetails", playlistId=playlist, maxResults=50)
        if page:
            params["pageToken"] = page
        listing = api(client, "playlistItems", **params)
        ids = [x["contentDetails"]["videoId"] for x in listing["items"]]
        if ids:
            for record in api(client, "videos", part="snippet,status", id=",".join(ids))["items"]:
                if marker in record["snippet"].get("tags", []):
                    return record["id"]
        page = listing.get("nextPageToken")
        if not page:
            return None
    raise RuntimeError("Could not check the complete upload history within the scan limit.")


def transfer(client, key, ep, url, visibility, channel):
    marker = "phonewise-guide-" + key
    path = HERE/"output"/(key+".mp4")
    size = path.stat().st_size
    pending = STATE/f"{channel}-{key}.json"
    saved = read(pending, {})
    upload_url = saved.get("session")
    if upload_url:
        if urllib.parse.urlparse(upload_url).hostname not in {"www.googleapis.com","youtube.googleapis.com"}:
            raise ValueError("Unexpected upload session host.")
        if saved.get("size") != size or saved.get("hash") != hashlib.sha256(path.read_bytes()).hexdigest():
            raise RuntimeError("An unfinished upload is associated with a different video export.")
        status = client.put(upload_url, headers={"Content-Range": f"bytes */{size}", "Content-Length":"0"}, timeout=30, allow_redirects=False)
        if status.status_code in (200,201):
            return status.json()["id"]
        if status.status_code != 308:
            raise RuntimeError("The previous upload session needs reconciliation in YouTube Studio before resetting its local state.")
        received = status.headers.get("Range")
        offset = int(received.rsplit("-", 1)[1])+1 if received else 0
    else:
        desc = ep["description"] + "\n\n" + "\n".join(ep["sources"])
        if ep["format"]=="wide":
            desc += "\n\nPhone finder\n"+url
        meta = dict(snippet=dict(title=ep["title"], description=desc, categoryId="28", defaultLanguage="en",
                                 defaultAudioLanguage="en", tags=[marker,"phone buying guide"]),
                    status=dict(privacyStatus=visibility, selfDeclaredMadeForKids=False))
        res = checked(client.post(UPLOAD+"/videos", params=dict(uploadType="resumable", part="snippet,status",
                      notifySubscribers="false"), json=meta, headers={"X-Upload-Content-Type":"video/mp4",
                      "X-Upload-Content-Length": str(size)}, timeout=30))
        upload_url = res.headers["Location"]
        save(pending, {"session":upload_url, "size":size, "hash":hashlib.sha256(path.read_bytes()).hexdigest()})
        offset = 0
    with path.open("rb") as video:
        video.seek(offset)
        res = client.put(upload_url, data=video, timeout=(15,180), allow_redirects=False,
                         headers={"Content-Type":"video/mp4", "Content-Length":str(size-offset),
                                  "Content-Range":f"bytes {offset}-{size-1}/{size}"})
    if res.status_code not in (200,201):
        checked(res)
        raise RuntimeError("Transfer is incomplete. The next run will resume the saved session.")
    return res.json()["id"]


def queue(visibility):
    site = os.getenv("PHONEWISE_SITE_URL","").strip()
    url = urllib.parse.urlsplit(site)
    if url.scheme != "https" or not url.hostname or url.username or url.password or url.query or url.fragment:
        raise ValueError("Set PHONEWISE_SITE_URL to the deployed HTTPS site URL.")
    live = requests.get(site, timeout=15)
    if live.status_code != 200:
        raise RuntimeError("The landing page could not be reached.")
    client = session()
    channels = api(client, "channels", part="contentDetails", mine="true")["items"]
    if len(channels)!=1:
        raise RuntimeError("Authorize the specific YouTube channel that should own these videos.")
    channel = channels[0]["id"]
    playlist = channels[0]["contentDetails"]["relatedPlaylists"]["uploads"]
    ledger = read(LEDGER, {})
    records = ledger.setdefault(channel, {})
    for key, ep in EPISODES.items():
        prior = records.get(key, {})
        if prior.get("complete"):
            continue
        marker = "phonewise-guide-"+key
        video_id = prior.get("id") or find_remote(client, playlist, marker)
        if not video_id:
            tracking = urllib.parse.urlencode(dict(utm_source="youtube",utm_medium="video",utm_campaign=key))
            video_id = transfer(client,key,ep,site.rstrip("/")+"/?"+tracking,visibility,channel)
        records[key] = {"id":video_id,"complete":False}
        save(LEDGER,ledger)
        (STATE/f"{channel}-{key}.json").unlink(missing_ok=True)
        if ep["format"]=="short":
            for attempt in range(6):
                items = api(client,"videos",part="processingDetails,status",id=video_id)["items"]
                state = items[0].get("processingDetails",{}).get("processingStatus") if items else None
                if state=="succeeded":
                    break
                if state in {"failed","terminated"}:
                    raise RuntimeError("YouTube could not process the Short. Inspect its saved video ID in Studio.")
                if attempt==5:
                    print("YouTube is processing the Short. Its thumbnail will be retried on the next run.")
                    return
                time.sleep(10)
        with (HERE/"output"/(key+".jpg")).open("rb") as thumb:
            checked(client.post(UPLOAD+"/thumbnails/set",params=dict(videoId=video_id,uploadType="media"),
                    headers={"Content-Type":"image/jpeg"},data=thumb,timeout=60))
        records[key]["complete"] = True
        save(LEDGER,ledger)
        print(f"{key} https://www.youtube.com/watch?v={video_id}")
        return
    print("The publishing queue is complete.")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    subs=parser.add_subparsers(dest="command",required=True)
    subs.add_parser("authorize").add_argument("desktop_client_json",type=Path)
    subs.add_parser("queue").add_argument("--visibility",choices=["public","unlisted","private"],default="public")
    args=parser.parse_args()
    with single_runner():
        if args.command=="authorize":
            authorize(args.desktop_client_json)
        else:
            queue(args.visibility)


if __name__=="__main__":
    try:
        main()
    except requests.RequestException:
        sys.exit("Google or the website could not be reached. The queue can be retried.")
    except (ValueError, OSError, RuntimeError, KeyError) as issue:
        sys.exit(str(issue))
