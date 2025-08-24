const express = require('express');
const authMiddleware = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// Get user profile
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const [user, profile] = await Promise.all([
      db.get(
        'SELECT id, email, name, avatar_url, email_verified FROM users WHERE id = ?',
        [userId]
      ),
      db.get(
        'SELECT * FROM user_profiles WHERE user_id = ?',
        [userId]
      )
    ]);

    res.json({
      user,
      profile: profile || {}
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({ error: 'Failed to get user profile' });
  }
});

// Update user profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { 
      name, 
      goalPrimary, 
      preferredTime, 
      baselineStress, 
      experienceLevel,
      pushNotifications,
      emailNotifications,
      darkMode 
    } = req.body;

    // Update user basic info
    if (name !== undefined) {
      await db.run(
        'UPDATE users SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [name, userId]
      );
    }

    // Update or create profile
    const existingProfile = await db.get(
      'SELECT id FROM user_profiles WHERE user_id = ?',
      [userId]
    );

    if (existingProfile) {
      // Update existing profile
      const updates = [];
      const params = [];

      if (goalPrimary !== undefined) {
        updates.push('goal_primary = ?');
        params.push(goalPrimary);
      }
      if (preferredTime !== undefined) {
        updates.push('preferred_time = ?');
        params.push(preferredTime);
      }
      if (baselineStress !== undefined) {
        updates.push('baseline_stress = ?');
        params.push(baselineStress);
      }
      if (experienceLevel !== undefined) {
        updates.push('experience_level = ?');
        params.push(experienceLevel);
      }
      if (pushNotifications !== undefined) {
        updates.push('push_notifications = ?');
        params.push(pushNotifications);
      }
      if (emailNotifications !== undefined) {
        updates.push('email_notifications = ?');
        params.push(emailNotifications);
      }
      if (darkMode !== undefined) {
        updates.push('dark_mode = ?');
        params.push(darkMode);
      }

      if (updates.length > 0) {
        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(userId);

        await db.run(
          `UPDATE user_profiles SET ${updates.join(', ')} WHERE user_id = ?`,
          params
        );
      }
    } else {
      // Create new profile
      await db.run(
        `INSERT INTO user_profiles 
         (user_id, goal_primary, preferred_time, baseline_stress, experience_level, 
          push_notifications, email_notifications, dark_mode) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId, 
          goalPrimary || null, 
          preferredTime || null, 
          baselineStress || null, 
          experienceLevel || null,
          pushNotifications !== undefined ? pushNotifications : true,
          emailNotifications !== undefined ? emailNotifications : false,
          darkMode !== undefined ? darkMode : false
        ]
      );
    }

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Update user profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Get user statistics
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const [moodStats, journalStats, chatStats] = await Promise.all([
      // Mood statistics
      db.get(
        `SELECT 
           COUNT(*) as total_entries,
           AVG(mood_value) as avg_mood,
           MIN(date) as first_entry_date
         FROM mood_entries 
         WHERE user_id = ?`,
        [userId]
      ),

      // Journal statistics
      db.get(
        `SELECT 
           COUNT(*) as total_entries,
           AVG(mood_rating) as avg_mood_rating,
           MIN(date) as first_entry_date
         FROM journal_entries 
         WHERE user_id = ?`,
        [userId]
      ),

      // Chat statistics
      db.get(
        `SELECT 
           COUNT(*) as total_messages,
           MIN(created_at) as first_message_date
         FROM chat_messages 
         WHERE user_id = ? AND sender = 'user'`,
        [userId]
      )
    ]);

    // Calculate days since joining
    const userCreated = await db.get(
      'SELECT created_at FROM users WHERE id = ?',
      [userId]
    );

    const joinDate = new Date(userCreated.created_at);
    const daysSinceJoining = Math.floor((new Date() - joinDate) / (1000 * 60 * 60 * 24));

    res.json({
      daysSinceJoining,
      mood: {
        totalEntries: moodStats.total_entries || 0,
        averageMood: moodStats.avg_mood ? Math.round(moodStats.avg_mood * 10) / 10 : null,
        firstEntryDate: moodStats.first_entry_date
      },
      journal: {
        totalEntries: journalStats.total_entries || 0,
        averageMoodRating: journalStats.avg_mood_rating ? Math.round(journalStats.avg_mood_rating * 10) / 10 : null,
        firstEntryDate: journalStats.first_entry_date
      },
      chat: {
        totalMessages: chatStats.total_messages || 0,
        firstMessageDate: chatStats.first_message_date
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ error: 'Failed to get user statistics' });
  }
});

// Change password
router.put('/password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    // Get current password hash
    const user = await db.get('SELECT password FROM users WHERE id = ?', [userId]);
    
    // Verify current password
    const bcrypt = require('bcryptjs');
    const isValidPassword = await bcrypt.compare(currentPassword, user.password);
    
    if (!isValidPassword) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await db.run(
      'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedNewPassword, userId]
    );

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Delete account
router.delete('/account', authMiddleware, async (req, res) => {
  try {
    const { password } = req.body;
    const userId = req.user.id;

    if (!password) {
      return res.status(400).json({ error: 'Password is required to delete account' });
    }

    // Verify password
    const user = await db.get('SELECT password FROM users WHERE id = ?', [userId]);
    const bcrypt = require('bcryptjs');
    const isValidPassword = await bcrypt.compare(password, user.password);
    
    if (!isValidPassword) {
      return res.status(400).json({ error: 'Incorrect password' });
    }

    // Delete user (cascade will handle related data)
    await db.run('DELETE FROM users WHERE id = ?', [userId]);

    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

module.exports = router;
