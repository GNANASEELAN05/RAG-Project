import asyncio
from google import genai

async def main():
    client = genai.Client(api_key='AIzaSyBkbV-I7LNX70pMRAUtaV0LURGL8N3iurE')
    try:
        models = client.models.list()
        for m in models:
            print(m.name)
    except Exception as e:
        print("ERROR:", e)

asyncio.run(main())
