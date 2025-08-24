const OpenAI = require('openai');

class AIService {
  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      console.warn('⚠️ OpenAI API key not found. AI features will be disabled.');
      this.openai = null;
    } else {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }
  }

  async generateChatResponse(userMessage, conversationHistory = []) {
    if (!this.openai) {
      return "I'm sorry, AI features are currently unavailable. Please check the server configuration.";
    }

    try {
      const messages = [
        {
          role: "system",
          content: `You are a compassionate AI wellness companion. Your role is to:
          - Provide supportive, empathetic responses
          - Offer practical wellness advice
          - Encourage healthy habits and self-care
          - Listen actively and validate feelings
          - Suggest mindfulness exercises when appropriate
          - Never provide medical advice or diagnosis
          - Keep responses concise but meaningful (2-3 sentences max)
          - Be encouraging and positive while acknowledging difficulties`
        },
        ...conversationHistory.slice(-5), // Keep last 5 messages for context
        {
          role: "user",
          content: userMessage
        }
      ];

      const completion = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: messages,
        max_tokens: 150,
        temperature: 0.7,
      });

      return completion.choices[0].message.content.trim();
    } catch (error) {
      console.error('OpenAI API error:', error);
      return "I'm having trouble connecting right now. Please try again in a moment. Remember, I'm here to support you!";
    }
  }

  async generateMoodInsight(moodData) {
    if (!this.openai) {
      return this.generateFallbackMoodInsight(moodData);
    }

    try {
      const prompt = `Based on the following mood data, provide a brief, encouraging insight (2-3 sentences):
      
      Mood entries: ${JSON.stringify(moodData)}
      
      Analyze patterns, provide encouragement, and suggest one actionable wellness tip.`;

      const completion = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a wellness expert providing encouraging insights based on mood tracking data. Be supportive and actionable."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 100,
        temperature: 0.6,
      });

      return completion.choices[0].message.content.trim();
    } catch (error) {
      console.error('OpenAI API error:', error);
      return this.generateFallbackMoodInsight(moodData);
    }
  }

  async generateJournalInsight(journalEntries) {
    if (!this.openai) {
      return this.generateFallbackJournalInsight(journalEntries);
    }

    try {
      const prompt = `Based on these journal entries, provide a supportive insight (2-3 sentences):
      
      Recent entries: ${JSON.stringify(journalEntries.map(entry => ({
        title: entry.title,
        mood_rating: entry.mood_rating,
        date: entry.date
      })))}
      
      Identify positive themes, growth patterns, or areas for gentle self-care suggestions.`;

      const completion = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a supportive wellness coach analyzing journal patterns. Focus on growth, self-awareness, and gentle encouragement."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 100,
        temperature: 0.6,
      });

      return completion.choices[0].message.content.trim();
    } catch (error) {
      console.error('OpenAI API error:', error);
      return this.generateFallbackJournalInsight(journalEntries);
    }
  }

  // Fallback responses when AI is unavailable
  generateFallbackMoodInsight(moodData) {
    const avgMood = moodData.reduce((sum, entry) => sum + entry.mood_value, 0) / moodData.length;
    
    if (avgMood >= 4) {
      return "You're doing great! Your positive mood trend shows you're taking good care of yourself. Keep up those healthy habits!";
    } else if (avgMood >= 3) {
      return "You're maintaining a steady emotional balance. Consider adding a small wellness activity to boost your mood even more.";
    } else {
      return "I notice you've been having some challenging days. Remember, it's okay to have ups and downs. Try a short mindfulness exercise or reach out to someone you trust.";
    }
  }

  generateFallbackJournalInsight(journalEntries) {
    const recentCount = journalEntries.length;
    
    if (recentCount === 0) {
      return "Starting a journal is a wonderful step for self-reflection. Even a few sentences about your day can provide valuable insights!";
    } else if (recentCount >= 5) {
      return "Your consistent journaling shows great commitment to self-awareness. This regular practice is building emotional intelligence and resilience.";
    } else {
      return "Your journaling journey is building momentum. Each entry is a step toward better understanding yourself and your emotional patterns.";
    }
  }
}

module.exports = new AIService();
