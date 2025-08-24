const express = require('express');
const authMiddleware = require('../middleware/auth');
const aiService = require('../services/aiService');
const db = require('../config/database');

const router = express.Router();

// Send a chat message and get AI response
router.post('/message', authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;
    const userId = req.user.id;

    if (!message || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Save user message
    await db.run(
      'INSERT INTO chat_messages (user_id, sender, message) VALUES (?, ?, ?)',
      [userId, 'user', message.trim()]
    );

    // Get recent conversation history for context
    const recentMessages = await db.all(
      `SELECT sender, message FROM chat_messages 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT 10`,
      [userId]
    );

    // Convert to OpenAI format and reverse order
    const conversationHistory = recentMessages
      .reverse()
      .slice(0, -1) // Remove the current message
      .map(msg => ({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: msg.message
      }));

    // Generate AI response
    const aiResponse = await aiService.generateChatResponse(message, conversationHistory);

    // Save AI response
    await db.run(
      'INSERT INTO chat_messages (user_id, sender, message) VALUES (?, ?, ?)',
      [userId, 'ai', aiResponse]
    );

    res.json({
      userMessage: message,
      aiResponse: aiResponse,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Chat message error:', error);
    res.status(500).json({ error: 'Failed to process message' });
  }
});

// Get chat history
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const userId = req.user.id;

    const messages = await db.all(
      `SELECT sender, message, created_at 
       FROM chat_messages 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [userId, parseInt(limit), parseInt(offset)]
    );

    // Reverse to show chronological order
    res.json({
      messages: messages.reverse(),
      count: messages.length
    });
  } catch (error) {
    console.error('Get chat history error:', error);
    res.status(500).json({ error: 'Failed to get chat history' });
  }
});

// Clear chat history
router.delete('/history', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    await db.run('DELETE FROM chat_messages WHERE user_id = ?', [userId]);

    res.json({ message: 'Chat history cleared successfully' });
  } catch (error) {
    console.error('Clear chat history error:', error);
    res.status(500).json({ error: 'Failed to clear chat history' });
  }
});

module.exports = router;
