FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

# SQLite lives on a volume so data survives restarts. Override DATABASE_URL to use Postgres.
RUN mkdir -p /data
ENV DATABASE_URL=sqlite:////data/homework_defense.db

EXPOSE 8000
# --proxy-headers: the per-IP rate limit sees the visitor's IP, not the web container's.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
