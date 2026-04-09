import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, updateDoc, doc, serverTimestamp, query, where, getDocs, getDoc } from 'firebase/firestore';
import { Application, Profile, Job } from '../types';
import { notificationService } from './notificationService';

export const applicationService = {
  async create(applicationData: {
    jobId: string;
    workerId: string;
    employerId: string;
    message: string;
  }): Promise<string | null> {
    try {
      // Check for duplicate application
      const q = query(
        collection(db, 'applications'),
        where('jobId', '==', applicationData.jobId),
        where('workerId', '==', applicationData.workerId)
      );
      const existing = await getDocs(q);
      
      if (!existing.empty) {
        throw new Error('Already applied to this job');
      }

      // Create application
      const docRef = await addDoc(collection(db, 'applications'), {
        ...applicationData,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Fetch worker and job details for notification
      const workerSnap = await getDoc(doc(db, 'profiles', applicationData.workerId));
      const jobSnap = await getDoc(doc(db, 'jobs', applicationData.jobId));
      
      if (workerSnap.exists() && jobSnap.exists()) {
        const worker = workerSnap.data() as Profile;
        const job = jobSnap.data() as Job;
        
        // Notify employer
        await notificationService.notifyNewApplication(
          applicationData.employerId,
          worker.fullName,
          job.title,
          docRef.id
        );
      }

      return docRef.id;
    } catch (error) {
      console.error('Error creating application:', error);
      handleFirestoreError(error, OperationType.WRITE, 'applications');
      return null;
    }
  },

  async updateStatus(
    applicationId: string,
    status: Application['status'],
    workerId: string,
    jobTitle: string
  ): Promise<boolean> {
    try {
      await updateDoc(doc(db, 'applications', applicationId), {
        status,
        updatedAt: serverTimestamp()
      });

      // Notify worker
      if (status === 'accepted') {
        await notificationService.notifyApplicationAccepted(workerId, jobTitle);
      } else if (status === 'rejected') {
        await notificationService.notifyApplicationRejected(workerId, jobTitle);
      }

      return true;
    } catch (error) {
      console.error('Error updating application status:', error);
      handleFirestoreError(error, OperationType.UPDATE, `applications/${applicationId}`);
      return false;
    }
  },

  async accept(applicationId: string, workerId: string, jobTitle: string): Promise<boolean> {
    return this.updateStatus(applicationId, 'accepted', workerId, jobTitle);
  },

  async reject(applicationId: string, workerId: string, jobTitle: string): Promise<boolean> {
    return this.updateStatus(applicationId, 'rejected', workerId, jobTitle);
  },

  async withdraw(applicationId: string): Promise<boolean> {
    try {
      await updateDoc(doc(db, 'applications', applicationId), {
        status: 'withdrawn',
        updatedAt: serverTimestamp()
      });
      return true;
    } catch (error) {
      console.error('Error withdrawing application:', error);
      handleFirestoreError(error, OperationType.UPDATE, `applications/${applicationId}`);
      return false;
    }
  },

  async getByWorker(workerId: string): Promise<Application[]> {
    try {
      const q = query(
        collection(db, 'applications'),
        where('workerId', '==', workerId)
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Application));
    } catch (error) {
      console.error('Error fetching worker applications:', error);
      handleFirestoreError(error, OperationType.LIST, 'applications');
      return [];
    }
  },

  async getByEmployer(employerId: string): Promise<Application[]> {
    try {
      const q = query(
        collection(db, 'applications'),
        where('employerId', '==', employerId)
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Application));
    } catch (error) {
      console.error('Error fetching employer applications:', error);
      handleFirestoreError(error, OperationType.LIST, 'applications');
      return [];
    }
  },

  async getByJob(jobId: string): Promise<Application[]> {
    try {
      const q = query(
        collection(db, 'applications'),
        where('jobId', '==', jobId)
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Application));
    } catch (error) {
      console.error('Error fetching job applications:', error);
      handleFirestoreError(error, OperationType.LIST, 'applications');
      return [];
    }
  }
};
