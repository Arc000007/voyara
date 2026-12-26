export type Offer = { hotel: string; room: string; total: number; url: string };
export type Answer = {
  text: string;
  mode: string;
  tools: string[];
  sources: { title: string; body: string; url: string }[];
  offers: Offer[];
  draft?: { name: string; start: string; finish: string };
  action?: { title: string; url: string };
  ms: number;
};

export type Stay = {
  arrival: string;
  departure: string;
  guests: number;
  budget: number;
};
export type Turn = {
  question: string;
  answer: Answer;
  location: string;
  stay: Stay;
  at: string;
  shareable: boolean;
};
export type Chat = { id: string; revision: number; turns: Turn[] };
export type Report = {
  suite: string;
  created: string;
  results: { name: string; pass: boolean; ms: number }[];
};
