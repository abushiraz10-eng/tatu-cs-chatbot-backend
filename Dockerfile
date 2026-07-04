FROM node:20-slim

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY server.js ./

# Cloud Run injects PORT automatically; 8080 is the default it expects.
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.js"]
