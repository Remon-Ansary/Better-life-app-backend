const express = require('express');
const authMiddleware = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

const MOOD_LABELS = {
  1: 'Very Sad',
  2: 'Sad',
  3: 'Neutral',
  4: 'Happy',
  5: 'Very Happy'
};

// Log a mood entry
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { moodValue, note, date } = req.body;
    const userId = req.user.id;

    if (!moodValue || moodValue < 1 || moodValue > 5) {
      return res.status(400).json({ error: 'Mood value must be between 1 and 5' });
    }

    const entryDate = date || new Date().toISOString().split('T')[0];
    const moodLabel = MOOD_LABELS[moodValue];

    // Check if mood entry already exists for this date
    const existingEntry = await db.get(
      'SELECT id FROM mood_entries WHERE user_id = ? AND date = ?',
      [userId, entryDate]
    );

    if (existingEntry) {
      // Update existing entry
      await db.run(
        'UPDATE mood_entries SET mood_value = ?, mood_label = ?, note = ? WHERE id = ?',
        [moodValue, moodLabel, note || '', existingEntry.id]
      );
      
      res.json({ message: 'Mood entry updated successfully' });
    } else {
      // Create new entry
      await db.run(
        'INSERT INTO mood_entries (user_id, mood_value, mood_label, note, date) VALUES (?, ?, ?, ?, ?)',
        [userId, moodValue, moodLabel, note || '', entryDate]
      );
      
      res.status(201).json({ message: 'Mood entry created successfully' });
    }
  } catch (error) {
    console.error('Mood entry error:', error);
    res.status(500).json({ error: 'Failed to save mood entry' });
  }
});

// Get mood entries
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate, limit = 30 } = req.query;
    const userId = req.user.id;

    let query = 'SELECT * FROM mood_entries WHERE user_id = ?';
    let params = [userId];

    if (startDate && endDate) {
      query += ' AND date BETWEEN ? AND ?';
      params.push(startDate, endDate);
    }

    query += ' ORDER BY date DESC LIMIT ?';
    params.push(parseInt(limit));

    const entries = await db.all(query, params);

    res.json({ entries });
  } catch (error) {
    console.error('Get mood entries error:', error);
    res.status(500).json({ error: 'Failed to get mood entries' });
  }
});

// Get mood statistics
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const { period = '7' } = req.query; // days
    const userId = req.user.id;

    // Get entries from the last N days
    const entries = await db.all(
      `SELECT mood_value, date FROM mood_entries 
       WHERE user_id = ? AND date >= date('now', '-${period} days')
       ORDER BY date ASC`,
      [userId]
    );

    if (entries.length === 0) {
      return res.json({
        averageMood: 0,
        totalEntries: 0,
        streak: 0,
        moodDistribution: {},
        weeklyTrend: []
      });
    }

    // Calculate average mood
    const averageMood = entries.reduce((sum, entry) => sum + entry.mood_value, 0) / entries.length;

    // Calculate mood distribution
    const moodDistribution = entries.reduce((dist, entry) => {
      const label = MOOD_LABELS[entry.mood_value];
      dist[label] = (dist[label] || 0) + 1;
      return dist;
    }, {});

    // Calculate current streak
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    let currentDate = new Date();
    
    while (streak < 100) { // Safety limit
      const dateStr = currentDate.toISOString().split('T')[0];
      const entryExists = entries.some(entry => entry.date === dateStr);
      
      if (!entryExists) break;
      
      streak++;
      currentDate.setDate(currentDate.getDate() - 1);
    }

    // Weekly trend (last 7 days)
    const weeklyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const entry = entries.find(e => e.date === dateStr);
      weeklyTrend.push({
        date: dateStr,
        mood: entry ? entry.mood_value : null
      });
    }

    res.json({
      averageMood: Math.round(averageMood * 10) / 10,
      totalEntries: entries.length,
      streak,
      moodDistribution,
      weeklyTrend
    });
  } catch (error) {
    console.error('Get mood stats error:', error);
    res.status(500).json({ error: 'Failed to get mood statistics' });
  }
});

// Delete a mood entry
router.delete('/:date', authMiddleware, async (req, res) => {
  try {
    const { date } = req.params;
    const userId = req.user.id;

    const result = await db.run(
      'DELETE FROM mood_entries WHERE user_id = ? AND date = ?',
      [userId, date]
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Mood entry not found' });
    }

    res.json({ message: 'Mood entry deleted successfully' });
  } catch (error) {
    console.error('Delete mood entry error:', error);
    res.status(500).json({ error: 'Failed to delete mood entry' });
  }
});

module.exports = router;
