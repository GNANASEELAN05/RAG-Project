import re

import re

def chunk_text(text: str, chunk_size: int = None, overlap: int = 100, document_name: str = None) -> list[str]:
    """
    Splits text into chunks, preserving document hierarchy (headings), page context, and table layouts.
    Dynamically determines chunk size if not provided.
    """
    if not text:
        return []

    # Dynamic chunk size calculation
    if chunk_size is None:
        text_length = len(text)
        if text_length < 2000:
            chunk_size = 300
        elif text_length < 10000:
            chunk_size = 500
        else:
            chunk_size = 800

    # Simple normalization
    text = re.sub(r'\n{3,}', '\n\n', text).strip()

    # Split into paragraphs
    paragraphs = text.split('\n\n')
    chunks = []
    current_chunk = ""
    
    current_page = None
    heading_hierarchy = []  # Tracks active headings, e.g. ["Section 1", "Subsection A"]
    
    def get_metadata_prefix() -> str:
        parts = []
        if document_name:
            parts.append(f"Document: {document_name}")
        if current_page:
            parts.append(current_page)
        if heading_hierarchy:
            parts.append(f"Section: {' > '.join(heading_hierarchy)}")
        if parts:
            return f"[{' | '.join(parts)}]\n"
        return ""

    for para in paragraphs:
        para = para.strip()
        if not para:
            continue

        # Detect Page markers (e.g. "--- Page 3 ---")
        page_match = re.match(r'^--- Page (\d+) ---$', para)
        if page_match:
            current_page = f"Page {page_match.group(1)}"
            continue

        # Detect Markdown headings (e.g. "# Heading 1", "## Heading 2")
        heading_match = re.match(r'^(#{1,6})\s+(.+)$', para)
        if heading_match:
            level = len(heading_match.group(1))
            heading_title = heading_match.group(2).strip()
            
            # Adjust hierarchy list based on heading level
            if len(heading_hierarchy) >= level:
                heading_hierarchy = heading_hierarchy[:level - 1]
            heading_hierarchy.append(heading_title)
            
            # Start a new chunk when a new heading is encountered
            if current_chunk.strip():
                prefix = get_metadata_prefix()
                chunks.append(prefix + current_chunk.strip())
                current_chunk = ""
                
            current_chunk = para
            continue

        # Check if the block is a markdown table
        is_table = para.startswith("|") and para.endswith("|")

        # If a single block (paragraph or table) exceeds size limits, split it
        if len(para) > chunk_size * 1.5:
            if is_table:
                # Split tables by rows to avoid visual truncation
                rows = para.split("\n")
                # Keep first 2 rows (header + divider) to prepend to split tables
                table_header = "\n".join(rows[:2]) if len(rows) > 2 else ""
                
                for row in rows[2:]:
                    row = row.strip()
                    if not row:
                        continue
                    if len(current_chunk) + len(row) > chunk_size and current_chunk:
                        prefix = get_metadata_prefix()
                        chunks.append(prefix + current_chunk.strip())
                        current_chunk = table_header + "\n" + row if table_header else row
                    else:
                        current_chunk += "\n" + row
            else:
                # Split regular long paragraphs by sentence boundary
                sentences = re.split(r'(?<=[.!?]) +', para)
                for sentence in sentences:
                    if len(current_chunk) + len(sentence) > chunk_size and current_chunk:
                        prefix = get_metadata_prefix()
                        chunks.append(prefix + current_chunk.strip())
                        # Apply overlap
                        current_chunk = current_chunk[-overlap:] + " " + sentence if overlap > 0 else sentence
                    else:
                        current_chunk += " " + sentence
        else:
            # Fit paragraphs or tables within chunk boundaries
            if len(current_chunk) + len(para) > chunk_size and current_chunk:
                prefix = get_metadata_prefix()
                chunks.append(prefix + current_chunk.strip())
                # Apply overlap on paragraph boundary
                current_chunk = current_chunk[-overlap:] + "\n\n" + para if overlap > 0 else para
            else:
                current_chunk += "\n\n" + para if current_chunk else para

    # Flush final chunk
    if current_chunk.strip():
        prefix = get_metadata_prefix()
        chunks.append(prefix + current_chunk.strip())

    return chunks

