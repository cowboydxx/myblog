import hashlib
import json
import pathlib
import urllib.parse
import urllib.request
from datetime import datetime, timezone

API = "https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=4"
ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "espnnews.json"
IMAGE_DIR = ROOT / "assets" / "images" / "espn"
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)


def get(url, accept):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read()


def image_ext(url):
    suffix = pathlib.PurePosixPath(urllib.parse.urlparse(url).path).suffix.lower()
    if suffix in {".jpg", ".jpeg", ".png", ".webp"}:
        return ".jpg" if suffix == ".jpeg" else suffix
    return ".jpg"


def main():
    try:
        payload = json.loads(get(API, "application/json"))
        articles = (payload.get("articles") or [])[:4]
        items = []
        IMAGE_DIR.mkdir(parents=True, exist_ok=True)

        for article in articles:
            image_path = ""
            image_url = ""
            images = article.get("images") or []
            if images:
                image_url = (images[0] or {}).get("url") or ""
            if image_url:
                digest = hashlib.sha1(image_url.encode("utf-8")).hexdigest()[:12]
                image_name = digest + image_ext(image_url)
                target = IMAGE_DIR / image_name
                if not target.exists():
                    try:
                        target.write_bytes(get(image_url, "image/*"))
                    except Exception as exc:
                        print(f"Image skipped: {image_url} ({exc})")
                if target.exists() and target.stat().st_size > 0:
                    image_path = f"images/espn/{image_name}"

            links = article.get("links") or {}
            web = links.get("web") or {}
            url = web.get("href") or (web.get("self") or {}).get("href") or ""

            items.append(
                {
                    "headline": article.get("headline") or "Untitled",
                    "description": article.get("description") or "",
                    "published": article.get("published") or "",
                    "image": image_path,
                    "url": url,
                }
            )

        if not items:
            print("No ESPN articles returned; keeping existing data")
            return

        payload = {
            "updated": datetime.now(timezone.utc).isoformat(),
            "items": items,
        }
        DATA.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(f"Updated {DATA} with {len(items)} articles")
    except Exception as exc:
        print(f"ESPN refresh skipped: {exc}")


if __name__ == "__main__":
    main()
