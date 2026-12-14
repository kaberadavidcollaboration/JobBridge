import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import scrape_akazi_jobs


def job_card(title="Programme Officer", organization="Example Organization"):
    return f"""
    <div class="dash-job-card">
      <h3>{title}</h3>
      <p>{organization}</p>
      <span>Kigali</span><span>Full Time</span><span>9 days ago</span>
      <span>60K RWF – 120K RWF</span><span>Education &amp; Training</span>
    </div>
    """


class AkaziScraperTests(unittest.TestCase):
    def test_extracts_job_fields_and_source_search_link(self):
        jobs, next_url = scrape_akazi_jobs.parse_jobs(job_card(), scrape_akazi_jobs.START_URL)

        self.assertIsNone(next_url)
        self.assertEqual(len(jobs), 1)
        self.assertEqual(jobs[0]["title"], "Programme Officer")
        self.assertEqual(jobs[0]["organization"], "Example Organization")
        self.assertIn("Compensation: 60K RWF – 120K RWF", jobs[0]["summary"])
        self.assertIn("q=Programme+Officer+Example+Organization", jobs[0]["source_url"])
        self.assertEqual(jobs[0]["status"], "draft")

    def test_scrapes_all_linked_pages_with_a_pause_between_requests(self):
        pages = [
            job_card("First Role", "First Org") + '<a rel="next" href="/jobs?page=2">Next</a>',
            job_card("Second Role", "Second Org"),
        ]
        requested = []
        pauses = []

        def fetch(url):
            requested.append(url)
            return pages[len(requested) - 1]

        result = scrape_akazi_jobs.scrape_jobs(fetch=fetch, pause=pauses.append)

        self.assertEqual(len(result), 2)
        self.assertEqual(len(requested), 2)
        self.assertEqual(pauses, [1])

    def test_rejects_pagination_to_another_host(self):
        html = job_card() + '<a rel="next" href="https://example.com/jobs?page=2">Next</a>'
        with self.assertRaisesRegex(ValueError, "outside its jobs listing"):
            scrape_akazi_jobs.parse_jobs(html, scrape_akazi_jobs.START_URL)


if __name__ == "__main__":
    unittest.main()
