const express  = require('express');
const router   = express.Router();
const supabase = require('../services/supabase');
const { verifyUser } = require('../middleware/authMiddleware');

// GET /api/auth/me
router.get('/me', verifyUser, async (req, res) => {
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', req.userId)
      .single();
    if (error) throw error;

    const { data: plan } = await supabase
      .from('plans')
      .select('*')
      .eq('id', profile.subscription_plan)
      .single();

    res.json({ profile: { ...profile, plan } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/auth/profile
router.put('/profile', verifyUser, async (req, res) => {
  try {
    const { name, avatar_url } = req.body;
    const { data, error } = await supabase
      .from('profiles')
      .update({ name, avatar_url, updated_at: new Date() })
      .eq('id', req.userId)
      .select().single();
    if (error) throw error;
    res.json({ profile: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/usage
router.get('/usage', verifyUser, async (req, res) => {
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('subscription_plan, tokens_used_this_month, token_reset_date, subscription_expires_at')
      .eq('id', req.userId).single();

    const { data: plan } = await supabase
      .from('plans')
      .select('tokens_per_month, models_allowed, name, price_inr')
      .eq('id', profile.subscription_plan).single();

    res.json({
      used:       profile.tokens_used_this_month || 0,
      limit:      plan.tokens_per_month,
      percent:    Math.min(100, Math.round(((profile.tokens_used_this_month || 0) / plan.tokens_per_month) * 100)),
      plan:       profile.subscription_plan,
      plan_name:  plan.name,
      reset_date: profile.token_reset_date,
      expires_at: profile.subscription_expires_at,
      models:     plan.models_allowed
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
