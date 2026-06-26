import { db } from '../firebase';
import { collection, addDoc, query, where, getDocs, updateDoc, doc, Timestamp } from 'firebase/firestore';

export interface Shift {
  id?: string;
  openedAt: Timestamp;
  closedAt: Timestamp | null;
  cashierId: string;
  status: 'open' | 'closed';
  totalAmount?: number;
}

export const shiftService = {
  async openShift(cashierId: string): Promise<string> {
    const activeShiftQuery = query(collection(db, 'shifts'), where('status', '==', 'open'));
    const snapshot = await getDocs(activeShiftQuery);
    if (!snapshot.empty) throw new Error('Смена уже открыта');

    const docRef = await addDoc(collection(db, 'shifts'), {
      openedAt: Timestamp.now(),
      closedAt: null,
      cashierId,
      status: 'open'
    });
    return docRef.id;
  },

  async closeShift(shiftId: string, totalAmount: number) {
    await updateDoc(doc(db, 'shifts', shiftId), {
      closedAt: Timestamp.now(),
      status: 'closed',
      totalAmount
    });
  }
};
