FROM node:22-slim
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY scripts ./scripts
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data COOKIE_SECURE=1 TRUST_PROXY=1
VOLUME /data
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
