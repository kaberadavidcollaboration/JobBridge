import csv
import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin

URL = "https://realpython.github.io/fake-jobs/"
OUTPUT_FILE = "practice_jobs.csv"

session = requests.Session()
session.headers.update({
    "User-Agent": "Mozilla/5.0 JobBridgePracticeScraper/1.0"
})

def scrape_jobs():
    print("Connecting to the practice website...", flush=True)

    response = session.get(URL, timeout=(5, 15))
    response.raise_for_status()

    soup = BeautifulSoup(response.text, "html.parser")
    results = soup.find(id="ResultsContainer")

    if results is None:
        raise ValueError("Job listings container not found.")

    jobs = []
    seen_links = set()

    for card in results.select("div.card-content"):
        title = card.select_one("h2.title")
        company = card.select_one("h3.company")
        location = card.select_one("p.location")
        apply_link = card.select_one('a.card-footer-item[href]')

        if not all((title, company, location, apply_link)):
            continue

        apply_url = urljoin(URL, apply_link["href"])

        if apply_url in seen_links:
            continue

        seen_links.add(apply_url)

        description = "Not available"

        try:
            detail_response = session.get(
                apply_url,
                timeout=(5, 15)
            )
            detail_response.raise_for_status()

            detail_soup = BeautifulSoup(
                detail_response.text,
                "html.parser"
            )

            description_element = detail_soup.select_one("div.content")

            if description_element:
                description = description_element.get_text(
                    " ",
                    strip=True
                )

        except requests.RequestException as error:
            print(f"Could not retrieve description: {error}")

        job = {
            "title": title.get_text(strip=True),
            "company": company.get_text(strip=True),
            "location": location.get_text(strip=True),
            "description": description,
            "application_url": apply_url,
        }

        jobs.append(job)
        print(f"Collected: {job['title']}", flush=True)

    return jobs


def save_jobs(jobs):
    fields = [
        "title",
        "company",
        "location",
        "description",
        "application_url"
    ]

    with open(OUTPUT_FILE, "w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        writer.writerows(jobs)

    print(f"\nSuccessfully saved {len(jobs)} jobs to {OUTPUT_FILE}")


if __name__ == "__main__":
    try:
        jobs = scrape_jobs()
        save_jobs(jobs)

    except requests.RequestException as error:
        print(f"Website connection failed: {error}")

    except Exception as error:
        print(f"Scraper error: {error}")
