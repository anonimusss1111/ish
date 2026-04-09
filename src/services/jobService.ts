import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, updateDoc, doc, serverTimestamp, query, where, getDocs, getDoc, deleteDoc } from 'firebase/firestore';
import { Job } from '../types';

export const jobService = {
  async create(jobData: Omit<Job, 'id' | 'createdAt' | 'updatedAt'>): Promise<string | null> {
    try {
      const docRef = await addDoc(collection(db, 'jobs'), {
        ...jobData,
        status: jobData.status || 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return docRef.id;
    } catch (error) {
      console.error('Error creating job:', error);
      handleFirestoreError(error, OperationType.WRITE, 'jobs');
      return null;
    }
  },

  async update(jobId: string, updates: Partial<Job>): Promise<boolean> {
    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        ...updates,
        updatedAt: serverTimestamp()
      });
      return true;
    } catch (error) {
      console.error('Error updating job:', error);
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
      return false;
    }
  },

  async delete(jobId: string): Promise<boolean> {
    try {
      // Soft delete by setting status to closed
      await updateDoc(doc(db, 'jobs', jobId), {
        status: 'closed',
        updatedAt: serverTimestamp()
      });
      return true;
    } catch (error) {
      console.error('Error deleting job:', error);
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
      return false;
    }
  },

  async getById(jobId: string): Promise<Job | null> {
    try {
      const docSnap = await getDoc(doc(db, 'jobs', jobId));
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Job;
      }
      return null;
    } catch (error) {
      console.error('Error fetching job:', error);
      handleFirestoreError(error, OperationType.READ, `jobs/${jobId}`);
      return null;
    }
  },

  async getByEmployer(employerId: string): Promise<Job[]> {
    try {
      const q = query(collection(db, 'jobs'), where('employerId', '==', employerId));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Job));
    } catch (error) {
      console.error('Error fetching employer jobs:', error);
      handleFirestoreError(error, OperationType.LIST, 'jobs');
      return [];
    }
  },

  async updateStatus(jobId: string, status: Job['status']): Promise<boolean> {
    return this.update(jobId, { status });
  },

  async closeJob(jobId: string): Promise<boolean> {
    return this.updateStatus(jobId, 'closed');
  },

  async markAsFilled(jobId: string): Promise<boolean> {
    return this.updateStatus(jobId, 'filled');
  },

  async markAsInProgress(jobId: string): Promise<boolean> {
    return this.updateStatus(jobId, 'in-progress');
  },

  async markAsCompleted(jobId: string): Promise<boolean> {
    return this.updateStatus(jobId, 'completed');
  }
};
