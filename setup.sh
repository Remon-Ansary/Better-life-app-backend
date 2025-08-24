#!/bin/bash

echo "🚀 Setting up AI Wellness Backend..."

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Initialize database
echo "🗄️ Initializing database..."
npm run init-db

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Add your OpenAI API key to the .env file:"
echo "   OPENAI_API_KEY=your-openai-api-key-here"
echo ""
echo "2. Start the development server:"
echo "   npm run dev"
echo ""
echo "3. The API will be available at http://localhost:4000"
