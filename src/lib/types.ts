export type MemberId = 'aryan' | 'manisha' | 'ganesh';

export type AccentTheme = 'burgundy' | 'champagne' | 'forest';

export const BUDGET_LIMIT_INR = 1000;

export interface WishItem {
  title: string;
  description: string;
  price: number | null;
  imageUrl: string;
}

export interface LetterSummary {
  id: MemberId;
  name: string;
  role: string;
  initial: string;
  greeting: string;
  accentTheme: AccentTheme;
  isSealed: boolean;
  sealedAt: string | null;
  editCount: number;
  editedAt: string | null;
  filledCount: number;
  updatedAt: string;
}

export interface LetterDetail {
  id: MemberId;
  name: string;
  role: string;
  initial: string;
  greeting: string;
  accentTheme: AccentTheme;
  wishes: WishItem[];
  isSealed: boolean;
  sealedAt: string | null;
  editCount: number;
  editedAt: string | null;
  updatedAt: string;
  chosenWishIndex?: number | null;
  chosenAt?: string | null;
}

export type LetterViewMode = 'owner' | 'santa';
