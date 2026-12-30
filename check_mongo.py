import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    client = AsyncIOMotorClient('mongodb://localhost:27017', serverSelectionTimeoutMS=3000)
    try:
        print(await client.admin.command('ping'))
    except Exception as e:
        print(type(e).__name__, e)
    finally:
        client.close()

asyncio.run(main())
