import requests

payload = {'name': 'Test User', 'email': 'test@example.com', 'password': '123456'}
r = requests.post('http://127.0.0.1:8000/api/auth/register', json=payload, timeout=10)
print(r.status_code)
print(r.text)
