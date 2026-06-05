import asyncio
import logging
import sys
import os

# Add the backend directory to the Python path so we can import app modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import select
from app.db.session import VectorSessionLocal
from app.models.vector_chunk import DocumentChunk
from app.services.embedding_service import get_embedding

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

async def main():
    logger.info("Starting backfill of existing document embeddings...")
    async with VectorSessionLocal() as db:
        try:
            result = await db.execute(select(DocumentChunk))
            chunks = result.scalars().all()
            
            if not chunks:
                logger.info("No chunks found in database. Nothing to backfill.")
                return

            updated_count = 0
            for chunk in chunks:
                new_embedding = get_embedding(chunk.content)
                chunk.embedding = new_embedding
                updated_count += 1
                if updated_count % 10 == 0:
                    logger.info(f"Processed {updated_count}/{len(chunks)} chunks...")
                    
            await db.commit()
            logger.info(f"Finished backfilling {updated_count} chunks successfully!")
        except Exception as e:
            logger.error(f"Error during backfill: {e}")
            await db.rollback()

if __name__ == "__main__":
    asyncio.run(main())
