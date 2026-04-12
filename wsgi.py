"""WSGI entry for production servers (e.g. Gunicorn)."""
from app.app import app

application = app
