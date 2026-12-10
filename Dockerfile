# Backend image: Node.js 20 on a small Alpine Linux base
FROM node:20-alpine
WORKDIR /app
# Copy package files first so Docker can cache the installed dependencies
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
