# AI Wellness Backend

A comprehensive REST API backend for the AI Wellness mobile application, built with Node.js, Express.js, and SQLite.

## Features

- **User Authentication**: Registration, login, email verification with OTP
- **AI-Powered Chat**: Integration with OpenAI GPT for wellness conversations
- **Mood Tracking**: Daily mood logging with statistics and insights
- **Journaling**: Personal journal entries with mood ratings and tags
- **AI Insights**: Automated analysis and insights generation
- **User Profiles**: Onboarding and preference management
- **Security**: JWT authentication, rate limiting, input validation

## Technology Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: SQLite3
- **AI Integration**: OpenAI GPT-3.5-turbo
- **Authentication**: JWT with bcryptjs
- **Security**: Helmet, CORS, rate limiting

## Quick Start

### 1. Installation

```bash
cd ai-wellness-backend
npm install
```

### 2. Environment Setup

Copy the example environment file and update with your values:

```bash
cp .env.example .env
```

Then edit `.env` and add your actual values:

```bash
# Required: Add your OpenAI API key
OPENAI_API_KEY=your-openai-api-key-here

# Optional: Customize other settings
PORT=4000
JWT_SECRET=your-secure-jwt-secret
```

### 3. Initialize Database

```bash
npm run init-db
```

### 4. Start Server

```bash
# Development
npm run dev

# Production
npm start
```

Server will run on `http://localhost:4000`

## API Endpoints

### Authentication

#### Register New User

`POST /api/auth/register`

```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "John Doe"
}
```

#### User Login

`POST /api/auth/login`

```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

#### Verify Email with OTP

`POST /api/auth/verify-otp`

```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

#### Resend Verification OTP

`POST /api/auth/resend-otp`

```json
{
  "email": "user@example.com"
}
```

#### Get Current User Profile

`GET /api/auth/me` (Requires JWT token in Authorization header)

### Chat

#### Send Message and Get AI Response

`POST /api/chat/message` (Requires authentication)

```json
{
  "message": "I'm feeling anxious today. Can you help me?"
}
```

#### Get Conversation History

`GET /api/chat/history` (Requires authentication)

#### Clear Chat History

`DELETE /api/chat/history` (Requires authentication)

### Mood Tracking

#### Log Mood Entry

`POST /api/moods` (Requires authentication)

```json
{
  "mood": 7,
  "note": "Feeling good after morning exercise",
  "activities": ["exercise", "meditation"],
  "date": "2025-08-04"
}
```

#### Get Mood Entries

`GET /api/moods?startDate=2025-08-01&endDate=2025-08-04` (Requires authentication)

#### Get Mood Statistics

`GET /api/moods/stats` (Requires authentication)

#### Delete Mood Entry

`DELETE /api/moods/:date` (Requires authentication)

### Journal

#### Create Journal Entry

`POST /api/journal` (Requires authentication)

```json
{
  "title": "A Great Day",
  "content": "Today was amazing. I accomplished all my goals and felt really productive.",
  "mood": 8,
  "tags": ["productive", "happy", "grateful"]
}
```

#### Get Journal Entries

`GET /api/journal?page=1&limit=10` (Requires authentication)

#### Get Specific Entry

`GET /api/journal/:id` (Requires authentication)

#### Update Journal Entry

`PUT /api/journal/:id` (Requires authentication)

```json
{
  "title": "Updated Title",
  "content": "Updated content...",
  "mood": 9,
  "tags": ["updated", "improved"]
}
```

#### Delete Journal Entry

`DELETE /api/journal/:id` (Requires authentication)

#### Get Journal Statistics

`GET /api/journal/stats/overview` (Requires authentication)

### Insights

#### Generate AI Insights

`POST /api/insights/generate` (Requires authentication)

```json
{
  "type": "mood_analysis",
  "timeframe": "week"
}
```

#### Get User Insights

`GET /api/insights` (Requires authentication)

#### Get Dashboard Summary

`GET /api/insights/dashboard` (Requires authentication)

#### Delete Insight

`DELETE /api/insights/:id` (Requires authentication)

### User Management

#### Get User Profile

`GET /api/users/profile` (Requires authentication)

#### Update User Profile

`PUT /api/users/profile` (Requires authentication)

```json
{
  "name": "John Updated",
  "age": 28,
  "timezone": "America/New_York",
  "wellness_goals": ["stress_reduction", "better_sleep"],
  "notification_preferences": {
    "mood_reminders": true,
    "journal_reminders": false,
    "insight_notifications": true
  }
}
```

#### Get User Statistics

`GET /api/users/stats` (Requires authentication)

#### Change Password

`PUT /api/users/password` (Requires authentication)

```json
{
  "currentPassword": "oldPassword123",
  "newPassword": "newSecurePassword456"
}
```

#### Delete Account

`DELETE /api/users/account` (Requires authentication)

### Onboarding

#### Save Onboarding Data

`POST /api/onboarding` (Requires authentication)

```json
{
  "age": 25,
  "wellness_goals": ["stress_reduction", "better_sleep", "mindfulness"],
  "current_mood_frequency": "daily",
  "wellness_experience": "beginner",
  "primary_concerns": ["anxiety", "sleep_issues"],
  "preferred_reminder_time": "09:00",
  "timezone": "America/New_York"
}
```

#### Get Onboarding Data

`GET /api/onboarding` (Requires authentication)

## Database Schema

### Users
- User authentication and basic profile information

### User Profiles
- Onboarding preferences and settings

### Chat Messages
- Conversation history between user and AI

### Mood Entries
- Daily mood tracking with ratings and notes

### Journal Entries
- Personal journal entries with mood ratings and tags

### Insights
- AI-generated insights based on user data

### OTPs
- One-time passwords for email verification

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt for secure password storage
- **Rate Limiting**: Prevents API abuse
- **Input Validation**: Validates all user inputs
- **CORS Protection**: Configurable cross-origin resource sharing
- **Helmet Security**: HTTP security headers

## AI Integration

The backend integrates with OpenAI's GPT-3.5-turbo for:
- **Conversational AI**: Wellness-focused chat responses
- **Mood Insights**: Analysis of mood patterns
- **Journal Insights**: Reflection on journaling habits
- **Fallback Responses**: Offline responses when AI is unavailable

## Development

### Project Structure
```
ai-wellness-backend/
├── config/           # Database configuration
├── middleware/       # Express middleware
├── routes/          # API route handlers
├── services/        # Business logic (AI service)
├── scripts/         # Database initialization
├── data/           # SQLite database file (created automatically)
└── server.js       # Main application entry point
```

### Adding New Features
1. Create route handlers in `/routes`
2. Add middleware if needed in `/middleware`
3. Update database schema in `/config/database.js`
4. Add business logic to `/services`

## Production Deployment

1. **Environment Variables**: Set all required environment variables
2. **Database**: SQLite file will be created automatically
3. **Process Management**: Use PM2 or similar for process management
4. **Reverse Proxy**: Use Nginx for SSL and load balancing
5. **Monitoring**: Implement logging and monitoring solutions

## API Testing

You can test the API using tools like Postman or curl:

```bash
# Health check
curl http://localhost:4000/api/health

# Register user
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123","name":"Test User"}'
```

## License

MIT License - see LICENSE file for details.
