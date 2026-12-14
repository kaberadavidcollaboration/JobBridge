from datetime import datetime, timedelta, timezone
from hashlib import sha256
from html.parser import HTMLParser
import json
import re
import sys
import time
import unicodedata
from urllib.parse import urlencode, urljoin, urlparse
from urllib.request import Request, urlopen


START_URL = "https://www.akazirwanda.rw/jobs"
MAX_PAGES = 10
MAX_JOBS = 500
PAGE_DELAY_SECONDS = 1
SITE_HOST = "www.akazirwanda.rw"
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


class Element:
    def __init__(self, tag, attributes):
        self.tag = tag
        self.attributes = dict(attributes)
        self.children = []

    def text(self):
        return " ".join(
            child if isinstance(child, str) else child.text()
            for child in self.children
        ).strip()

    def find_all(self, tag=None, class_name=None):
        found = []
        for child in self.children:
            if not isinstance(child, Element):
                continue
            classes = child.attributes.get("class", "").split()
            if (tag is None or child.tag == tag) and (class_name is None or class_name in classes):
                found.append(child)
            found.extend(child.find_all(tag, class_name))
        return found


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Element("root", [])
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        element = Element(tag, attrs)
        self.stack[-1].children.append(element)
        if tag not in VOID_TAGS:
            self.stack.append(element)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID_TAGS:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, 0, -1):
            if self.stack[index].tag == tag:
                del self.stack[index:]
                return

    def handle_data(self, data):
        if data.strip():
            self.stack[-1].children.append(data.strip())


def slugify(value):
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_value.lower()).strip("-")
    return slug or "job"


def safe_site_url(value, base_url):
    absolute = urljoin(base_url, value)
    parsed = urlparse(absolute)
    if parsed.scheme != "https" or parsed.hostname != SITE_HOST or parsed.path.rstrip("/") != "/jobs":
        raise ValueError("Akazi returned a pagination URL outside its jobs listing.")
    return absolute


def parse_posted_date(value):
    match = re.search(r"(\d+)\s+(day|week|month|year)s?\s+ago", value.lower())
    if not match:
        return datetime.now(timezone.utc).isoformat()
    amount = int(match.group(1))
    unit = match.group(2)
    days = amount * {"day": 1, "week": 7, "month": 30, "year": 365}[unit]
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def parse_jobs(html, page_url):
    parser = PageParser()
    parser.feed(html)
    jobs = []

    for card in parser.root.find_all("div", "dash-job-card"):
        titles = card.find_all("h3")
        organizations = card.find_all("p")
        details = [element.text() for element in card.find_all("span") if element.text()]
        if not titles or not organizations or len(details) < 3:
            continue

        title = titles[0].text()
        organization = organizations[0].text()
        location = details[0]
        contract_type = details[1]
        posted_text = details[2]
        salary = details[3] if len(details) > 3 else "Not listed"
        category = details[4] if len(details) > 4 else "Other"
        if not title or not organization:
            continue

        identity = sha256(f"{title.casefold().strip()}|{organization.casefold().strip()}".encode("utf-8")).hexdigest()
        source_query = urlencode({"q": f"{title} {organization}"})
        source_url = f"{START_URL}?{source_query}"
        normalized_location = (
            "Kigali" if "kigali" in location.lower()
            else "Remote" if "remote" in location.lower()
            else "Field / Districts"
        )
        jobs.append({
            "slug": f"akazi-{slugify(title)[:110]}-{identity[:12]}",
            "source_name": "Akazi Rwanda",
            "external_id": identity,
            "dedup_hash": f"akazi:{identity}",
            "title": title[:180],
            "organization": organization[:180],
            "location": location[:180],
            "location_type": normalized_location,
            "contract_type": contract_type[:100],
            "category": category[:120],
            "posted_at": parse_posted_date(posted_text),
            "deadline_at": None,
            "summary": f"Listed on Akazi Rwanda. Compensation: {salary}. See the source listing for full details.",
            "responsibilities": [],
            "qualifications": [],
            "official_apply_url": "https://www.akazirwanda.rw/login",
            "source_url": source_url,
            "status": "draft",
        })

    next_url = None
    for anchor in parser.root.find_all("a"):
        label = anchor.text().strip().lower()
        rel = anchor.attributes.get("rel", "").lower().split()
        classes = anchor.attributes.get("class", "").lower().split()
        if "next" in rel or "next" in classes or label == "next":
            href = anchor.attributes.get("href")
            if href:
                next_url = safe_site_url(href, page_url)
                break

    return jobs, next_url


def fetch_page(url):
    request = Request(url, headers={"User-Agent": "JobBridge jobs indexer/1.0"})
    with urlopen(request, timeout=20) as response:
        if response.status != 200:
            raise RuntimeError(f"Akazi jobs page returned HTTP {response.status}.")
        return response.read().decode("utf-8", errors="replace")


def scrape_jobs(fetch=fetch_page, pause=time.sleep):
    jobs_by_id = {}
    page_url = START_URL
    for page_number in range(MAX_PAGES):
        jobs, next_url = parse_jobs(fetch(page_url), page_url)
        for job in jobs:
            jobs_by_id[job["external_id"]] = job
            if len(jobs_by_id) >= MAX_JOBS:
                break
        if len(jobs_by_id) >= MAX_JOBS or page_number == MAX_PAGES - 1 or not next_url:
            break
        page_url = next_url
        pause(PAGE_DELAY_SECONDS)
    return list(jobs_by_id.values())


if __name__ == "__main__":
    json.dump(scrape_jobs(), sys.stdout)
