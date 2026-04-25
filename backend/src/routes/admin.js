const express  = require('express');
const router   = express.Router();
const supabase = require('../services/supabase');
const { verifyAdmin } = require('../middleware/authMiddleware');

// All routes require: Header → x-admin-key: YOUR_ADMIN_SECRET_KEY

// GET /api/admin/stats
router.get('/stats', verifyAdmin, async (req, res) => {
  try {
    const [usersRes, revenueRes, usageRes, sessionsRes] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('payments').select('amount').eq('status', 'success'),
      supabase.from('api_usage_log').select('cost_usd, total_tokens'),
      supabase.from('chat_sessions').select('*', { count: 'exact', head: true })
    ]);

    const totalRevenue = revenueRes.data?.reduce((s, p) => s + p.amount, 0) || 0;
    const totalCostUsd = usageRes.data?.reduce((s, u) => s + u.cost_usd, 0) || 0;
    const totalTokens  = usageRes.data?.reduce((s, u) => s + u.total_tokens, 0) || 0;
    const USD_TO_INR   = 84;

    res.json({
      total_users:        usersRes.count,
      total_sessions:     sessionsRes.count,
      total_revenue_inr:  totalRevenue,
      total_api_cost_usd: totalCostUsd.toFixed(4),
      total_api_cost_inr: (totalCostUsd * USD_TO_INR).toFixed(2),
      gross_profit_inr:   (totalRevenue - totalCostUsd * USD_TO_INR).toFixed(2),
      total_tokens_served: totalTokens
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users
router.get('/users', verifyAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, name, subscription_plan, tokens_used_this_month, created_at, is_active, subscription_expires_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ users: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/users/:id/plan  — manually set plan
router.put('/users/:id/plan', verifyAdmin, async (req, res) => {
  try {
    const { plan, expires_days = 30 } = req.body;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + parseInt(expires_days));
    const { data, error } = await supabase
      .from('profiles')
      .update({ subscription_plan: plan, subscription_expires_at: expiresAt.toISOString() })
      .eq('id', req.params.id).select().single();
    if (error) throw error;
    res.json({ user: data, message: `Plan set to ${plan} for ${expires_days} days` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/users/:id/toggle  — ban/unban user
router.put('/users/:id/toggle', verifyAdmin, async (req, res) => {
  try {
    const { data: current } = await supabase
      .from('profiles').select('is_active').eq('id', req.params.id).single();
    const { data, error } = await supabase
      .from('profiles')
      .update({ is_active: !current.is_active })
      .eq('id', req.params.id).select().single();
    if (error) throw error;
    res.json({ user: data, message: `User ${data.is_active ? 'activated' : 'deactivated'}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/usage?days=30
router.get('/usage', verifyAdmin, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));

    const { data, error } = await supabase
      .from('api_usage_log')
      .select('model, input_tokens, output_tokens, total_tokens, cost_usd, created_at, profiles(email)')
      .gte('created_at', since.toISOString())
      .order('created_at', { ascending: false });
    if (error) throw error;

    // Aggregate by model
    const byModel = data.reduce((acc, row) => {
      if (!acc[row.model]) acc[row.model] = { calls: 0, tokens: 0, cost_usd: 0 };
      acc[row.model].calls   += 1;
      acc[row.model].tokens  += row.total_tokens;
      acc[row.model].cost_usd += row.cost_usd;
      return acc;
    }, {});

    res.json({ logs: data.slice(0, 200), by_model: byModel, total_rows: data.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/payments
router.get('/payments', verifyAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('*, profiles(email, name), plans(name)')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw error;
    res.json({ payments: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
