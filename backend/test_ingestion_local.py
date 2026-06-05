import asyncio
import io
import uuid
import logging

logging.basicConfig(level=logging.INFO)

from app.services.ingestion_service import extract_text, process_document_pipeline
from app.db.session import AsyncSessionLocal

async def test_ingestion():
    with open("uploads/3dcd5025-8127-4908-9c6a-628af27e5701.pdf", "rb") as f:
        content = f.read()
    
    print("Testing extract_text...")
    try:
        text = await extract_text(content, "test.pdf", "application/pdf")
        print(f"Extracted text length: {len(text)}")
    except Exception as e:
        print(f"Error in extract_text: {e}")
        return

    print("Testing process_document_pipeline...")
    async with AsyncSessionLocal() as db:
        # Create a dummy document record first
        from app.models.document import Document
        doc = Document(
            tenant_id="default",
            project_id="test",
            file_name="test.pdf",
            file_type="application/pdf",
            file_size=len(content),
            status="pending"
        )
        db.add(doc)
        await db.commit()
        await db.refresh(doc)
        
        try:
            await process_document_pipeline(db, doc.id, content, "test.pdf", "application/pdf")
            print("Pipeline completed successfully.")
        except Exception as e:
            print(f"Error in process_document_pipeline: {e}")

if __name__ == "__main__":
    asyncio.run(test_ingestion())
