'use client';

import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface CartProductItem {
  productId: number;
  variantId: number | null;
  sku: string;
  productName: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  imageUrl?: string | null;
}

export interface CartContextValue {
  items: CartProductItem[];
  totalItems: number;
  estimatedSubtotal: number;
  addItem: (item: Omit<CartProductItem, 'quantity'>, quantity?: number) => void;
  updateQuantity: (sku: string, quantity: number) => void;
  removeItem: (sku: string) => void;
  clearCart: () => void;
}

const CART_SESSION_KEY = 'cleanhome_customer_product_cart';

export const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartProductItem[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(CART_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartProductItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      setItems([]);
    }
  }, []);

  const persist = useCallback((next: CartProductItem[]) => {
    setItems(next);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(CART_SESSION_KEY, JSON.stringify(next));
    }
  }, []);

  const addItem = useCallback(
    (item: Omit<CartProductItem, 'quantity'>, quantity = 1) => {
      if (quantity <= 0) return;
      const idx = items.findIndex((i) => i.sku === item.sku);
      if (idx >= 0) {
        const next = [...items];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        persist(next);
      } else {
        persist([...items, { ...item, quantity }]);
      }
    },
    [items, persist],
  );

  const updateQuantity = useCallback(
    (sku: string, quantity: number) => {
      if (quantity <= 0) {
        persist(items.filter((i) => i.sku !== sku));
        return;
      }
      persist(items.map((i) => (i.sku === sku ? { ...i, quantity } : i)));
    },
    [items, persist],
  );

  const removeItem = useCallback(
    (sku: string) => {
      persist(items.filter((i) => i.sku !== sku));
    },
    [items, persist],
  );

  const clearCart = useCallback(() => {
    persist([]);
  }, [persist]);

  const totalItems = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  const estimatedSubtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems,
      estimatedSubtotal,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, totalItems, estimatedSubtotal, addItem, updateQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
