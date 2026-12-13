import csv

import requests
from bs4 import BeautifulSoup


URL = "https://realpython.github.io/fake-jobs/"

response = requests.get(URL, timeout=30)
response.raise_for_status()
soup = BeautifulSoup(response.text, "html.parser")

with open("practice_jobs.csv", "w", newline="", encoding="utf-8") as file:
    writer = csv.writer(file)
    writer.writerow(["title", "company", "location", "link"])

    for card in soup.select("div.card"):
        title = card.select_one("h2.title")
        company = card.select_one("h3.company")
        location = card.select_one("p.location")
        apply_link = card.find("a", string="Apply")

        if not all((title, company, location, apply_link)):
            raise ValueError("A job card did not match the expected practice-site structure.")

        writer.writerow([
            title.get_text(strip=True),
            company.get_text(strip=True),
            location.get_text(strip=True),
            apply_link["href"],
        ])

print("Saved practice_jobs.csv")
