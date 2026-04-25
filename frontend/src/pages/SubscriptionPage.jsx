import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { ArrowLeft, Check, Zap } from 'lucide-react';

export default function SubscriptionPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [plans, setPlans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
    fetchPayments();
  }, []);

  const fetchPlans = async () => {
    try {
      const data = await api.subscription.plans();
      setPlans(data.plans || []);
    } catch (err) {
      console.error('Plans fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPayments = async () => {
    try {
      const data = await api.subscription.payments();
      setPayments(data.payments || []);
    } catch (err) {
      console.error('Payments fetch error:', err);
    }
  };

  const handleUpgrade = async (planId) => {
    if (planId === 'free') return;
    try {
      const data = await api.subscription.createOrder(planId);
      // Redirect to PayU or open payment modal
      // For now, just log
      console.log('Payment order created:', data);
      alert('Payment integration coming soon! Plan: ' + planId);
    } catch (err) {
      alert('Error creating payment order: ' + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')} className="text-gray-600 hover:text-indigo-600">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Subscription Plans</h1>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Current Plan */}
        {profile && (
          <div className="mb-12 bg-white rounded-xl p-6 border-2 border-indigo-200">
            <h2 className="text-xl font-bold mb-2">Your Current Plan</h2>
            <p className="text-gray-600">
              <span className="font-semibold capitalize">{profile.subscription_plan}</span>
              {profile.subscription_expires_at && (
                <> • Expires {new Date(profile.subscription_expires_at).toLocaleDateString()}</>
              )}
            </p>
          </div>
        )}

        {/* Plans Grid */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-indigo-100 rounded-full mb-4">
              <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="text-gray-600">Loading plans...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            {plans.map(plan => (
              <div
                key={plan.id}
                className={`rounded-xl border-2 transition-all ${
                  profile?.subscription_plan === plan.id
                    ? 'border-indigo-600 shadow-lg bg-indigo-50'
                    : 'border-gray-200 bg-white hover:border-indigo-300'
                }`}
              >
                <div className="p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-2 capitalize">{plan.name}</h3>
                  <div className="mb-4">
                    {plan.price_inr > 0 ? (
                      <>
                        <div className="text-3xl font-bold text-gray-900">₹{plan.price_inr}</div>
                        <p className="text-sm text-gray-600">/month</p>
                      </>
                    ) : (
                      <div className="text-3xl font-bold text-gray-900">Free</div>
                    )}
                  </div>

                  <ul className="space-y-3 mb-6">
                    {plan.features?.map((feature, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <Check className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                        <span className="text-sm text-gray-700">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {profile?.subscription_plan === plan.id ? (
                    <button
                      disabled
                      className="w-full py-2 bg-indigo-600 text-white rounded-lg font-semibold cursor-not-allowed opacity-50"
                    >
                      Current Plan
                    </button>
                  ) : (
                    <button
                      onClick={() => handleUpgrade(plan.id)}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold transition-colors flex items-center justify-center gap-2"
                    >
                      <Zap className="w-4 h-4" />
                      {plan.price_inr > 0 ? 'Upgrade' : 'Switch'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Payment History */}
        {payments.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold mb-6">Payment History</h2>
            <div className="bg-white rounded-xl overflow-hidden border border-gray-200">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Date</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Plan</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Amount</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map(payment => (
                    <tr key={payment.id} className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="px-6 py-3 text-sm text-gray-600">
                        {new Date(payment.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3 text-sm font-medium text-gray-900 capitalize">
                        {payment.plans?.name}
                      </td>
                      <td className="px-6 py-3 text-sm text-gray-900">₹{payment.amount}</td>
                      <td className="px-6 py-3 text-sm">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            payment.status === 'success'
                              ? 'bg-green-100 text-green-800'
                              : payment.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
