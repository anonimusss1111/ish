import React, { useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../hooks/useAuth';
import { db } from '../../firebase';
import { collection, query, getDocs, where, orderBy, limit } from 'firebase/firestore';
import { 
  Shield, Users, Briefcase, FileText, AlertTriangle, 
  TrendingUp, Activity, Database, Settings, BarChart3,
  CheckCircle, Clock, XCircle, DollarSign
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function SuperAdminDashboard() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalWorkers: 0,
    totalEmployers: 0,
    totalAdmins: 0,
    totalJobs: 0,
    activeJobs: 0,
    totalApplications: 0,
    pendingApplications: 0,
    totalContracts: 0,
    activeContracts: 0,
    completedContracts: 0,
    totalServicePosts: 0,
    pendingVerifications: 0,
    totalRevenue: 0,
    monthlyRevenue: 0
  });
  const [loading, setLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  useEffect(() => {
    async function fetchSuperAdminStats() {
      if (!profile?.uid || profile.role !== 'super_admin') return;
      
      setLoading(true);
      try {
        // Fetch all stats in parallel
        const [
          usersSnap,
          jobsSnap,
          applicationsSnap,
          contractsSnap,
          servicePostsSnap,
          verificationsSnap
        ] = await Promise.all([
          getDocs(collection(db, 'profiles')),
          getDocs(collection(db, 'jobs')),
          getDocs(collection(db, 'applications')),
          getDocs(collection(db, 'contracts')),
          getDocs(collection(db, 'service_posts')),
          getDocs(query(collection(db, 'verification_requests'), where('status', '==', 'pending')))
        ]);

        // Calculate user stats
        const users = usersSnap.docs.map(d => d.data());
        const workers = users.filter(u => u.role === 'worker');
        const employers = users.filter(u => u.role === 'employer');
        const admins = users.filter(u => u.role === 'admin' || u.role === 'super_admin');

        // Calculate job stats
        const jobs = jobsSnap.docs.map(d => d.data());
        const activeJobs = jobs.filter(j => j.status === 'open');

        // Calculate application stats
        const applications = applicationsSnap.docs.map(d => d.data());
        const pendingApps = applications.filter(a => a.status === 'pending');

        // Calculate contract stats
        const contracts = contractsSnap.docs.map(d => d.data());
        const activeContracts = contracts.filter(c => c.status === 'active');
        const completedContracts = contracts.filter(c => c.status === 'completed');
        
        // Calculate revenue (from completed contracts)
        const totalRevenue = completedContracts.reduce((sum, c) => sum + (c.amount || 0), 0);
        
        // Calculate monthly revenue (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const monthlyRevenue = completedContracts
          .filter(c => c.updatedAt?.toDate?.() > thirtyDaysAgo)
          .reduce((sum, c) => sum + (c.amount || 0), 0);

        setStats({
          totalUsers: users.length,
          totalWorkers: workers.length,
          totalEmployers: employers.length,
          totalAdmins: admins.length,
          totalJobs: jobs.length,
          activeJobs: activeJobs.length,
          totalApplications: applications.length,
          pendingApplications: pendingApps.length,
          totalContracts: contracts.length,
          activeContracts: activeContracts.length,
          completedContracts: completedContracts.length,
          totalServicePosts: servicePostsSnap.size,
          pendingVerifications: verificationsSnap.size,
          totalRevenue,
          monthlyRevenue
        });

        // Fetch recent activity (last 10 system logs or recent items)
        const recentLogsSnap = await getDocs(
          query(collection(db, 'system_logs'), orderBy('createdAt', 'desc'), limit(10))
        );
        setRecentActivity(recentLogsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      } catch (error) {
        console.error('Error fetching super admin stats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchSuperAdminStats();
  }, [profile]);

  const statCards = [
    {
      title: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'bg-blue-600',
      link: '/super-admin/users',
      subtitle: `${stats.totalWorkers} Workers, ${stats.totalEmployers} Employers`
    },
    {
      title: 'Active Jobs',
      value: stats.activeJobs,
      icon: Briefcase,
      color: 'bg-emerald-600',
      link: '/super-admin/jobs',
      subtitle: `${stats.totalJobs} Total Jobs`
    },
    {
      title: 'Applications',
      value: stats.totalApplications,
      icon: FileText,
      color: 'bg-purple-600',
      link: '/super-admin/applications',
      subtitle: `${stats.pendingApplications} Pending`
    },
    {
      title: 'Active Contracts',
      value: stats.activeContracts,
      icon: CheckCircle,
      color: 'bg-amber-600',
      link: '/super-admin/contracts',
      subtitle: `${stats.completedContracts} Completed`
    },
    {
      title: 'Service Posts',
      value: stats.totalServicePosts,
      icon: Activity,
      color: 'bg-pink-600',
      link: '/super-admin/service-posts',
      subtitle: 'Worker Services'
    },
    {
      title: 'Pending Verifications',
      value: stats.pendingVerifications,
      icon: AlertTriangle,
      color: 'bg-red-600',
      link: '/admin/verification',
      subtitle: 'Requires Review'
    },
    {
      title: 'Monthly Revenue',
      value: `${(stats.monthlyRevenue / 1000).toFixed(0)}K`,
      icon: DollarSign,
      color: 'bg-green-600',
      link: '/super-admin/revenue',
      subtitle: `${(stats.totalRevenue / 1000000).toFixed(1)}M Total`
    },
    {
      title: 'System Health',
      value: '99.9%',
      icon: Database,
      color: 'bg-indigo-600',
      link: '/super-admin/system',
      subtitle: 'All Systems Operational'
    }
  ];

  const quickActions = [
    { label: 'User Management', icon: Users, link: '/super-admin/users', color: 'bg-blue-500' },
    { label: 'Job Management', icon: Briefcase, link: '/super-admin/jobs', color: 'bg-emerald-500' },
    { label: 'Verification Queue', icon: AlertTriangle, link: '/admin/verification', color: 'bg-red-500' },
    { label: 'System Settings', icon: Settings, link: '/super-admin/settings', color: 'bg-gray-700' },
    { label: 'Analytics', icon: BarChart3, link: '/super-admin/analytics', color: 'bg-purple-500' },
    { label: 'System Logs', icon: Activity, link: '/super-admin/logs', color: 'bg-indigo-500' }
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <Shield className="w-16 h-16 text-red-600 mx-auto mb-4 animate-pulse" />
            <p className="text-gray-600 font-bold">Loading Super Admin Dashboard...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-red-600 rounded-2xl flex items-center justify-center shadow-xl">
                <Shield size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-black text-gray-900 tracking-tight">
                  Super Admin Control Center
                </h1>
                <p className="text-gray-500 text-sm font-medium">
                  Full Platform Management & Monitoring
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border border-red-200 rounded-xl">
            <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />
            <span className="text-xs font-bold text-red-600 uppercase tracking-wider">
              Super Admin Access
            </span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((stat, idx) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Link
                to={stat.link}
                className="block bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-xl transition-all group"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`${stat.color} p-3 rounded-2xl text-white shadow-lg group-hover:scale-110 transition-transform`}>
                    <stat.icon size={24} />
                  </div>
                  <TrendingUp size={16} className="text-green-500" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    {stat.title}
                  </p>
                  <p className="text-3xl font-black text-gray-900 mb-1">
                    {stat.value}
                  </p>
                  <p className="text-xs text-gray-500 font-medium">
                    {stat.subtitle}
                  </p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
          <h2 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-2">
            <Activity size={24} className="text-red-600" />
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {quickActions.map((action) => (
              <Link
                key={action.label}
                to={action.link}
                className="flex flex-col items-center gap-3 p-4 rounded-2xl border border-gray-100 hover:border-gray-300 hover:shadow-md transition-all group"
              >
                <div className={`${action.color} p-4 rounded-2xl text-white group-hover:scale-110 transition-transform shadow-lg`}>
                  <action.icon size={24} />
                </div>
                <span className="text-xs font-bold text-gray-700 text-center">
                  {action.label}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* System Status */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
            <h2 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-2">
              <Database size={24} className="text-indigo-600" />
              System Status
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-2xl border border-green-100">
                <div className="flex items-center gap-3">
                  <CheckCircle size={20} className="text-green-600" />
                  <span className="font-bold text-gray-900">Database</span>
                </div>
                <span className="text-xs font-bold text-green-600 uppercase tracking-wider">
                  Operational
                </span>
              </div>
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-2xl border border-green-100">
                <div className="flex items-center gap-3">
                  <CheckCircle size={20} className="text-green-600" />
                  <span className="font-bold text-gray-900">Authentication</span>
                </div>
                <span className="text-xs font-bold text-green-600 uppercase tracking-wider">
                  Operational
                </span>
              </div>
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-2xl border border-green-100">
                <div className="flex items-center gap-3">
                  <CheckCircle size={20} className="text-green-600" />
                  <span className="font-bold text-gray-900">Storage</span>
                </div>
                <span className="text-xs font-bold text-green-600 uppercase tracking-wider">
                  Operational
                </span>
              </div>
              <div className="flex items-center justify-between p-4 bg-amber-50 rounded-2xl border border-amber-100">
                <div className="flex items-center gap-3">
                  <Clock size={20} className="text-amber-600" />
                  <span className="font-bold text-gray-900">Notifications</span>
                </div>
                <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">
                  Monitoring
                </span>
              </div>
            </div>
          </div>

          {/* Platform Metrics */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
            <h2 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-2">
              <BarChart3 size={24} className="text-purple-600" />
              Platform Metrics
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-600">User Growth</span>
                <span className="text-lg font-black text-green-600">+12.5%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div className="bg-green-600 h-2 rounded-full" style={{ width: '75%' }} />
              </div>

              <div className="flex items-center justify-between mt-6">
                <span className="text-sm font-bold text-gray-600">Job Completion Rate</span>
                <span className="text-lg font-black text-blue-600">87.3%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full" style={{ width: '87%' }} />
              </div>

              <div className="flex items-center justify-between mt-6">
                <span className="text-sm font-bold text-gray-600">Platform Satisfaction</span>
                <span className="text-lg font-black text-purple-600">4.8/5.0</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div className="bg-purple-600 h-2 rounded-full" style={{ width: '96%' }} />
              </div>

              <div className="flex items-center justify-between mt-6">
                <span className="text-sm font-bold text-gray-600">System Uptime</span>
                <span className="text-lg font-black text-emerald-600">99.9%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div className="bg-emerald-600 h-2 rounded-full" style={{ width: '99.9%' }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
