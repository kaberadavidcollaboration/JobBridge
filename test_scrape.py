import requests

for number in range(1, 71):
    response = requests.get("http://localhost:3001/api/health", timeout=30)
    print(number, response.status_code)
    if response.status_code == 429:
        print("Blocked: the limit works.")
        break
