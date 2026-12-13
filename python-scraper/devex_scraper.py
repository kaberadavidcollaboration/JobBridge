
from bs4 import BeautifulSoup

def extract_description(html):
    soup = BeautifulSoup(html, "html.parser")

    element = soup.select_one(
        '[data-testid="job-description"]'
    )

    if element:
        return element.get_text(" ", strip=True)

    return "Description not found"


if __name__ == "__main__":
    print("Devex description extractor is ready.")
