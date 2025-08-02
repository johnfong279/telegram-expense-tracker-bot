# Telegram Expense Tracker Bot

A Telegram bot for tracking daily expenses with template-based input and external webhook integration.

## Features

- ✅ Access control for allowed users only
- ✅ /start command with custom keyboard
- ✅ Receipt photo upload and forwarding (no local storage)
- ✅ Manual entry with clean template-based input (separate template & instructions)
- ✅ Auto-filled date with empty fields for quick completion
- ✅ Template parsing and validation with smart defaults
- ✅ Input validation for dates, costs, and tax amounts
- ✅ Automatic total calculation (cost + tax)
- ✅ Formatted expense summary display
- ✅ Error handling and user feedback
- ✅ Webhook support for production deployment
- ✅ Polling support for development
- ✅ External webhook integration (images & manual entry confirmations only)

## Quick Start

### Development (Local)

1. Clone the repository:
```bash
git clone <your-repo-url>
cd telegram-expense-tracker-bot
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file:
```env
BOT_TOKEN=your_telegram_bot_token_here
ALLOWED_USERS=your_user_id
USE_WEBHOOK=false
EXTERNAL_WEBHOOK_URL=https://your-external-service.com/webhook
```

4. Run the bot:
```bash
npm run dev
```

### Production Deployment (Railway)

1. Create a new Railway project and connect your GitHub repository

2. Set the following environment variables in Railway dashboard:
   - `BOT_TOKEN`=your_telegram_bot_token_here
   - `ALLOWED_USERS`=123456789,987654321 (comma-separated user IDs)
   - `USE_WEBHOOK`=true
   - `WEBHOOK_URL`=https://your-railway-app.railway.app
   - `WEBHOOK_PATH`=/webhook (optional, defaults to /webhook)
   - `EXTERNAL_WEBHOOK_URL`=https://your-external-service.com/webhook (optional)
   - `PORT`=3000 (Railway will set this automatically)

3. Railway will automatically:
   - Install dependencies (`npm install`)
   - Build the project (`npm run build`)  
   - Start the app (`npm run start`)

4. Your bot will run in webhook mode, which is more efficient for production

**Note**: If Railway provides a specific webhook path (like `/webhook-test/uuid/webhook`), set it in the `WEBHOOK_PATH` environment variable.

## External Webhook Integration

- Set `EXTERNAL_WEBHOOK_URL` to receive expense data via POST requests
- Data is sent only for: image uploads and completed manual entries
- Not sent for every message (reduces noise)

### Webhook Payload Structure

**For Images:**
```json
{
  "timestamp": "2024-01-15T14:30:00.000Z",
  "botId": "1234567890...",
  "type": "image",
  "message": {...},
  "additional_data": {
    "file_id": "AgACAgIAAxkBAAI...",
    "file_url": "https://api.telegram.org/file/bot.../photo.jpg",
    "file_size": 45678
  }
}
```

**For Manual Entries:**
```json
{
  "timestamp": "2024-01-15T14:30:00.000Z",
  "botId": "1234567890...",
  "type": "manual_entry",
  "message": {...},
  "additional_data": {
    "date": "2024-01-15",
    "item": "Lunch at restaurant",
    "cost": "15.50",
    "tax": "1.24",
    "notes": "Business meeting with client"
  }
}
```

## Manual Entry Template

Users receive this template format:
```
📋 Template:

Date: 2024-01-15
Item: 
Cost: 
Tax: 
Notes: 
```

Users simply fill in the empty fields and send back the completed template.

## Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run typecheck` - Run TypeScript type checking
- `npm run lint` - Run ESLint

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `BOT_TOKEN` | Yes | Your Telegram bot token from @BotFather |
| `ALLOWED_USERS` | Yes | Comma-separated list of allowed Telegram user IDs |
| `USE_WEBHOOK` | No | Set to `true` for webhook mode (production) |
| `WEBHOOK_URL` | No | Your app's public URL (required for webhook mode) |
| `WEBHOOK_PATH` | No | Custom webhook path (defaults to `/webhook`) |
| `EXTERNAL_WEBHOOK_URL` | No | External service URL for forwarding expense data |
| `PORT` | No | Server port (defaults to 3000, Railway sets automatically) |

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details