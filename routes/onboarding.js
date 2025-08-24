const express = require('express');
const authMiddleware = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// Save/Update onboarding data
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { goalPrimary, preferredTime, baselineStress, experienceLevel } = req.body;
    const userId = req.user.id;

    // Check if profile already exists
    const existingProfile = await db.get(
      'SELECT id FROM user_profiles WHERE user_id = ?',
      [userId]
    );

    if (existingProfile) {
      // Update existing profile
      await db.run(
        `UPDATE user_profiles 
         SET goal_primary = ?, preferred_time = ?, baseline_stress = ?, 
             experience_level = ?, updated_at = CURRENT_TIMESTAMP 
         WHERE user_id = ?`,
        [goalPrimary, preferredTime, baselineStress, experienceLevel, userId]
      );
    } else {
      // Create new profile
      await db.run(
        `INSERT INTO user_profiles 
         (user_id, goal_primary, preferred_time, baseline_stress, experience_level) 
         VALUES (?, ?, ?, ?, ?)`,
        [userId, goalPrimary, preferredTime, baselineStress, experienceLevel]
      );
    }

    res.json({ message: 'Onboarding data saved successfully' });
  } catch (error) {
    console.error('Onboarding save error:', error);
    res.status(500).json({ error: 'Failed to save onboarding data' });
  }
});

// Get onboarding data
router.get('/', authMiddleware, async (req, res) => {
  try {
    const profile = await db.get(
      'SELECT * FROM user_profiles WHERE user_id = ?',
      [req.user.id]
    );

    if (!profile) {
      return res.status(404).json({ error: 'Onboarding data not found' });
    }

    res.json({
      goalPrimary: profile.goal_primary,
      preferredTime: profile.preferred_time,
      baselineStress: profile.baseline_stress,
      experienceLevel: profile.experience_level
    });
  } catch (error) {
    console.error('Get onboarding error:', error);
    res.status(500).json({ error: 'Failed to get onboarding data' });
  }
});

module.exports = router;
