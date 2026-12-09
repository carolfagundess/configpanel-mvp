FROM node:22-alpine
WORKDIR /app
COPY server.js ./
COPY public ./public
ENV DATA_DIR=/data
EXPOSE 3000
USER node
CMD ["node", "server.js"]
