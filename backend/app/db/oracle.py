from app.core.config import settings

def connect():
    """Owner 1: configure a read-only Oracle account before use."""
    import oracledb
    return oracledb.connect(user=settings.oracle_user, password=settings.oracle_password, dsn=settings.oracle_dsn)
