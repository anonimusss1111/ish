import React, { useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../hooks/useAuth';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { collection, query, getDocs, updateDoc, doc, orderBy, limit, startAfter, QueryDocumentSnapshot, DocumentData, where } from 'firebase/firestore';
import { Job } from '../../types';
import {
  Briefcase,
  Search,
  MoreVertical,
  Trash2,
  Eye,
  EyeOff,
  Clock,
  MapPin,
  DollarSign,
  Filter,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';
import { format } from 'date-fns';
import { uz, ru, enUS } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { performanceUtils } from '../../lib/performance';

export default function JobsManagement() {
  const { t, i18n } = useTranslation();
  const { profile: adminProfile } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 15;

  useEffect(() => {
    fetchJobs(true);
  }, [statusFilter]);

  async function fetchJobs(reset = false) {
    setLoading(true);
    try {
      const constraints: any[] = [orderBy('createdAt', 'desc')];

      if (statusFilter !== 'all') {
        constraints.push(where('status', '==', statusFilter));
      }

      const q = performanceUtils.createPaginatedQuery(
        'jobs',
        constraints,
        pageSize,
        reset ? undefined : (lastVisible || undefined)
      );

      const snap = await getDocs(q);
      const fetchedJobs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Job));

      if (reset) {
        setJobs(fetchedJobs);
        setPage(1);
      } else {
        setJobs(prev => [...prev, ...fetchedJobs]);
        setPage(prev => prev + 1);
      }

      if (snap.docs.length > 0) {
        setLastVisible(snap.docs[snap.docs.length - 1]);
        setHasMore(snap.docs.length === pageSize);
      } else {
        setHasMore(false);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error fetching jobs:', error);
      handleFirestoreError(error, OperationType.LIST, 'jobs');
      setLoading(false);
    }
  }

  async function updateJobStatus(jobId: string, newStatus: string) {
    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        status: newStatus
      });

      setJobs(prev =>
        prev.map(j =>
          j.id === jobId ? { ...j, status: newStatus as any } : j
        )
      );
    } catch (error) {
      console.error('Error updating job status:', error);
      handleFirestoreError(error, OperationType.WRITE, `jobs/${jobId}`);
    }
  }

  async function deleteJob(jobId: string) {
    if (!confirm(t('admin.confirm_delete'))) return;

    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        status: 'closed'
      });

      setJobs(prev => prev.filter(j => j.id !== jobId));
    } catch (error) {
      console.error('Error deleting job:', error);
      handleFirestoreError(error, OperationType.WRITE, `jobs/${jobId}`);
    }
  }

  const getLocale = () => {
    if (i18n.language === 'uz') return uz;
    if (i18n.language === 'ru') return ru;
    return enUS;
  };

  const filteredJobs = jobs.filter(j =>
    j.title.toLowerCase().includes(search.toLowerCase()) ||
    j.description?.toLowerCase().includes(search.toLowerCase())
  );

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      'open': 'bg-green-50 text-green-700',
      'filled': 'bg-blue-50 text-blue-700',
      'in-progress': 'bg-purple-50 text-purple-700',
      'completed': 'bg-gray-50 text-gray-700',
      'closed': 'bg-red-50 text-red-700'
    };
    return colors[status] || 'bg-gray-50 text-gray-700';
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">{t('admin.jobs_management')}</h1>
          <p className="text-gray-600 text-sm mt-1">{t('admin.manage_job_listings')}</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-4">
          <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-xl">
            <Search size={18} className="text-gray-400" />
            <input
              type="text"
              placeholder={t('admin.search_jobs')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent outline-none text-gray-900 placeholder-gray-400"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none text-sm font-medium"
          >
            <option value="all">{t('admin.all_statuses')}</option>
            <option value="open">{t('jobs.status_open')}</option>
            <option value="filled">{t('jobs.status_filled')}</option>
            <option value="in-progress">{t('jobs.status_in_progress')}</option>
            <option value="completed">{t('jobs.status_completed')}</option>
            <option value="closed">{t('jobs.status_closed')}</option>
          </select>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          {loading && filteredJobs.length === 0 ? (
            <div className="flex items-center justify-center h-96 bg-white rounded-2xl border border-gray-200">
              <div className="text-center">
                <Clock className="w-12 h-12 text-gray-400 mx-auto mb-3 animate-spin" />
                <p className="text-gray-600">{t('common.loading')}...</p>
              </div>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="flex items-center justify-center h-96 bg-white rounded-2xl border border-gray-200">
              <div className="text-center">
                <Briefcase className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600">{t('common.no_data')}</p>
              </div>
            </div>
          ) : (
            <AnimatePresence>
              {filteredJobs.map((job) => (
                <motion.div
                  key={job.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="bg-white rounded-2xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-gray-900 mb-2">{job.title}</h3>
                      <div className="flex flex-wrap gap-3 text-sm text-gray-600 mb-3">
                        <div className="flex items-center gap-1">
                          <MapPin size={14} />
                          {job.region}
                        </div>
                        <div className="flex items-center gap-1">
                          <DollarSign size={14} />
                          {job.price.toLocaleString()} {t('common.currency')}
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock size={14} />
                          {job.createdAt ? format(job.createdAt.toDate?.() || new Date(job.createdAt), 'MMM dd, yyyy', { locale: getLocale() }) : '-'}
                        </div>
                      </div>
                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(job.status)}`}>
                        {t(`jobs.status_${job.status}`)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={job.status}
                        onChange={(e) => updateJobStatus(job.id, e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium outline-none"
                      >
                        <option value="open">{t('jobs.status_open')}</option>
                        <option value="filled">{t('jobs.status_filled')}</option>
                        <option value="in-progress">{t('jobs.status_in_progress')}</option>
                        <option value="completed">{t('jobs.status_completed')}</option>
                        <option value="closed">{t('jobs.status_closed')}</option>
                      </select>
                      <button
                        onClick={() => deleteJob(job.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}

          {hasMore && (
            <div className="flex items-center justify-center p-4">
              <button
                onClick={() => fetchJobs(false)}
                disabled={loading}
                className="px-6 py-2 bg-blue-500 text-white rounded-xl font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50"
              >
                {loading ? t('common.loading') : t('admin.load_more')}
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </DashboardLayout>
  );
}
