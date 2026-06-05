import requests
import time
import os

BASE_URL = "http://localhost:8000/api/v1"

def test_ingestion():
    print("Registering user...")
    tenant_name = f"test_tenant_{int(time.time())}"
    tenant_domain = f"{tenant_name}.com"
    email = f"user_{int(time.time())}@example.com"
    
    register_data = {
        "tenant": {"name": tenant_name, "domain": tenant_domain},
        "user": {"email": email, "password": "password123"}
    }
    
    res = requests.post(f"{BASE_URL}/auth/register", json=register_data)
    
    if res.status_code != 200 and res.status_code != 400:
        print("Registration failed:", res.text)
        return
        
    print("Logging in...")
    login_data = {"username": email, "password": "password123"}
    res = requests.post(f"{BASE_URL}/auth/login", data=login_data)
    if res.status_code != 200:
        print("Login failed:", res.text)
        return
        
    token = res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    
    project_id = "test-project-123"
    
    # 1. Test Text Paste
    print("\n--- Testing Paste Text ---")
    paste_payload = {
        "content": "This is a test document pasted directly into the UI.\n\nIt should be chunked appropriately.",
        "project_id": project_id
    }
    res = requests.post(f"{BASE_URL}/documents/paste", json=paste_payload, headers=headers)
    if res.status_code != 200:
        print("Paste failed:", res.text)
    else:
        doc_id = res.json()["document_id"]
        print(f"Paste successful! Document ID: {doc_id}")
        
        # Poll status
        for _ in range(10):
            status_res = requests.get(f"{BASE_URL}/documents/{doc_id}", headers=headers)
            status = status_res.json()["status"]
            print(f"Status: {status}")
            if status in ["completed", "failed"]:
                break
            time.sleep(1)
            
    # 2. Test File Upload (multiple)
    print("\n--- Testing File Upload ---")
    
    with open("test1.txt", "w") as f:
        f.write("Hello world from text file 1.")
    with open("test2.txt", "w") as f:
        f.write("Hello world from text file 2.")
        
    with open("test1.txt", "rb") as f1, open("test2.txt", "rb") as f2:
        files = [
            ("files", ("test1.txt", f1, "text/plain")),
            ("files", ("test2.txt", f2, "text/plain"))
        ]
        data = {"project_id": project_id}
        
        res = requests.post(f"{BASE_URL}/documents/upload", files=files, data=data, headers=headers)
        
    if res.status_code != 200:
        print("Upload failed:", res.text)
    else:
        doc_ids = res.json()["document_ids"]
        print(f"Upload successful! Document IDs: {doc_ids}")
        
        for doc_id in doc_ids:
            for _ in range(10):
                status_res = requests.get(f"{BASE_URL}/documents/{doc_id}", headers=headers)
                status = status_res.json()["status"]
                print(f"Doc {doc_id} Status: {status}")
                if status in ["completed", "failed"]:
                    break
                time.sleep(1)

    # Cleanup
    try:
        os.remove("test1.txt")
        os.remove("test2.txt")
    except:
        pass

if __name__ == "__main__":
    test_ingestion()
