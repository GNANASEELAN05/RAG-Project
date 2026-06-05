import logging
import uuid
import urllib.parse
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

logger = logging.getLogger(__name__)

def get_db_url_with_credentials(db_url: str, username: str, password: str) -> str:
    """Helper to inject username/password into the URL."""
    if db_url.startswith("jdbc:"):
        db_url = db_url[5:]
        
    # Check for simple mysql:// or postgresql:// protocols and add standard drivers
    if db_url.startswith("mysql://"):
        db_url = db_url.replace("mysql://", "mysql+pymysql://", 1)
    elif db_url.startswith("postgresql://"):
        db_url = db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
        
    if "://" in db_url and username:
        scheme, rest = db_url.split("://", 1)
        if "@" not in rest:
            quoted_username = urllib.parse.quote_plus(username)
            pwd_part = f":{urllib.parse.quote_plus(password)}" if password else ""
            return f"{scheme}://{quoted_username}{pwd_part}@{rest}"
    return db_url

def ensure_database_driver(db_url: str):
    """Dynamically checks if the driver for the database scheme is installed, and installs it if missing."""
    import importlib
    import subprocess
    import sys

    scheme = db_url.split("://")[0] if "://" in db_url else ""
    driver = None
    package = None

    if "mysql" in scheme:
        driver = "pymysql"
        package = "pymysql"
    elif "postgres" in scheme or "postgresql" in scheme:
        driver = "psycopg2"
        package = "psycopg2-binary"

    if driver and package:
        try:
            importlib.import_module(driver)
        except ImportError:
            logger.info(f"Database driver '{driver}' not found. Attempting to install '{package}'...")
            try:
                subprocess.check_call([sys.executable, "-m", "pip", "install", package])
                logger.info(f"Successfully installed '{package}'.")
            except Exception as e:
                try:
                    importlib.import_module(driver)
                    logger.info(f"Driver '{driver}' became available despite subprocess warning.")
                except ImportError:
                    logger.error(f"Failed to dynamically install database driver package '{package}': {e}")
                    raise ImportError(f"Database driver '{driver}' (package '{package}') is missing and auto-installation failed: {str(e)}")

def get_mongodb_url_with_credentials(db_url: str, username: str, password: str) -> str:
    """Helper to inject username/password into MongoDB URL."""
    if "://" in db_url and username:
        scheme, rest = db_url.split("://", 1)
        if "@" not in rest:
            quoted_username = urllib.parse.quote_plus(username)
            pwd_part = f":{urllib.parse.quote_plus(password)}" if password else ""
            return f"{scheme}://{quoted_username}{pwd_part}@{rest}"
    return db_url

def extract_mongodb_to_text(db_url: str, username: str, password: str, specific_table: str = None) -> str:
    """Dynamically connects to a MongoDB database, extracts all collections and documents as text."""
    import subprocess
    import sys
    try:
        import pymongo
    except ImportError:
        logger.info("MongoDB driver 'pymongo' not found. Installing...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "pymongo"])
        import pymongo

    full_url = get_mongodb_url_with_credentials(db_url, username, password)
    client = pymongo.MongoClient(full_url)
    
    db_name = None
    try:
        parsed = urllib.parse.urlparse(full_url)
        db_name = parsed.path.strip("/")
    except:
        pass
        
    if not db_name:
        try:
            dbs = client.list_database_names()
            user_dbs = [d for d in dbs if d not in ['admin', 'config', 'local']]
            db_name = user_dbs[0] if user_dbs else 'test'
        except Exception as e:
            logger.warning(f"Could not list databases: {e}")
            db_name = 'test'
        
    db = client[db_name]
    
    aggregated_text = []
    try:
        collections = db.list_collection_names()
    except Exception as e:
        client.close()
        raise Exception(f"Failed to list MongoDB collections: {str(e)}")
    
    if not collections:
        client.close()
        return f"No collections found in the MongoDB database '{db_name}'."
        
    for col_name in collections:
        if col_name.startswith("system."):
            continue
        if specific_table and col_name != specific_table and col_name.lower() != specific_table.lower().strip():
            continue
        aggregated_text.append(f"--- MongoDB Collection: {col_name} ---\n")
        col = db[col_name]
        try:
            cursor = col.find().limit(100)
            docs = list(cursor)
            if not docs:
                aggregated_text.append("No documents in collection.\n\n")
                continue
                
            for doc in docs:
                doc_str_parts = []
                for k, v in doc.items():
                    if k == '_id':
                        doc_str_parts.append(f"{k}: {str(v)}")
                    elif isinstance(v, bytes):
                        doc_str_parts.append(f"{k}: <binary data>")
                    else:
                        doc_str_parts.append(f"{k}: {v}")
                doc_text = " | ".join(doc_str_parts)
                
                # Prepend collection context
                prefix = f"[Collection: {col_name}] "
                aggregated_text.append(f"{prefix}{doc_text}\n")
            aggregated_text.append("\n")
        except Exception as e:
            aggregated_text.append(f"Could not read collection data: {e}\n\n")
            
    client.close()
    return "".join(aggregated_text)

def test_database_connection(db_url: str, username: str, password: str) -> bool:
    """
    Test if the database connection works with the given credentials.
    Raises an exception if it fails.
    """
    if db_url.startswith("mongodb://") or db_url.startswith("mongodb+srv://"):
        try:
            import pymongo
        except ImportError:
            import subprocess
            import sys
            subprocess.check_call([sys.executable, "-m", "pip", "install", "pymongo"])
            import pymongo
        try:
            full_url = get_mongodb_url_with_credentials(db_url, username, password)
            client = pymongo.MongoClient(full_url, serverSelectionTimeoutMS=5000)
            client.admin.command('ping')
            client.close()
            return True
        except Exception as e:
            raise Exception(f"Failed to connect to MongoDB: {str(e)}")

    full_url = get_db_url_with_credentials(db_url, username, password)
    ensure_database_driver(full_url)
    engine = create_engine(full_url, pool_pre_ping=True, poolclass=NullPool)
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception as e:
        raise Exception(f"Failed to connect to database: {str(e)}")

def is_table_match(table_name: str, schema_name: str, target: str) -> bool:
    if not target:
        return True
    target = target.strip().lower()
    table_name = table_name.lower()
    if target == table_name:
        return True
    if schema_name:
        schema_name = schema_name.lower()
        if target == f"{schema_name}.{table_name}":
            return True
    return False

def extract_database_to_text(db_url: str, username: str, password: str, specific_table: str = None) -> str:
    """
    Connect to a database using SQLAlchemy or PyMongo, extract tables and their rows,
    and format them as text for RAG ingestion.
    """
    if db_url.startswith("mongodb://") or db_url.startswith("mongodb+srv://"):
        return extract_mongodb_to_text(db_url, username, password, specific_table)

    db_url = get_db_url_with_credentials(db_url, username, password)
    ensure_database_driver(db_url)

    logger.info(f"Connecting to external database...")
    engine = create_engine(db_url, pool_pre_ping=True, poolclass=NullPool)
    
    inspector = inspect(engine)
    
    # 1. Get all user-defined schemas to ensure we search thoroughly
    try:
        schemas = inspector.get_schema_names()
        # Exclude internal system schemas
        user_schemas = [s for s in schemas if s not in ['pg_catalog', 'information_schema', 'pg_toast']]
    except Exception as e:
        logger.warning(f"Could not get schema names: {e}")
        user_schemas = [None]

    if not user_schemas:
        user_schemas = [None]

    # 2. Extract potential portfolio/owner context (e.g., owner_username, name, email)
    # This allows search queries like "what is the experience of dheena" to find table chunks
    # that don't explicitly contain the owner name in every row.
    owner_info = ""
    try:
        with engine.connect() as conn:
            profile_tables = []
            for schema in user_schemas:
                try:
                    tables = inspector.get_table_names(schema=schema)
                    for t in tables:
                        if specific_table and not is_table_match(t, schema, specific_table):
                            continue
                        if t.lower() in ['portfolio_profile', 'users', 'social_links', 'profile', 'personal_info', 'about_me']:
                            profile_tables.append((schema, t))
                except:
                    pass
            
            info_fields = ['owner_username', 'username', 'email', 'name', 'full_name', 'first_name']
            extracted_identifiers = []
            
            for schema, t in profile_tables:
                try:
                    quoted_table = f'"{schema}"."{t}"' if schema else f'"{t}"'
                    res = conn.execute(text(f"SELECT * FROM {quoted_table} LIMIT 5"))
                    cols = res.keys()
                    p_rows = res.fetchall()
                    for r in p_rows:
                        r_dict = dict(zip(cols, r))
                        for field in info_fields:
                            if field in r_dict and r_dict[field]:
                                val = str(r_dict[field]).strip()
                                if val and val.lower() != 'none' and len(val) < 100:
                                    extracted_identifiers.append(f"{field}: {val}")
                except Exception as ex:
                    logger.warning(f"Could not read from profile table {t}: {ex}")
                    try:
                        conn.rollback()
                    except:
                        pass
            
            if extracted_identifiers:
                # Remove duplicates
                unique_identifiers = list(dict.fromkeys(extracted_identifiers))
                owner_info = " | ".join(unique_identifiers)
    except Exception as e:
        logger.warning(f"Failed to find portfolio owner info: {e}")

    # 3. Iterate over user schemas and extract all tables
    aggregated_text = []
    total_rows_fetched = 0
    primary_content_tables = {'projects', 'experience_items', 'achievements', 'education_items', 'portfolio_skills', 'education', 'portfolio_profile'}
    primary_rows_fetched = 0
    has_tables = False
    
    with engine.connect() as conn:
        for schema in user_schemas:
            try:
                tables = inspector.get_table_names(schema=schema)
            except Exception as e:
                logger.warning(f"Failed to get table names for schema {schema}: {e}")
                continue
                
            if tables:
                has_tables = True
                
            for table in tables:
                if specific_table and not is_table_match(table, schema, specific_table):
                    continue
                schema_prefix = f"{schema}." if schema else ""
                # Prefix the header with Owner Context to aid keyword/vector search matching
                header = f"--- Table: {schema_prefix}{table}"
                if owner_info:
                    header += f" (Profile Context: {owner_info})"
                header += " ---\n"
                aggregated_text.append(header)
                
                try:
                    # Double-quote schema and table names to handle casing and special characters safely
                    quoted_table = f'"{schema}"."{table}"' if schema else f'"{table}"'
                    result = conn.execute(text(f"SELECT * FROM {quoted_table} LIMIT 1000"))
                    columns = result.keys()
                    
                    rows = result.fetchall()
                    if not rows:
                        aggregated_text.append("No data in table.\n\n")
                        continue
                        
                    total_rows_fetched += len(rows)
                    if table.lower() in primary_content_tables:
                        primary_rows_fetched += len(rows)
                        
                    for row in rows:
                        row_dict = dict(zip(columns, row))
                        row_text_parts = []
                        for k, v in row_dict.items():
                            # Safely handle binary/lob fields (avoid memory address strings)
                            if isinstance(v, (bytes, bytearray, memoryview)):
                                row_text_parts.append(f"{k}: <binary data>")
                            else:
                                row_text_parts.append(f"{k}: {v}")
                        row_text = " | ".join(row_text_parts)
                        
                        # Prepend context metadata to every single row for high-accuracy keyword and vector matching
                        prefix = f"[Table: {schema_prefix}{table}"
                        if owner_info:
                            prefix += f" | {owner_info}"
                        prefix += "] "
                        
                        aggregated_text.append(f"{prefix}{row_text}\n")
                    
                    aggregated_text.append("\n")
                except Exception as e:
                    logger.warning(f"Failed to extract table {table} in schema {schema}: {e}")
                    aggregated_text.append(f"Could not read table data.\n\n")
                    # Crucial: rollback failed transaction so we don't poison subsequent queries
                    try:
                        conn.rollback()
                    except:
                        pass

    # 4. If everything is empty and it's Neon DB, add a helpful branch mismatch note
    if not has_tables:
        return "No tables found in the provided database."
        
    if "neon.tech" in db_url and (total_rows_fetched == 0 or primary_rows_fetched == 0):
        aggregated_text.append(
            "\n--- Neon DB Setup Alert ---\n"
            "Warning: Your primary portfolio content tables (like projects, experience_items, achievements) are empty. "
            "If you are using Neon DB, please ensure you copied the connection string "
            "for the CORRECT branch (e.g., 'production' instead of the default 'main' branch) and that "
            "your tables contain data.\n"
        )

    return "".join(aggregated_text)
