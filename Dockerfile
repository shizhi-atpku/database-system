FROM node:24-bookworm-slim
WORKDIR /srv
COPY --chown=node:node data data
COPY --chown=node:node public public
COPY --chown=node:node server server
COPY --chown=node:node shared shared
COPY --chown=node:node drizzle drizzle
COPY --chown=node:node generated/seed.json generated/seed.json
RUN mkdir -p /srv/runtime && chown node:node /srv/runtime
ENV HOST=0.0.0.0 PORT=8080 TRUST_PROXY=1
USER node
EXPOSE 8080
CMD ["node","server/start.mjs"]