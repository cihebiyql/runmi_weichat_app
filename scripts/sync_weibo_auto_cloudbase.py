#!/usr/bin/env python3
"""Build CloudBase manifest from lurun_auto.json and stage media files."""

from __future__ import annotations

import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
AUTO_JSON = ROOT / "weiboSpider" / "run_lurun_2025_2026" / "export" / "lurun_auto.json"
OUT_MANIFEST = ROOT / "weiboSpider" / "run_lurun_2025_2026" / "export" / "lurun_auto_cloudbase_manifest.json"
STAGE_DIR = ROOT / ".tmp_weibo_auto_import"
STAGE_IMG_DIR = STAGE_DIR / "img"
STAGE_VIDEO_DIR = STAGE_DIR / "video"

CLOUD_PREFIX = "weibo/lurun_2025_2026"
CLOUD_IMG_PREFIX = f"{CLOUD_PREFIX}/img/original"
CLOUD_VIDEO_PREFIX = f"{CLOUD_PREFIX}/video"
CLOUD_MANIFEST_PATH = f"{CLOUD_PREFIX}/manifest/lurun_auto_cloudbase_manifest.json"


def guess_link_text(url: str, article_url: str = "", weibo_url: str = "") -> str:
    if not url:
        return "查看详情"
    if article_url and url == article_url:
        return "文章链接"
    if weibo_url and url == weibo_url:
        return "微博原文"
    if "pages/100808topic" in url:
        try:
            query = parse_qs(urlparse(url).query)
            topic = unquote((query.get("extparam") or [""])[0]).strip()
            if topic:
                return f"#{topic}#"
        except Exception:
            pass
        return "话题"
    if "video/show" in url:
        return "微博视频"
    if "weibo." in url:
        return "微博原文"
    return "查看详情"


def normalize_links(raw_links, article_url: str, weibo_url: str):
    seen = set()
    links = []
    values = list(raw_links or [])
    if article_url:
        values.append(article_url)
    if weibo_url:
        values.append(weibo_url)

    for item in values:
        if isinstance(item, dict):
            url = str(item.get("url") or item.get("href") or "").strip()
        else:
            url = str(item or "").strip()
        if not url or url in seen:
            continue
        seen.add(url)
        links.append({"url": url, "text": guess_link_text(url, article_url, weibo_url)})
    return links


def collect_media_assets(post: dict):
    media_assets = post.get("media_assets") or {}
    images = []
    videos = []

    for entry in media_assets.get("images") or []:
        local_path = Path(str(entry.get("local_path") or "")).expanduser()
        if local_path.exists() and local_path.is_file():
            images.append(local_path)

    for entry in media_assets.get("videos") or []:
        local_path = Path(str(entry.get("local_path") or "")).expanduser()
        if local_path.exists() and local_path.is_file():
            videos.append(local_path)

    # Fallback for old data format where media_assets may be empty.
    media = post.get("media") or {}
    for key in ("original_pictures", "retweet_pictures"):
        for entry in media.get(key) or []:
            local_path = Path(str((entry or {}).get("path") or "")).expanduser()
            if local_path.exists() and local_path.is_file():
                images.append(local_path)

    for entry in media.get("video") or []:
        local_path = Path(str((entry or {}).get("path") or "")).expanduser()
        if local_path.exists() and local_path.is_file():
            videos.append(local_path)

    # Keep first appearance order, de-duplicate by absolute path.
    dedup_images = list(dict.fromkeys(path.resolve() for path in images))
    dedup_videos = list(dict.fromkeys(path.resolve() for path in videos))
    return dedup_images, dedup_videos


def stage_file(src: Path, dst_dir: Path) -> str:
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst = dst_dir / src.name
    if not dst.exists():
        shutil.copy2(src, dst)
    return dst.name


def build():
    data = json.loads(AUTO_JSON.read_text(encoding="utf-8"))
    posts = data.get("weibo") or []

    if STAGE_DIR.exists():
        shutil.rmtree(STAGE_DIR)
    STAGE_IMG_DIR.mkdir(parents=True, exist_ok=True)
    STAGE_VIDEO_DIR.mkdir(parents=True, exist_ok=True)

    out_posts = []
    staged_img_count = 0
    staged_video_count = 0
    missing_media = 0

    for post in posts:
        source_id = str(post.get("id") or "").strip()
        if not source_id:
            continue

        publish_time = str(post.get("publish_time") or "").strip()
        content = str(post.get("content") or "")
        article_url = str(post.get("article_url") or "").strip()
        weibo_url = str(post.get("weibo_url") or "").strip()

        images, videos = collect_media_assets(post)
        image_cloud_paths = []
        for src in images:
            name = stage_file(src, STAGE_IMG_DIR)
            image_cloud_paths.append(f"{CLOUD_IMG_PREFIX}/{name}")
            staged_img_count += 1

        video_cloud_path = ""
        if videos:
            name = stage_file(videos[0], STAGE_VIDEO_DIR)
            video_cloud_path = f"{CLOUD_VIDEO_PREFIX}/{name}"
            staged_video_count += 1

        if (post.get("original_pictures") not in ("", "无")) and not image_cloud_paths:
            missing_media += 1
        if (post.get("video_url") not in ("", "无")) and not video_cloud_path:
            missing_media += 1

        out_posts.append(
            {
                "source": "weibo",
                "sourceId": source_id,
                "publish_time": publish_time,
                "content": content,
                "original": bool(post.get("original", True)),
                "weibo_url": weibo_url,
                "article_url": article_url,
                "links": normalize_links(post.get("links"), article_url, weibo_url),
                "imageCloudPaths": image_cloud_paths,
                "videoCloudPath": video_cloud_path,
            }
        )

    manifest = {
        "meta": {
            "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "cloudManifestPath": CLOUD_MANIFEST_PATH,
            "cloudPrefix": CLOUD_PREFIX,
            "count": len(out_posts),
            "user": data.get("user") or {},
            "source": "lurun_auto.json",
        },
        "posts": out_posts,
    }
    OUT_MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    unique_staged_img = len(list(STAGE_IMG_DIR.glob("*")))
    unique_staged_video = len(list(STAGE_VIDEO_DIR.glob("*")))
    print(f"manifest={OUT_MANIFEST}")
    print(f"post_count={len(out_posts)}")
    print(f"stage_img_files={unique_staged_img}")
    print(f"stage_video_files={unique_staged_video}")
    print(f"missing_media_refs={missing_media}")
    print(f"staged_img_refs={staged_img_count}")
    print(f"staged_video_refs={staged_video_count}")


if __name__ == "__main__":
    build()
