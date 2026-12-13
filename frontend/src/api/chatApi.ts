import { request } from './client';
import type { ChatResponse } from '../types/chat';
export const query = (question: string) => request<ChatResponse>('/chat/query', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({question})});
