import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { Shift } from '../services/shiftService';

export const useActiveShift = () => {
  const [activeShift, setActiveShift] = useState<Shift | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'shifts'), where('status', '==', 'open'));
    return onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        setActiveShift({ id: doc.id, ...doc.data() } as Shift);
      } else {
        setActiveShift(null);
      }
    }, (err) => console.error("Error in shifts listener:", err.code, err.message));
  }, []);

  return activeShift;
};
