from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import json
import sys
import time
import xml.etree.ElementTree as ET
from urllib.parse import urljoin, urlparse

import requests


FEED_URL = "https://reliefweb.int/jobs/rss.xml"
MAX_FEED_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PAGES = 20
RELIEFWEB_HOSTS = {"reliefweb.int", "www.reliefweb.int"}


class ImageMetadataParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.image_url = None

    def handle_starttag(self, tag, attrs):
        if tag.lower() != "meta":
            return
        attributes = {key.lower(): value for key, value in attrs if key and value}
        name = (attributes.get("property") or attributes.get("name") or "").lower()
        if name in {"og:image", "og:image:url", "twitter:image", "twitter:image:src"}:
            self.image_url = attributes.get("content")


def is_reliefweb_job_url(value):
    try:
        parsed = urlparse(value)
    except ValueError:
        return False
    return parsed.scheme == "https" and parsed.hostname in RELIEFWEB_HOSTS and parsed.path.startswith("/job/")


def image_url_from_html(html, page_url):
    parser = ImageMetadataParser()
    parser.feed(html)
    if not parser.image_url:
        return None
    try:
        image_url = urljoin(page_url, parser.image_url)
        return image_url if urlparse(image_url).scheme == "https" else None
    except ValueError:
        return None


def fetch_job_images(job_urls, pause=time.sleep):
    image_urls = {}
    failures = 0
    links = [url for url in dict.fromkeys(job_urls) if is_reliefweb_job_url(url)]

    with ThreadPoolExecutor(max_workers=min(len(links), MAX_IMAGE_PAGES) or 1) as executor:
        requests_by_url = []
        for index, page_url in enumerate(links[:MAX_IMAGE_PAGES]):
            if index:
                pause(1)
            future = executor.submit(
                requests.get,
                page_url,
                timeout=(3, 8),
                verify=True,
                allow_redirects=False,
                headers={"User-Agent": "JobBridge RSS reader/1.0"},
            )
            requests_by_url.append((page_url, future))

        for page_url, future in requests_by_url:
            try:
                response = future.result()
            except requests.RequestException:
                failures += 1
                continue
            if response.status_code != 200:
                failures += 1
                continue
            image_url = image_url_from_html(response.text, page_url)
            if image_url:
                image_urls[page_url] = image_url
            else:
                failures += 1
    return image_urls, failures


def fetch_feed():
    with requests.Session() as session:
        session.headers.update({"User-Agent": "JobBridge RSS reader/1.0"})
        response = session.get(FEED_URL, timeout=(5, 10), verify=True)
        response.raise_for_status()
        content_type = response.headers.get("Content-Type", "").lower()
        if "xml" not in content_type and "rss" not in content_type:
            raise ValueError("ReliefWeb did not return an XML RSS feed.")
        if len(response.content) > MAX_FEED_BYTES:
            raise ValueError("ReliefWeb RSS feed exceeded the 10 MB limit.")
        root = ET.fromstring(response.content)
        job_urls = [item.findtext("link", default="").strip() for item in root.findall(".//item")]
        image_urls, image_failures = fetch_job_images(job_urls)
        return {
            "xml": response.content.decode("utf-8"),
            "imageUrls": image_urls,
            "imageFailures": image_failures,
        }


if __name__ == "__main__":
    json.dump(fetch_feed(), sys.stdout)
