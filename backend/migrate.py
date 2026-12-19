from pathlib import Path
import pymysql
from pymysql.constants import CLIENT
from backend.config import settings

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


def ensure_database():
    conn = pymysql.connect(
        host=settings.MYSQL_HOST,
        port=settings.MYSQL_PORT,
        user=settings.MYSQL_USER,
        password=settings.MYSQL_PASSWORD,
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        safe_db = settings.MYSQL_DATABASE.replace("`", "")
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{safe_db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
    finally:
        conn.close()


def run_migrations():
    ensure_database()
    conn = pymysql.connect(
        host=settings.MYSQL_HOST,
        port=settings.MYSQL_PORT,
        user=settings.MYSQL_USER,
        password=settings.MYSQL_PASSWORD,
        database=settings.MYSQL_DATABASE,
        charset="utf8mb4",
        client_flag=CLIENT.MULTI_STATEMENTS,
        autocommit=False,
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                  id INT AUTO_INCREMENT PRIMARY KEY,
                  filename VARCHAR(255) NOT NULL UNIQUE,
                  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
                """
            )
            cur.execute("SELECT filename FROM schema_migrations")
            applied = {row[0] for row in cur.fetchall()}

            results = []
            for sql_file in sorted(MIGRATIONS_DIR.glob("*.sql")):
                if sql_file.name in applied:
                    results.append({"file": sql_file.name, "status": "already_applied"})
                    continue
                sql = sql_file.read_text(encoding="utf-8")
                cur.execute(sql)
                while cur.nextset():
                    pass
                cur.execute("INSERT INTO schema_migrations (filename) VALUES (%s)", (sql_file.name,))
                results.append({"file": sql_file.name, "status": "applied"})
        conn.commit()
        return results
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    print("Migrations:", run_migrations())
