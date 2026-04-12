# Build React, then run Flask with Gunicorn (single container).
FROM node:20-alpine AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /srv
RUN apt-get update \
    && apt-get install -y --no-install-recommends fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY --from=frontend /src/app/static/dist ./app/static/dist
ENV PORT=5000
EXPOSE 5000
CMD ["sh", "-c", "gunicorn --chdir app --bind 0.0.0.0:${PORT} --workers 2 app:app"]
