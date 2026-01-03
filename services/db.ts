

import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  limit, 
  getDocs,
  setDoc,
  where,
  getDoc,
  QuerySnapshot,
  DocumentData
} from 'firebase/firestore';
import { firestore } from '../firebaseConfig';
import { 
  Visitor, VisitorStatus, OfficeState, OfficeStatus, SystemSettings, ChatMessage 
} from '../types';

// Collection References
const VISITORS_COLLECTION = 'visitors';
const OFFICES_COLLECTION = 'offices';
const CHAT_COLLECTION = 'chat';
const SETTINGS_COLLECTION = 'system';
const SETTINGS_DOC_ID = 'settings';

// Default Settings Fallback
const DEFAULT_SETTINGS: SystemSettings = {
  kioskTitle: 'أهلاً بك في كلية لومينوس الجامعية التقنية',
  kioskSubtitle: 'نظام الاستقبال الذكي',
  whatsappMessageTemplate: `مرحبًا بكم في كلية لومينوس الجامعية التقنية
أنتم الآن على أعتاب خطوة مهمة في مستقبلكم المهني
نقدّر صبركم وانتظاركم، ونعدكم بتجربة تستحق ذلك
الآن حان دوركم! ({action})
يرجى التوجه فورًا إلى مكتب رقم ({office})
للقاء المرشد المهني وبدء رحلتكم نحو التميز والنجاح`,
  offices: [
    { id: 1, employeeName: 'موظف 1' },
    { id: 2, employeeName: 'موظف 2' },
    { id: 3, employeeName: 'موظف 3' },
    { id: 4, employeeName: 'موظف 4' },
    { id: 5, employeeName: 'موظف 5' },
    { id: 6, employeeName: 'موظف 6' },
    { id: 7, employeeName: 'موظف 7' },
  ],
  broadcast: { active: false, message: '', type: 'info', timestamp: 0 }
};

export const db = {
  // --- Visitors Management ---

  getVisitors: async (): Promise<Visitor[]> => {
    const q = query(collection(firestore, VISITORS_COLLECTION), orderBy('timestamp', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as object } as Visitor));
  },

  subscribeToVisitors: (callback: (visitors: Visitor[], changes: { type: 'added' | 'modified' | 'removed', doc: Visitor }[]) => void): (() => void) => {
    // Only get visitors from the last 24 hours to keep performance high, or all if needed. 
    // For now, getting all sorted by timestamp.
    const q = query(collection(firestore, VISITORS_COLLECTION), orderBy('timestamp', 'desc'));

    return onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      const visitors = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as object } as Visitor));
      
      const changes = snapshot.docChanges().map(change => ({
        type: change.type as 'added' | 'modified' | 'removed',
        doc: { id: change.doc.id, ...change.doc.data() as object } as Visitor
      }));

      callback(visitors, changes);
    });
  },

  addVisitor: async (visitor: Omit<Visitor, 'id' | 'timestamp' | 'status'>): Promise<Visitor> => {
    const newVisitorData = {
      ...visitor,
      timestamp: Date.now(),
      status: VisitorStatus.WAITING,
    };
    
    const docRef = await addDoc(collection(firestore, VISITORS_COLLECTION), newVisitorData);
    return { id: docRef.id, ...newVisitorData } as Visitor;
  },

  updateVisitor: async (id: string, updates: Partial<Visitor>): Promise<void> => {
    const docRef = doc(firestore, VISITORS_COLLECTION, id);
    await updateDoc(docRef, updates);
  },

  deleteVisitor: async (id: string): Promise<void> => {
    const docRef = doc(firestore, VISITORS_COLLECTION, id);
    await deleteDoc(docRef);
  },

  findVisitorByPhone: async (phone: string): Promise<Visitor | undefined> => {
    // Note: Firestore requires an index for this query if combined with other orderBys, 
    // but simple where clauses usually work out of the box.
    const q = query(
      collection(firestore, VISITORS_COLLECTION), 
      where('phone', '==', phone),
      orderBy('timestamp', 'desc'),
      limit(1)
    );
    
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      return { id: doc.id, ...doc.data() as object } as Visitor;
    }
    return undefined;
  },
  
  // --- Office Management ---
  
  updateOfficeStatus: async (officeId: number, status: OfficeStatus): Promise<void> => {
    // We store office status in a separate collection where doc ID is the office ID (as string)
    const docRef = doc(firestore, OFFICES_COLLECTION, officeId.toString());
    const data: OfficeState = {
        id: officeId,
        status,
        lastUpdated: Date.now()
    };
    // Use setDoc with merge to create if not exists
    await setDoc(docRef, data, { merge: true });
  },

  subscribeToOffices: (callback: (offices: OfficeState[]) => void): (() => void) => {
    return onSnapshot(collection(firestore, OFFICES_COLLECTION), (snapshot: QuerySnapshot<DocumentData>) => {
      const offices = snapshot.docs.map(doc => doc.data() as OfficeState);
      callback(offices);
    });
  },

  // --- Chat System ---
  subscribeToChat: (callback: (messages: ChatMessage[]) => void): (() => void) => {
    const q = query(
      collection(firestore, CHAT_COLLECTION), 
      orderBy('timestamp', 'asc'), 
      limit(200)
    );

    return onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      const messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as object } as ChatMessage));
      callback(messages);
    });
  },

  sendChatMessage: async (message: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<void> => {
    const newMessage = {
      ...message,
      timestamp: Date.now()
    };
    await addDoc(collection(firestore, CHAT_COLLECTION), newMessage);
  },

  deleteChatMessage: async (id: string): Promise<void> => {
    await deleteDoc(doc(firestore, CHAT_COLLECTION, id));
  },

  updateChatMessage: async (id: string, newText: string): Promise<void> => {
    const docRef = doc(firestore, CHAT_COLLECTION, id);
    await updateDoc(docRef, { text: newText, isEdited: true });
  },

  // --- System Settings ---
  
  subscribeToSettings: (callback: (settings: SystemSettings) => void): (() => void) => {
    const docRef = doc(firestore, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
    
    return onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as SystemSettings;
        // Ensure offices array exists
        callback({ ...DEFAULT_SETTINGS, ...data, offices: data.offices || DEFAULT_SETTINGS.offices });
      } else {
        // If no settings exist yet, use defaults and create the doc
        setDoc(docRef, DEFAULT_SETTINGS).then(() => callback(DEFAULT_SETTINGS));
      }
    });
  },

  updateSettings: async (settings: SystemSettings): Promise<void> => {
    const docRef = doc(firestore, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
    await setDoc(docRef, settings, { merge: true });
  },

  // --- Storage (Placeholder as we are using base64/blobs for now mostly or not implementing full file storage yet) ---
  uploadFile: async (file: File): Promise<string> => {
    // For a real production app, use Firebase Storage. 
    // For now, to keep it simple and avoid extra config, we return a local ObjectURL 
    // or you could implement Firebase Storage logic here.
    return URL.createObjectURL(file);
  },

  clearAll: async () => {
    // Dangerous in production database! 
    // Leaving as reload for now, or implement a cloud function to wipe collections.
    window.location.reload();
  }
};
