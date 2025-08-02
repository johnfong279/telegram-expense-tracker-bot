# Telegram Bot Development with Node.js & TypeScript

## Project Setup

### 1. Initialize Project
```bash
npm init -y
npm install typescript @types/node ts-node nodemon --save-dev
npm install node-telegram-bot-api dotenv
npm install @types/node-telegram-bot-api --save-dev
```

### 2. TypeScript Configuration
Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### 3. Package.json Scripts
```json
{
  "scripts": {
    "dev": "nodemon --exec ts-node src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "lint": "eslint src/**/*.ts",
    "typecheck": "tsc --noEmit"
  }
}
```

## Project Structure
```
src/
├── index.ts          # Main bot entry point
├── bot/
│   ├── handlers/     # Command and message handlers
│   ├── middleware/   # Custom middleware
│   └── utils/        # Helper functions
├── config/
│   └── env.ts        # Environment configuration
└── types/
    └── index.ts      # Custom type definitions
```

## Basic Bot Implementation

### Environment Setup
Create `.env`:
```
BOT_TOKEN=your_bot_token_here
NODE_ENV=development
```

### Main Bot File (`src/index.ts`)
```typescript
import TelegramBot from 'node-telegram-bot-api';
import { config } from './config/env';

const bot = new TelegramBot(config.BOT_TOKEN, { polling: true });

// Basic command handler
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, 'Welcome to the bot!');
});

// Error handling
bot.on('polling_error', (error) => {
  console.error('Polling error:', error);
});

console.log('Bot started successfully!');
```

## Recommended Libraries

### Core Dependencies
- `node-telegram-bot-api` - Telegram Bot API wrapper
- `dotenv` - Environment variable management
- `typescript` - TypeScript support

### Development Dependencies
- `@types/node` - Node.js type definitions
- `@types/node-telegram-bot-api` - Bot API type definitions
- `ts-node` - TypeScript execution
- `nodemon` - Development auto-restart
- `eslint` - Code linting
- `prettier` - Code formatting

### Optional Enhancements
- `express` - Web server for webhooks
- `mongoose` - MongoDB integration
- `redis` - Caching and session management
- `winston` - Advanced logging
- `joi` or `zod` - Data validation
- `rate-limiter-flexible` - Rate limiting

## Best Practices

### 1. Type Safety
- Define interfaces for bot responses and user data
- Use strict TypeScript configuration
- Type your message handlers properly

### 2. Error Handling
- Implement global error handlers
- Log errors appropriately
- Handle API rate limits

### 3. Security
- Store sensitive data in environment variables
- Validate user input
- Implement rate limiting

### 4. Code Organization
- Separate handlers into different files
- Use middleware for common functionality
- Create utility functions for repeated logic

### 5. Testing
- Write unit tests for handlers
- Mock Telegram API calls
- Test error scenarios

## Development Workflow

1. **Start Development**: `npm run dev`
2. **Type Check**: `npm run typecheck`
3. **Lint Code**: `npm run lint`
4. **Build**: `npm run build`
5. **Production**: `npm start`

## Getting Bot Token

1. Message @BotFather on Telegram
2. Use `/newbot` command
3. Follow prompts to create your bot
4. Copy the provided token to your `.env` file

## Next Steps

1. Set up the basic project structure
2. Implement your first command handlers
3. Add database integration if needed
4. Implement webhook for production
5. Deploy to your preferred platform