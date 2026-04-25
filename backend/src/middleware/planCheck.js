const supabase = require('../services/supabase');

const PLAN_LIMITS = {
  free:  50000,
  basic: 500000,
  pro:   2000000,
  elite: 10000000
};

const PLAN_MODELS = {
  free:  ['claude-haiku-4-5-20251001'],
  basic: ['claude-haiku-4-5-20251001', 'claude-sonnet-4-6'],
  pro:   ['claude-haiku-4-5-20251001', 'claude-sonnet-4-6', 'claude-opus-4-6'],
  elite: ['claude-haiku-4-5-20251001', 'claude-sonnet-4-6', 'claude-opus-4-6']
};

const checkPlanLimits = async (req, res, next) => {
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('subscription_plan, tokens_used_this_month, token_reset_date, subscription_expires_at, is_active')
      .eq('id', req.userId)
      .single();

    if (error || !profile) return res.status(404).json({ error: 'Profile not found' });
    if (!profile.is_active)  return res.status(403).json({ error: 'Account is deactivated' });

    // Check subscription expiry (downgrade to free if expired)
    if (profile.subscription_plan !== 'free' && profile.subscription_expires_at) {
      if (new Date(profile.subscription_expires_at) < new Date()) {
        await supabase.from('profiles').update({ subscription_plan: 'free' }).eq('id', req.userId);
        profile.subscription_plan = 'free';
      }
    }

    // Monthly token reset
    const resetDate  = new Date(profile.token_reset_date);
    const now        = new Date();
    const monthPassed = now.getFullYear() > resetDate.getFullYear() || now.getMonth() > resetDate.getMonth();
    if (monthPassed) {
      await supabase.from('profiles').update({
        tokens_used_this_month: 0,
        token_reset_date: now.toISOString().split('T')[0]
      }).eq('id', req.userId);
      profile.tokens_used_this_month = 0;
    }

    // Token limit check
    const plan  = profile.subscription_plan;
    const limit = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
    const used  = profile.tokens_used_this_month || 0;
    if (used >= limit) {
      return res.status(429).json({
        error: 'Monthly token limit reached. Please upgrade.',
        used, limit, plan, upgrade_url: '/subscription'
      });
    }

    // Model access check
    const requestedModel = req.body?.model || 'claude-haiku-4-5-20251001';
    const allowedModels  = PLAN_MODELS[plan] || PLAN_MODELS.free;
    if (!allowedModels.includes(requestedModel)) {
      return res.status(403).json({
        error: `Model "${requestedModel}" not available on ${plan} plan`,
        allowed_models: allowedModels,
        upgrade_url: '/subscription'
      });
    }

    req.profile     = profile;
    req.userPlan    = plan;
    req.tokensUsed  = used;
    req.tokensLimit = limit;
    next();
  } catch (err) {
    console.error('Plan check error:', err);
    res.status(500).json({ error: 'Plan verification failed' });
  }
};

module.exports = { checkPlanLimits, PLAN_LIMITS, PLAN_MODELS };
