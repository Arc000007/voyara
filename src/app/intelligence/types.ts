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
