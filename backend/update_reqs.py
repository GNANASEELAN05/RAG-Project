import os

req_path = "requirements.txt"
try:
    with open(req_path, "r", encoding="utf-16le") as f:
        content = f.read()
    print("Read as UTF-16LE")
except Exception:
    with open(req_path, "r", encoding="utf-8") as f:
        content = f.read()
    print("Read as UTF-8")

print("Current content:", repr(content))

lines = [line.strip() for line in content.splitlines() if line.strip()]
if "pymysql" not in lines:
    lines.append("pymysql")

new_content = "\n".join(lines) + "\n"

with open(req_path, "w", encoding="utf-8") as f:
    f.write(new_content)
print("Updated requirements.txt")
