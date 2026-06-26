import { useMutation, useQueryClient } from 'react-query';
import { doc, updateDoc, addDoc, collection, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const useUpdateDoc = (collectionName: string) => {
  const queryClient = useQueryClient();
  return useMutation(
    ({ id, data }: { id: string, data: any }) => updateDoc(doc(db, collectionName, id), data),
    {
      onSettled: () => queryClient.invalidateQueries([collectionName]),
    }
  );
};

export const useAddDoc = (collectionName: string) => {
  const queryClient = useQueryClient();
  return useMutation(
    (data: any) => addDoc(collection(db, collectionName), data),
    {
      onSettled: () => queryClient.invalidateQueries([collectionName]),
    }
  );
};

export const useDeleteDoc = (collectionName: string) => {
  const queryClient = useQueryClient();
  return useMutation(
    (id: string) => deleteDoc(doc(db, collectionName, id)),
    {
      onSettled: () => queryClient.invalidateQueries([collectionName]),
    }
  );
};
