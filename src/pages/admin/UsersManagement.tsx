import React, { useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../hooks/useAuth';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { collection, query, where, getDocs, updateDoc, doc, orderBy, limit, startAfter, QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { Profile } from '../../types';
import {
  Users,
  Search,
  MoreVertical,
  ShieldCheck,
  ShieldAlert,
  UserX,
  CheckCircle,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';
import { format } from 'date-fns';
import { uz, ru, enUS } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { performanceUtils } from '../../lib/performance';

export default function UsersManagement() {
  const { t, i18n } = useTranslation();
  const { profile: adminProfile } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [verificationFilter, setVerificationFilter] = useState<string>('all');

  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 10;

  useEffect(() => {
    fetchUsers(true);
  }, [roleFilter, verificationFilter]);

  async function fetchUsers(reset = false) {
    setLoading(true);
    try {
      const constraints: any[] = [];
      
      if (roleFilter !== 'all') constraints.push(where('role', '==', roleFilter));
      if (verificationFilter === 'verified') constraints.push(where('isVerified', '==', true));
      if (verificationFilter === 'unverified') constraints.push(where('isVerified', '==', false));

      constraints.push(orderBy('createdAt', 'desc'));

      const q = performanceUtils.createPaginatedQuery(
        'profiles',
        constraints,
        pageSize,
        reset ? undefined : (lastVisible || undefined)
      );

      const snap = await getDocs(q);
      const fetchedUsers = snap.docs.map(d => ({ uid: d.id, ...d.data() } as Profile));

      if (reset) {
        setUsers(fetchedUsers);
        setPage(1);
      } else {
        setUsers(prev => [...prev, ...fetchedUsers]);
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
      console.error('Error fetching users:', error);
      handleFirestoreError(error, OperationType.LIST, 'profiles');
      setLoading(false);
    }
  }

  async function toggleVerification(userId: string, currentStatus: boolean) {
    try {
      await updateDoc(doc(db, 'profiles', userId), {
        isVerified: !currentStatus,
        verificationStatus: !currentStatus ? 'verified' : 'none'
      });

      setUsers(prev =>
        prev.map(u =>
          u.uid === userId
            ? { ...u, isVerified: !currentStatus, verificationStatus: !currentStatus ? 'verified' : 'none' }
            : u
        )
      );
    } catch (error) {
      console.error('Error toggling verification:', error);
      handleFirestoreError(error, OperationType.WRITE, `profiles/${userId}`);
    }
  }

  async function suspendUser(userId: string) {
    try {
      await updateDoc(doc(db, 'profiles', userId), {
        status: 'suspended'
      });

      setUsers(prev => prev.filter(u => u.uid !== userId));
    } catch (error) {
      console.error('Error suspending user:', error);
      handleFirestoreError(error, OperationType.WRITE, `profiles/${userId}`);
    }
  }

  const getLocale = () => {
    if (i18n.language === 'uz') return uz;
    if (i18n.language === 'ru') return ru;
    return enUS;
  };

  const filteredUsers = users.filter(u =>
    u.fullName.toLowerCase().includes(search.toLowerCase()) ||
    (u.email?.toLowerCase().includes(search.toLowerCase())) ||
    (u.phoneNumber?.includes(search))
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight">{t('admin.users_management')}</h1>
            <p className="text-gray-600 text-sm mt-1">{t('admin.manage_platform_users')}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-4">
          <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-xl">
            <Search size={18} className="text-gray-400" />
            <input
              type="text"
              placeholder={t('admin.search_users')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent outline-none text-gray-900 placeholder-gray-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none text-sm font-medium"
            >
              <option value="all">{t('admin.all_roles')}</option>
              <option value="worker">{t('roles.worker')}</option>
              <option value="employer">{t('roles.employer')}</option>
              <option value="admin">{t('roles.admin')}</option>
            </select>

            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none text-sm font-medium"
            >
              <option value="all">{t('admin.all_users')}</option>
              <option value="verified">{t('admin.verified')}</option>
              <option value="unverified">{t('admin.unverified')}</option>
            </select>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border border-gray-200 overflow-hidden"
        >
          {loading && filteredUsers.length === 0 ? (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <Clock className="w-12 h-12 text-gray-400 mx-auto mb-3 animate-spin" />
                <p className="text-gray-600">{t('common.loading')}...</p>
              </div>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600">{t('common.no_data')}</p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">{t('admin.name')}</th>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">{t('admin.role')}</th>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">{t('admin.contact')}</th>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">{t('admin.status')}</th>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">{t('admin.joined')}</th>
                    <th className="px-6 py-4 text-right font-bold text-gray-700">{t('admin.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence>
                    {filteredUsers.map((user, idx) => (
                      <motion.tr
                        key={user.uid}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-semibold text-gray-900">{user.fullName}</p>
                            <p className="text-xs text-gray-500">{user.region}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700">
                            {t(`roles.${user.role}`)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="space-y-1 text-xs">
                            {user.email && (
                              <div className="flex items-center gap-2 text-gray-600">
                                <Mail size={14} />
                                {user.email}
                              </div>
                            )}
                            {user.phoneNumber && (
                              <div className="flex items-center gap-2 text-gray-600">
                                <Phone size={14} />
                                {user.phoneNumber}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => toggleVerification(user.uid, user.isVerified || false)}
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                              user.isVerified
                                ? 'bg-green-50 text-green-700 hover:bg-green-100'
                                : 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100'
                            }`}
                          >
                            {user.isVerified ? (
                              <>
                                <CheckCircle size={14} />
                                {t('admin.verified')}
                              </>
                            ) : (
                              <>
                                <AlertTriangle size={14} />
                                {t('admin.unverified')}
                              </>
                            )}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-xs text-gray-600">
                          {user.createdAt ? format(user.createdAt.toDate?.() || new Date(user.createdAt), 'MMM dd, yyyy', { locale: getLocale() }) : '-'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => suspendUser(user.uid)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
                          >
                            <UserX size={14} />
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}

          {hasMore && (
            <div className="p-4 border-t border-gray-200 flex items-center justify-center">
              <button
                onClick={() => fetchUsers(false)}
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
