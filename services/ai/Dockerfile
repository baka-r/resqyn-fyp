# Production image for the FastAPI AI service. Build context: services/ai
#   docker build -t resqyn-ai services/ai
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY pyproject.toml ./
# Dependencies first, against an empty package, so a code change does not install them again.
RUN mkdir app && touch app/__init__.py && pip install --no-cache-dir .
# The embedding model (qdrant/bge-small-en-v1.5-onnx-q, MIT, 67 MB) is downloaded once, at build
# time. The running service reads it from the image and never fetches anything.
RUN python -c "from fastembed import TextEmbedding; TextEmbedding('BAAI/bge-small-en-v1.5', cache_dir='/srv/models')" \
  && chmod -R a+rX /srv/models
ENV EMBEDDING_MODEL_DIR=/srv/models HF_HUB_OFFLINE=1
COPY app ./app
RUN pip install --no-cache-dir --no-deps --force-reinstall .
RUN useradd --create-home --uid 10001 appuser
USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
