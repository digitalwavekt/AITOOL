import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { MessageSquare, FolderOpen, History, CreditCard, LogOut, Menu, X } from 'lucide-react';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const [usage, setUsage] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (user) fetchUsage();
  }, [user]);

  const fetchUsage = async () => {
    try {
      const data = await api.auth.usage();
      setUsage(data);
    } catch (err) {
      console.error('Usage fetch error:', err);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const menuItems = [
    { icon: MessageSquare, label: 'Chat', href: '/chat' },
    { icon: FolderOpen, label: 'Projects', href: '/projects' },
    { icon: History, label: 'History', href: '/history' },
    { icon: CreditCard, label: 'Subscription', href: '/subscription' }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
              <MessageSquare className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">YourAI</h1>
          </div>

          {/* Desktop Menu */}
          <div className="hidden md:flex items-center gap-8">
            {menuItems.map(item => (
              <button
                key={item.label}
                onClick={() => navigate(item.href)}
                className="flex items-center gap-2 text-gray-600 hover:text-indigo-600 font-medium transition-colors"
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </button>
            ))}
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3">
            {menuItems.map(item => (
              <button
                key={item.label}
                onClick={() => {
                  navigate(item.href);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-indigo-50 rounded-lg transition-colors font-medium"
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </button>
            ))}
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Welcome Section */}
        <div className="mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-2">
            Welcome back, {profile?.name || user?.email}! 👋
          </h2>
          <p className="text-gray-600 text-lg">Manage your AI workspace and projects</p>
        </div>

        {/* Quick Stats */}
        {usage && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {/* Token Usage */}
            <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
              <h3 className="text-gray-600 font-medium text-sm mb-2">Token Usage</h3>
              <div className="text-3xl font-bold text-indigo-600 mb-3">
                {usage.percent}%
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-indigo-600 h-full transition-all"
                  style={{ width: `${usage.percent}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">
                {usage.used.toLocaleString()} / {usage.limit.toLocaleString()} tokens
              </p>
            </div>

            {/* Plan */}
            <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
              <h3 className="text-gray-600 font-medium text-sm mb-2">Current Plan</h3>
              <div className="text-2xl font-bold text-gray-900 mb-1 capitalize">
                {usage.plan_name}
              </div>
              <button
                onClick={() => navigate('/subscription')}
                className="mt-3 text-indigo-600 font-medium text-sm hover:underline"
              >
                Upgrade Plan →
              </button>
            </div>

            {/* Available Models */}
            <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
              <h3 className="text-gray-600 font-medium text-sm mb-3">Available Models</h3>
              <div className="space-y-2">
                {usage.models?.slice(0, 3).map((model, i) => (
                  <p key={i} className="text-sm text-gray-700">
                    ✓ {model.replace('claude-', '').replace('-', ' ').toUpperCase()}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Start Chat */}
          <button
            onClick={() => navigate('/chat')}
            className="bg-gradient-to-br from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 rounded-xl p-8 text-white shadow-lg transition-all hover:shadow-xl group"
          >
            <MessageSquare className="w-12 h-12 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-2xl font-bold mb-2">Start a Chat</h3>
            <p className="text-indigo-100">Begin a new conversation with Claude AI</p>
          </button>

          {/* Create Project */}
          <button
            onClick={() => navigate('/projects')}
            className="bg-gradient-to-br from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 rounded-xl p-8 text-white shadow-lg transition-all hover:shadow-xl group"
          >
            <FolderOpen className="w-12 h-12 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-2xl font-bold mb-2">Create Project</h3>
            <p className="text-purple-100">Set up a new project with custom AI behavior</p>
          </button>
        </div>
      </main>
    </div>
  );
}
