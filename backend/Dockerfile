FROM node:20-alpine

WORKDIR /app

# Copy source code (node_modules is mounted as a volume)
COPY . .

# Create non-root user
RUN addgroup -S nodejs && adduser -S nestjs -G nodejs
RUN chown -R nestjs:nodejs /app
USER nestjs

# Expose application port
EXPOSE 3001

# Start in development mode with hot reload
CMD ["npm", "run", "start:dev"]
