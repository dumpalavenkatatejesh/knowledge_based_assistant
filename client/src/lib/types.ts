export type DocType = 'pdf' | 'txt' | 'md';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Doc {
  _id: string;
  name: string;
  type: DocType;
  size: number;
  pageCount?: number;
  charCount: number;
  chunkCount: number;
  uploadedAt: string;
}

export interface Conversation {
  _id: string;
  document: string;
  documentName: string;
  question: string;
  answer: string;
  sources: { index: number; excerpt: string }[];
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface Dashboard {
  totalDocuments: number;
  storageBytes: number;
  documentsByType: Partial<Record<DocType, number>>;
  totalQuestions: number;
  questionsThisWeek: number;
  averageResponseMs: number;
  recentUploads: Doc[];
  recentQuestions: Conversation[];
}
