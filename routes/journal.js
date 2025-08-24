const express = require('express');
const authMiddleware = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// Create a journal entry
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, content, moodRating, tags } = req.body;
    const userId = req.user.id;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    if (moodRating && (moodRating < 1 || moodRating > 5)) {
      return res.status(400).json({ error: 'Mood rating must be between 1 and 5' });
    }

    const date = new Date().toISOString().split('T')[0];
    const tagsJson = tags ? JSON.stringify(tags) : null;

    const result = await db.run(
      `INSERT INTO journal_entries (user_id, title, content, mood_rating, tags, date) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, title, content, moodRating || null, tagsJson, date]
    );

    res.status(201).json({
      message: 'Journal entry created successfully',
      entryId: result.id
    });
  } catch (error) {
    console.error('Create journal entry error:', error);
    res.status(500).json({ error: 'Failed to create journal entry' });
  }
});

// Get journal entries
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { limit = 20, offset = 0, startDate, endDate } = req.query;
    const userId = req.user.id;

    let query = `SELECT id, title, content, mood_rating, tags, date, created_at, updated_at 
                 FROM journal_entries WHERE user_id = ?`;
    let params = [userId];

    if (startDate && endDate) {
      query += ' AND date BETWEEN ? AND ?';
      params.push(startDate, endDate);
    }

    query += ' ORDER BY date DESC, created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const entries = await db.all(query, params);

    // Parse tags JSON safely
    const entriesWithParsedTags = entries.map(entry => {
      let parsedTags = []
      try {
        if (entry.tags && entry.tags !== 'null') {
          parsedTags = JSON.parse(entry.tags)
        }
      } catch (e) {
        console.warn('Failed to parse tags for entry', entry.id, e)
        parsedTags = []
      }
      
      return {
        ...entry,
        tags: parsedTags
      }
    });

    res.json({ entries: entriesWithParsedTags });
  } catch (error) {
    console.error('Get journal entries error:', error);
    res.status(500).json({ error: 'Failed to get journal entries' });
  }
});

// Get a specific journal entry
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const entry = await db.get(
      'SELECT * FROM journal_entries WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (!entry) {
      return res.status(404).json({ error: 'Journal entry not found' });
    }

    // Parse tags JSON safely
    let parsedTags = []
    try {
      if (entry.tags && entry.tags !== 'null') {
        parsedTags = JSON.parse(entry.tags)
      }
    } catch (e) {
      console.warn('Failed to parse tags for entry', entry.id, e)
      parsedTags = []
    }
    
    entry.tags = parsedTags

    res.json({ entry });
  } catch (error) {
    console.error('Get journal entry error:', error);
    res.status(500).json({ error: 'Failed to get journal entry' });
  }
});

// Update a journal entry
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, moodRating, tags } = req.body;
    const userId = req.user.id;

    // Check if entry exists and belongs to user
    const existingEntry = await db.get(
      'SELECT id FROM journal_entries WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (!existingEntry) {
      return res.status(404).json({ error: 'Journal entry not found' });
    }

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    if (moodRating && (moodRating < 1 || moodRating > 5)) {
      return res.status(400).json({ error: 'Mood rating must be between 1 and 5' });
    }

    const tagsJson = tags ? JSON.stringify(tags) : null;

    await db.run(
      `UPDATE journal_entries 
       SET title = ?, content = ?, mood_rating = ?, tags = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ? AND user_id = ?`,
      [title, content, moodRating || null, tagsJson, id, userId]
    );

    res.json({ message: 'Journal entry updated successfully' });
  } catch (error) {
    console.error('Update journal entry error:', error);
    res.status(500).json({ error: 'Failed to update journal entry' });
  }
});

// Delete a journal entry
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await db.run(
      'DELETE FROM journal_entries WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Journal entry not found' });
    }

    res.json({ message: 'Journal entry deleted successfully' });
  } catch (error) {
    console.error('Delete journal entry error:', error);
    res.status(500).json({ error: 'Failed to delete journal entry' });
  }
});

// Get journal statistics
router.get('/stats/overview', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    // Total entries
    const totalResult = await db.get(
      'SELECT COUNT(*) as total FROM journal_entries WHERE user_id = ?',
      [userId]
    );

    // Entries this month
    const thisMonthResult = await db.get(
      `SELECT COUNT(*) as thisMonth FROM journal_entries 
       WHERE user_id = ? AND date >= date('now', 'start of month')`,
      [userId]
    );

    // Average mood rating
    const avgMoodResult = await db.get(
      `SELECT AVG(mood_rating) as avgMood FROM journal_entries 
       WHERE user_id = ? AND mood_rating IS NOT NULL`,
      [userId]
    );

    // Most used tags
    const entriesWithTags = await db.all(
      'SELECT tags FROM journal_entries WHERE user_id = ? AND tags IS NOT NULL',
      [userId]
    );

    const tagCount = {};
    entriesWithTags.forEach(entry => {
      if (entry.tags) {
        const tags = JSON.parse(entry.tags);
        tags.forEach(tag => {
          tagCount[tag] = (tagCount[tag] || 0) + 1;
        });
      }
    });

    const mostUsedTags = Object.entries(tagCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([tag, count]) => ({ tag, count }));

    res.json({
      totalEntries: totalResult.total,
      entriesThisMonth: thisMonthResult.thisMonth,
      averageMoodRating: avgMoodResult.avgMood ? Math.round(avgMoodResult.avgMood * 10) / 10 : null,
      mostUsedTags
    });
  } catch (error) {
    console.error('Get journal stats error:', error);
    res.status(500).json({ error: 'Failed to get journal statistics' });
  }
});

module.exports = router;
