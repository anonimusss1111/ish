import React from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { Profile } from '../types';
import { motion } from 'motion/react';
import { TrendingUp, Users, MapPin, BarChart2, ArrowLeft } from 'lucide-react';
import Layout from '../components/Layout';
import { DISTRICTS } from '../constants/locations';
import { getDistrictKey } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

interface DistrictStat {
  id: string;
  region: string;
  workerCount: number;
}

export default function StatisticsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [stats, setStats] = React.useState<DistrictStat[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const fetchDistrictStats = async () => {
      try {
        const profilesQuery = query(
          collection(db, 'profiles'),
          where('role', '==', 'worker'),
          where('region', '==', 'Samarqand viloyati')
        );
        
        const profilesSnapshot = await getDocs(profilesQuery);
        const profiles = profilesSnapshot.docs.map(doc => doc.data() as Profile);
        
        const districtCounts: Record<string, number> = {};
        profiles.forEach(profile => {
          const district = profile.district || 'Unknown';
          districtCounts[district] = (districtCounts[district] || 0) + 1;
        });
        
        const districtStats: DistrictStat[] = DISTRICTS["Samarqand viloyati"].map((district, idx) => ({
          id: idx.toString(),
          region: district,
          workerCount: districtCounts[district] || 0
        }));
        
        districtStats.sort((a, b) => b.workerCount - a.workerCount);
        
        setStats(districtStats);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching district statistics:', error);
        setLoading(false);
      }
    };

    fetchDistrictStats();
  }, []);

  const totalEmployed = stats.reduce((acc, curr) => acc + curr.workerCount, 0);

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 px-4 py-2 bg-card hover:bg-secondary border border-border rounded-2xl text-foreground font-bold transition-all"
        >
          <ArrowLeft size={18} />
          {t('common.back')}
        </button>

        <div className="text-center mb-16">
          <h1 className="text-4xl font-black text-foreground mb-4 tracking-tight">{t('stats.title')}</h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('stats.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          <div className="bg-card dark:bg-slate-800 p-8 rounded-[40px] border border-border shadow-xl text-center">
            <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/30 rounded-3xl flex items-center justify-center text-blue-600 dark:text-blue-400 mx-auto mb-6">
              <Users size={32} />
            </div>
            <div className="text-4xl font-black text-foreground mb-2">{totalEmployed.toLocaleString()}</div>
            <div className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('stats.total_employed')}</div>
          </div>
          <div className="bg-card dark:bg-slate-800 p-8 rounded-[40px] border border-border shadow-xl text-center">
            <div className="w-16 h-16 bg-green-500/10 dark:bg-green-900/30 rounded-3xl flex items-center justify-center text-green-600 dark:text-green-400 mx-auto mb-6">
              <TrendingUp size={32} />
            </div>
            <div className="text-4xl font-black text-foreground mb-2">85%</div>
            <div className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('stats.monthly_growth')}</div>
          </div>
          <div className="bg-card dark:bg-slate-800 p-8 rounded-[40px] border border-border shadow-xl text-center">
            <div className="w-16 h-16 bg-purple-500/10 dark:bg-purple-900/30 rounded-3xl flex items-center justify-center text-purple-600 dark:text-purple-400 mx-auto mb-6">
              <MapPin size={32} />
            </div>
            <div className="text-4xl font-black text-foreground mb-2">{DISTRICTS["Samarqand viloyati"].length}</div>
            <div className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('stats.covered_districts')}</div>
          </div>
        </div>

        <div className="bg-card dark:bg-slate-800 rounded-[40px] border border-border shadow-2xl overflow-hidden">
          <div className="px-8 py-6 border-b border-border flex items-center justify-between">
            <h3 className="text-xl font-black text-foreground tracking-tight flex items-center">
              <BarChart2 size={24} className="mr-2 text-blue-600 dark:text-blue-400" /> {t('stats.by_district')}
            </h3>
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{t('stats.regional_indicators')}</div>
          </div>
          <div className="p-8">
            <div className="space-y-6">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="flex justify-between items-center mb-2">
                      <div className="h-4 bg-secondary rounded w-32"></div>
                      <div className="h-4 bg-secondary rounded w-20"></div>
                    </div>
                    <div className="w-full bg-secondary h-3 rounded-full"></div>
                  </div>
                ))
              ) : stats.length > 0 ? (
                stats.map((stat, idx) => (
                  <div key={stat.id}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-bold text-foreground">{t(`districts.${getDistrictKey(stat.region)}`, { defaultValue: stat.region })}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-muted-foreground">{stat.workerCount} {t('stats.workers').toLowerCase()}</span>
                        <span className="text-sm font-black text-blue-600 dark:text-blue-400">{t('stats.people_count', { count: stat.workerCount })}</span>
                      </div>
                    </div>
                    <div className="w-full bg-secondary dark:bg-slate-700 h-3 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: stats[0].workerCount > 0 ? `${(stat.workerCount / stats[0].workerCount) * 100}%` : '0%' }}
                        transition={{ duration: 1, delay: idx * 0.1 }}
                        className="bg-blue-500 dark:bg-blue-400 h-full rounded-full"
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>{t('common.no_data')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
