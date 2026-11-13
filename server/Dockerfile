# syntax=docker/dockerfile:1
FROM python:3.12-slim

# Run as an unprivileged user.
RUN useradd --create-home --shell /usr/sbin/nologin relay
WORKDIR /app

COPY --chown=relay:relay multiplayer_server.py ./
USER relay

EXPOSE 8765
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8765/health', timeout=3).read()"

# Bind all interfaces inside the container; publish to loopback on the host when
# a reverse proxy terminates TLS. Override the command to pass --cert/--key.
ENTRYPOINT ["python", "-u", "multiplayer_server.py", "--host", "0.0.0.0", "--port", "8765"]
