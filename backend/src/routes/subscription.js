const express  = require('express');
const router   = express.Router();
const crypto   = require('crypto');
const supabase = require('../services/supabase');
const { verifyUser } = require('../middleware/authMiddleware');

const PAYU_KEY  = () => process.env.PAYU_MERCHANT_KEY;
const PAYU_SALT = () => process.env.PAYU_MERCHANT_SALT;
const PAYU_URL  = () => process.env.PAYU_MODE === 'live'
  ? 'https://secure.payu.in/_payment'
  : 'https://test.payu.in/_payment';

// GET /api/subscription/plans
router.get('/plans', async (req, res) => {
  try {
    const { data, error } = await supabase.from('plans').select('*').order('price_inr');
    if (error) throw error;
    res.json({ plans: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/subscription/create-order
router.post('/create-order', verifyUser, async (req, res) => {
  try {
    const { plan_id } = req.body;
    const { data: plan } = await supabase.from('plans').select('*').eq('id', plan_id).single();
    if (!plan || plan.price_inr === 0) return res.status(400).json({ error: 'Invalid plan selected' });

    const { data: profile } = await supabase
      .from('profiles').select('email, name').eq('id', req.userId).single();

    const txnId      = `CF_${req.userId.replace(/-/g,'').slice(0,8)}_${Date.now()}`;
    const amount     = plan.price_inr.toString();
    const productInfo = `${plan.name} Plan - 1 Month`;
    const firstName  = (profile.name || 'User').split(' ')[0];
    const email      = profile.email;

    // PayU hash: key|txnid|amount|productinfo|firstname|email|||||||||||salt
    const hashStr = `${PAYU_KEY()}|${txnId}|${amount}|${productInfo}|${firstName}|${email}|||||||||||${PAYU_SALT()}`;
    const hash    = crypto.createHash('sha512').update(hashStr).digest('hex');

    // Save pending payment record
    await supabase.from('payments').insert({
      user_id: req.userId, payu_txn_id: txnId,
      amount: plan.price_inr, plan_id, status: 'pending'
    });

    res.json({
      payu_url: PAYU_URL(),
      params: {
        key: PAYU_KEY(), txnid: txnId, amount, productinfo: productInfo,
        firstname: firstName, email, phone: '9999999999',
        surl: process.env.PAYU_SUCCESS_URL,
        furl: process.env.PAYU_FAILURE_URL,
        hash, service_provider: 'payu_paisa'
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/subscription/payu-webhook  ← PayU calls this after payment
router.post('/payu-webhook', async (req, res) => {
  try {
    const { status, txnid, amount, productinfo, firstname, email, mihpayid, hash } = req.body;

    // Verify PayU hash (reverse hash)
    const hashStr = `${PAYU_SALT()}|${status}|||||||||||${email}|${firstname}|${productinfo}|${amount}|${txnid}|${PAYU_KEY()}`;
    const expected = crypto.createHash('sha512').update(hashStr).digest('hex');
    if (hash !== expected) {
      console.error('PayU hash mismatch! Possible fraud.');
      return res.status(400).send('Hash mismatch');
    }

    if (status === 'success') {
      const { data: payment } = await supabase
        .from('payments').select('*').eq('payu_txn_id', txnid).single();

      if (payment && payment.status !== 'success') {
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30);

        await Promise.all([
          supabase.from('profiles').update({
            subscription_plan: payment.plan_id,
            subscription_expires_at: expiresAt.toISOString(),
            tokens_used_this_month: 0,
            token_reset_date: new Date().toISOString().split('T')[0]
          }).eq('id', payment.user_id),

          supabase.from('payments').update({
            status: 'success', payu_mihpayid: mihpayid, payment_data: req.body
          }).eq('payu_txn_id', txnid)
        ]);
      }
    } else {
      await supabase.from('payments').update({ status: 'failed', payment_data: req.body })
        .eq('payu_txn_id', txnid);
    }

    res.status(200).send('OK');
  } catch (err) {
    console.error('PayU webhook error:', err);
    res.status(500).send('Error');
  }
});

// GET /api/subscription/my-payments
router.get('/my-payments', verifyUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('*, plans(name, price_inr)')
      .eq('user_id', req.userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ payments: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
