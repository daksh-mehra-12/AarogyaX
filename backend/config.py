import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.environ.get('TEST_DB_PATH') or os.path.join(BASE_DIR, 'aarogya.db').replace('\\', '/')
os.makedirs(os.path.dirname(os.path.abspath(DEFAULT_DB_PATH)), exist_ok=True)

raw_db_url = os.environ.get('DATABASE_URL', '').strip()
if not raw_db_url or raw_db_url.startswith('sqlite:'):
    db_uri = f"sqlite:///{DEFAULT_DB_PATH}"
elif raw_db_url.startswith('postgres://'):
    db_uri = raw_db_url.replace('postgres://', 'postgresql://', 1)
else:
    db_uri = raw_db_url

if os.environ.get("NODE_ENV") == "production" and not os.environ.get("SECRET_KEY"):
    raise RuntimeError("SECRET_KEY is required in production")

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'aarogya_secret_key_dev_placeholder_32char')
    SQLALCHEMY_DATABASE_URI = db_uri
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SMTP_SERVER = os.environ.get('SMTP_SERVER', 'smtp.gmail.com')
    SMTP_PORT = int(os.environ.get('SMTP_PORT', 587))
    SMTP_USER = os.environ.get('SMTP_USER', '')
    SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
    SENDER_EMAIL = os.environ.get('SENDER_EMAIL', '')

