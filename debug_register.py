import requests

payload = {'name': 'Test User', 'email': 'test@example.com', 'password': '123456'}
try:
    r = requests.post('http://127.0.0.1:8000/api/auth/register', json=payload, timeout=10)
    print('status', r.status_code)
    print(r.text)
except Exception as e:
    print('ERR', repr(e))
