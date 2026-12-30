export interface ChatSessionSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
  actions?: string[];
  isError?: boolean;
}

export interface ChatSessionDetail {
  id: string;
  title: string;
  messages: ChatHistoryMessage[];
}
