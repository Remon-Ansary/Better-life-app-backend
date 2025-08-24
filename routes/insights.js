const express = require('express');
const authMiddleware = require('../middleware/auth');
const aiService = require('../services/aiService');
const db = require('../config/database');

const router = express.Router();

// Generate AI insights
router.post('/generate', authMiddleware, async (req, res) => {
  try {
    const { type } = req.body; // 'mood', 'journal', or 'general'
    const userId = req.user.id;

    let insight;
    let title;
    let dataPeriodStart;
    let dataPeriodEnd;

    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    switch (type) {
      case 'mood':
        const moodData = await db.all(
          `SELECT mood_value, mood_label, date FROM mood_entries 
           WHERE user_id = ? AND date >= ? 
           ORDER BY date ASC`,
          [userId, startDate]
        );

        if (moodData.length === 0) {
          return res.status(400).json({ error: 'No mood data available for insights' });
        }

        insight = await aiService.generateMoodInsight(moodData);
        title = 'Weekly Mood Analysis';
        dataPeriodStart = startDate;
        dataPeriodEnd = endDate;
        break;

      case 'journal':
        const journalData = await db.all(
          `SELECT title, mood_rating, date FROM journal_entries 
           WHERE user_id = ? AND date >= ? 
           ORDER BY date DESC`,
          [userId, startDate]
        );

        if (journalData.length === 0) {
          return res.status(400).json({ error: 'No journal entries available for insights' });
        }

        insight = await aiService.generateJournalInsight(journalData);
        title = 'Journal Reflection Insights';
        dataPeriodStart = startDate;
        dataPeriodEnd = endDate;
        break;

      case 'general':
        // General wellness insight combining available data
        const [moodEntries, journalEntries] = await Promise.all([
          db.all(
            `SELECT mood_value FROM mood_entries 
             WHERE user_id = ? AND date >= ?`,
            [userId, startDate]
          ),
          db.all(
            `SELECT title FROM journal_entries 
             WHERE user_id = ? AND date >= ?`,
            [userId, startDate]
          )
        ]);

        const generalData = {
          moodEntries: moodEntries.length,
          journalEntries: journalEntries.length,
          period: '7 days'
        };

        insight = `Over the past week, you've logged ${generalData.moodEntries} mood entries and ${generalData.journalEntries} journal entries. Your commitment to self-awareness is building a strong foundation for emotional wellbeing. Keep up this wonderful practice of checking in with yourself!`;
        title = 'Weekly Wellness Summary';
        dataPeriodStart = startDate;
        dataPeriodEnd = endDate;
        break;

      default:
        return res.status(400).json({ error: 'Invalid insight type. Use "mood", "journal", or "general"' });
    }

    // Save the insight
    const result = await db.run(
      `INSERT INTO insights (user_id, type, title, content, data_period_start, data_period_end) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, type, title, insight, dataPeriodStart, dataPeriodEnd]
    );

    res.json({
      id: result.id,
      type,
      title,
      content: insight,
      dataPeriodStart,
      dataPeriodEnd,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Generate insights error:', error);
    res.status(500).json({ error: 'Failed to generate insights' });
  }
});

// Get user insights
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { type, limit = 10, offset = 0 } = req.query;
    const userId = req.user.id;

    let query = `SELECT * FROM insights WHERE user_id = ?`;
    let params = [userId];

    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const insights = await db.all(query, params);

    res.json({ insights });
  } catch (error) {
    console.error('Get insights error:', error);
    res.status(500).json({ error: 'Failed to get insights' });
  }
});

// Get dashboard summary
router.get('/dashboard', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().split('T')[0];
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Get recent stats
    const [moodStats, journalStats, recentInsight] = await Promise.all([
      // Mood stats
      db.get(
        `SELECT 
           COUNT(*) as entries_count,
           AVG(mood_value) as avg_mood,
           MAX(date) as last_entry_date
         FROM mood_entries 
         WHERE user_id = ? AND date >= ?`,
        [userId, weekAgo]
      ),

      // Journal stats  
      db.get(
        `SELECT 
           COUNT(*) as entries_count,
           AVG(mood_rating) as avg_mood_rating,
           MAX(date) as last_entry_date
         FROM journal_entries 
         WHERE user_id = ? AND date >= ?`,
        [userId, weekAgo]
      ),

      // Most recent insight
      db.get(
        `SELECT * FROM insights 
         WHERE user_id = ? 
         ORDER BY created_at DESC 
         LIMIT 1`,
        [userId]
      )
    ]);

    // Calculate wellness score (simple algorithm)
    let wellnessScore = 0;
    let factors = 0;

    if (moodStats.entries_count > 0) {
      wellnessScore += (moodStats.avg_mood / 5) * 40; // 40% weight for mood
      factors++;
    }

    if (journalStats.entries_count > 0) {
      wellnessScore += (journalStats.entries_count / 7) * 30; // 30% weight for consistency
      if (journalStats.avg_mood_rating) {
        wellnessScore += (journalStats.avg_mood_rating / 5) * 30; // 30% weight for journal mood
      }
      factors++;
    }

    if (factors === 0) {
      wellnessScore = 0;
    } else {
      wellnessScore = Math.min(100, Math.round(wellnessScore));
    }

    // Streak calculation for mood entries
    let moodStreak = 0;
    let currentDate = new Date();
    
    for (let i = 0; i < 30; i++) { // Check up to 30 days
      const dateStr = currentDate.toISOString().split('T')[0];
      const hasEntry = await db.get(
        'SELECT id FROM mood_entries WHERE user_id = ? AND date = ?',
        [userId, dateStr]
      );
      
      if (!hasEntry) break;
      moodStreak++;
      currentDate.setDate(currentDate.getDate() - 1);
    }

    res.json({
      wellnessScore,
      moodStreak,
      weeklyStats: {
        moodEntries: moodStats.entries_count || 0,
        journalEntries: journalStats.entries_count || 0,
        averageMood: moodStats.avg_mood ? Math.round(moodStats.avg_mood * 10) / 10 : null,
        averageJournalMood: journalStats.avg_mood_rating ? Math.round(journalStats.avg_mood_rating * 10) / 10 : null
      },
      recentInsight: recentInsight ? {
        title: recentInsight.title,
        content: recentInsight.content,
        type: recentInsight.type,
        createdAt: recentInsight.created_at
      } : null
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ error: 'Failed to get dashboard data' });
  }
});

// Delete an insight
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await db.run(
      'DELETE FROM insights WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Insight not found' });
    }

    res.json({ message: 'Insight deleted successfully' });
  } catch (error) {
    console.error('Delete insight error:', error);
    res.status(500).json({ error: 'Failed to delete insight' });
  }
});

module.exports = router;
