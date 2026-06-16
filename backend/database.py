
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.exc import OperationalError, InternalError
from dotenv import load_dotenv
import os
import threading
import current_db

load_dotenv()

Base = declarative_base()

class DatabaseManager:
    def __init__(self):
        self._lock = threading.Lock()
        default_db = getattr(current_db, "CURRENT_DATABASE", None) or os.getenv("DB_NAME", "college_db")
        self._active_db = default_db
        self._active_engine = None
        self._session_factory = None
        
        # Initialize the active engine
        self._init_engine(self._active_db)

    def _get_connection_url(self, database_name: str) -> str:
        db_user = os.getenv("DB_USER")
        db_password = os.getenv("DB_PASSWORD")
        db_host = os.getenv("DB_HOST")
        db_port = os.getenv("DB_PORT")
        return f"mysql+pymysql://{db_user}:{db_password}@{db_host}:{db_port}/{database_name}"

    def _init_engine(self, database_name: str):
        url = self._get_connection_url(database_name)
        self._active_engine = create_engine(
            url,
            pool_pre_ping=True,
            echo=False
        )
        try:
            with self._active_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            Base.metadata.create_all(bind=self._active_engine)
        except Exception as e:
            print(f"Warning: Initial database connection failed for '{database_name}': {e}")

        self._session_factory = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=self._active_engine
        )

    def get_engine(self, database_name=None):
        with self._lock:
            if database_name is None or database_name == self._active_db:
                return self._active_engine
            url = self._get_connection_url(database_name)
            return create_engine(url, pool_pre_ping=True, echo=False)

    def get_current_database(self) -> str:
        with self._lock:
            return self._active_db

    def test_connection(self, database_name: str) -> bool:
        url = self._get_connection_url(database_name)
        engine = create_engine(url, pool_pre_ping=True, echo=False)
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True
        except Exception:
            return False
        finally:
            engine.dispose()

    def switch_database(self, database_name: str):
        with self._lock:
            url = self._get_connection_url(database_name)
            temp_engine = create_engine(url, pool_pre_ping=True, echo=False)
            try:
                with temp_engine.connect() as conn:
                    conn.execute(text("SELECT 1"))
            except (OperationalError, InternalError) as e:
                temp_engine.dispose()
                error_msg = str(e)
                if "1045" in error_msg or "Access denied" in error_msg:
                    raise ValueError("Invalid credentials")
                elif "1049" in error_msg or "Unknown database" in error_msg:
                    raise ValueError("Database does not exist")
                elif "2003" in error_msg or "timeout" in error_msg or "timed out" in error_msg:
                    raise ValueError("Connection timeout")
                else:
                    raise ValueError("Database server unavailable or connection error")
            except Exception as e:
                temp_engine.dispose()
                raise ValueError(f"Connection failed: {str(e)}")

            if self._active_engine is not None:
                self._active_engine.dispose()

            self._active_db = database_name
            current_db.CURRENT_DATABASE = database_name
            self._active_engine = temp_engine
            
            try:
                Base.metadata.create_all(bind=self._active_engine)
            except Exception as e:
                print(f"Error creating metadata tables on switch: {e}")

            self._session_factory = sessionmaker(
                autocommit=False,
                autoflush=False,
                bind=self._active_engine
            )

    def get_session(self):
        with self._lock:
            if self._session_factory is None:
                raise RuntimeError("DatabaseManager has no active engine session factory")
            return self._session_factory()

db_manager = DatabaseManager()

def get_engine(database_name=None):
    return db_manager.get_engine(database_name)

MYSQL_SERVER_URL = (
    f"mysql+pymysql://{os.getenv('DB_USER')}:"
    f"{os.getenv('DB_PASSWORD')}@"
    f"{os.getenv('DB_HOST')}:"
    f"{os.getenv('DB_PORT')}"
)

server_engine = create_engine(
    MYSQL_SERVER_URL,
    pool_pre_ping=True,
    echo=False
)

def get_db():
    db = db_manager.get_session()
    try:
        yield db
    finally:
        db.close()