
export enum VisitType {
  FIRST = 'الزيارة الأولى',
  SECOND = 'الزيارة الثانية',
}

export enum ProgramType {
  BACHELOR = 'البكالوريوس',
  BRITISH_DIPLOMA = 'الدبلوم البريطاني',
  LOCAL_DIPLOMA = 'الدبلوم المحلي',
  TRAINING_DIPLOMA = 'الدبلوم التدريبي',
  NOT_DECIDED = 'لم أحدد بعد',
}

export enum VisitorStatus {
  WAITING = 'في الانتظار',
  CALLED = 'تم الاستدعاء',
  COMPLETED = 'منجز',
}

export enum StudentStatus {
  REGISTERED = 'سجل',
  INITIAL_INQUIRY = 'استفسار اولي',
  INTERESTED_FOLLOW_UP = 'مهتم ويحتاج متابعة',
  NOT_INTERESTED = 'غير مهتم',
}

export interface Visitor {
  id: string;
  name: string;
  phone: string;
  visitType: VisitType;
  officeNumber?: number | null; // For 2nd visit or after assignment
  contactedCallCenter?: boolean;
  program?: ProgramType;
  studentStatus?: StudentStatus; // New field
  timestamp: number; // Date.now()
  status: VisitorStatus;
  calledAt?: number;
  completedAt?: number; // New field for service duration tracking
}

export interface KioskState {
  step: number;
  data: Partial<Visitor>;
}

// Analytics Types
export interface DailyStats {
  total: number;
  waiting: number;
  called: number;
}

// --- Office Management Types ---
export enum OfficeStatus {
  AVAILABLE = 'AVAILABLE',
  BUSY = 'BUSY',
  BREAK = 'BREAK',
  OFFLINE = 'OFFLINE'
}

export interface OfficeState {
  id: number;
  status: OfficeStatus;
  lastUpdated: number;
}

export interface MessageTemplate {
  id: string;
  title: string;
  content: string;
}

// --- Chat Types ---
export interface ChatMessage {
  id: string;
  text: string;
  sender: string;
  senderName: string;
  recipient: string; // 'all' | 'admin' | 'office-X'
  timestamp: number;
  isEdited?: boolean; // New field
}

// --- System Settings ---
export interface OfficeConfig {
  id: number;
  employeeName: string;
}

export type BroadcastType = 'info' | 'warning' | 'critical';

export interface BroadcastMessage {
  active: boolean;
  message: string;
  type: BroadcastType;
  timestamp: number;
}

export interface SystemSettings {
  kioskTitle: string;
  kioskSubtitle: string;
  whatsappMessageTemplate: string;
  offices?: OfficeConfig[]; // Dynamic offices list
  broadcast?: BroadcastMessage;
}
