"use client";

import Image from "next/image";
import Link from "next/link";
import { X, Plus, Minus, ArrowRight } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { formatPrice } from "@/lib/utils";

export function CartDrawer() {
  const { items, isOpen, closeCart, updateQuantity, removeItem, getTotalAmount } = useCart();
  const totalAmount = getTotalAmount();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={closeCart}
        className="absolute inset-0 bg-black/40 transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-xl flex flex-col">
          {/* Header */}
          <div className="p-6 border-b border-[#E8E4DD] flex items-center justify-between">
            <h2 className="text-base font-medium text-[#141414]">
              Shopping Bag ({items.reduce((sum, item) => sum + item.quantity, 0)})
            </h2>
            <button
              onClick={closeCart}
              className="p-1.5 text-[#736D66] hover:text-[#141414] rounded-md transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-6 divide-y divide-[#E8E4DD]">
            {items.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-sm text-[#736D66]">Your shopping bag is empty.</p>
                <button
                  onClick={closeCart}
                  className="mt-4 inline-block text-xs font-medium text-[#141414] underline underline-offset-4"
                >
                  Continue browsing
                </button>
              </div>
            ) : (
              items.map((item) => {
                const product = item.product;
                const imageUrl =
                  product?.thumbnail_url ||
                  product?.image_urls[0] ||
                  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80";

                return (
                  <div key={`${item.productId}-${item.size}`} className="py-4 flex gap-4">
                    <div className="relative w-20 h-24 rounded-md overflow-hidden bg-[#F4F2EE] flex-shrink-0">
                      <Image
                        src={imageUrl}
                        alt={product?.title || "Product"}
                        fill
                        className="object-cover"
                      />
                    </div>

                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between text-xs font-medium text-[#141414]">
                          <span className="line-clamp-1">{product?.title || "Garment"}</span>
                          <span>{formatPrice((product?.price || 0) * item.quantity)}</span>
                        </div>
                        <p className="text-[11px] text-[#736D66] mt-0.5">
                          Size: {item.size}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center border border-[#E8E4DD] rounded-md">
                          <button
                            onClick={() =>
                              updateQuantity(item.productId, item.size, item.quantity - 1)
                            }
                            className="p-1 text-[#736D66] hover:text-[#141414]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs text-[#141414]">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateQuantity(item.productId, item.size, item.quantity + 1)
                            }
                            className="p-1 text-[#736D66] hover:text-[#141414]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeItem(item.productId, item.size)}
                          className="text-xs text-[#736D66] hover:text-red-600 underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer & Checkout */}
          {items.length > 0 && (
            <div className="p-6 border-t border-[#E8E4DD] bg-[#FAFAF8] space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#736D66]">Subtotal</span>
                <span className="font-medium text-[#141414]">{formatPrice(totalAmount)}</span>
              </div>
              <p className="text-xs text-[#736D66]">
                Shipping and taxes calculated at checkout.
              </p>

              <Link
                href="/cart"
                onClick={closeCart}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs font-medium rounded-md transition-colors"
              >
                Proceed to Checkout
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
