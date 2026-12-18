import { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { MenuItem, StoreSettings } from '../data/restaurantData';

export interface OrderCartItem {
  item: MenuItem;
  portion: 'Half' | 'Full';
  quantity: number;
}

interface OrderDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: OrderCartItem[];
  settings: StoreSettings;
  onUpdateQty: (itemId: string, portion: 'Half' | 'Full', delta: number) => void;
  onClearCart: () => void;
  onOpenOwnerEditor: () => void;
}

export function OrderDrawer({
  isOpen,
  onClose,
  cart,
  settings,
  onUpdateQty,
  onClearCart,
  onOpenOwnerEditor,
}: OrderDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [orderType, setOrderType] = useState<'Takeaway' | 'Dine-In' | 'Delivery Inquiry'>('Takeaway');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const cleanWaNumber = settings.whatsappNumber.replace(/\D/g, '');

  let numericTotal = 0;
  let hasUnpricedItems = false;

  cart.forEach((entry) => {
    const rawPrice =
      entry.portion === 'Half' ? entry.item.priceHalf : entry.item.priceFull;
    const parsed = Number(rawPrice);
    if (rawPrice && !Number.isNaN(parsed) && parsed > 0) {
      numericTotal += parsed * entry.quantity;
    } else {
      hasUnpricedItems = true;
    }
  });

  const buildOrderMessage = () => {
    const lines = [
      `Hello *${settings.businessName || 'Rajbir Momos Center'}* (City Centre, Dhanbad)!`,
      `I would like to place an order:`,
      '',
    ];

    if (cart.length === 0) {
      lines.push('• Please share today’s momos availability and prices.');
    } else {
      cart.forEach((entry, index) => {
        const rawPrice =
          entry.portion === 'Half' ? entry.item.priceHalf : entry.item.priceFull;
        const priceLabel = rawPrice ? `₹${rawPrice}` : 'Price TBD';
        lines.push(
          `${index + 1}. ${entry.item.name} (${entry.portion}) × ${entry.quantity} — ${priceLabel}`
        );
      });
    }

    lines.push('');
    if (numericTotal > 0) {
      lines.push(
        `Estimated Total: ₹${numericTotal}${
          hasUnpricedItems ? ' (+ items with price TBD)' : ''
        }`
      );
    }
    lines.push(`Order Type: ${orderType}`);
    if (customerName.trim()) lines.push(`Name: ${customerName.trim()}`);
    if (notes.trim()) lines.push(`Note: ${notes.trim()}`);

    return lines.join('\n');
  };

  const handleSendWhatsApp = () => {
    const text = encodeURIComponent(buildOrderMessage());
    if (cleanWaNumber.length >= 10) {
      window.open(`https://wa.me/${cleanWaDigitsFormat(cleanWaNumber)}?text=${text}`, '_blank', 'noopener,noreferrer');
    }
  };

  const cleanWaDigitsFormat = (digits: string) =>
    digits.length === 10 ? `91${digits}` : digits;

  const handleCopyOrder = async () => {
    try {
      await navigator.clipboard.writeText(buildOrderMessage());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Rajbir Momos Center Order Tray"
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white text-[#141416] h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4 bg-[#0E0E10] text-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
            <h2 className="font-display font-bold text-lg">Your Order Tray</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tray"
            className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {cart.length === 0 ? (
            <div className="py-10 text-center space-y-3 border border-dashed border-neutral-300 rounded-2xl p-6">
              <ShoppingBag className="w-10 h-10 text-neutral-400 mx-auto" aria-hidden="true" />
              <p className="font-display font-semibold text-base text-[#141416]">
                Your tray is currently empty
              </p>
              <p className="text-sm text-neutral-600">
                Add momos from the menu or send a direct WhatsApp inquiry below.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
                <span>Selected Momos ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="inline-flex items-center gap-1 text-[#DC2626] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>

              {cart.map((entry) => {
                const rawPrice =
                  entry.portion === 'Half'
                    ? entry.item.priceHalf
                    : entry.item.priceFull;
                return (
                  <div
                    key={`${entry.item.id}-${entry.portion}`}
                    className="p-3.5 rounded-xl bg-[#FAF9F6] border border-neutral-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-sm text-[#141416] truncate">
                        {entry.item.name}
                      </p>
                      <p className="text-xs text-neutral-500 mt-0.5 font-mono tabular-nums">
                        {entry.portion} Plate · {rawPrice ? `₹${rawPrice}` : 'Price TBD'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${entry.item.name}`}
                        onClick={() => onUpdateQty(entry.item.id, entry.portion, -1)}
                        className="w-8 h-8 rounded-lg bg-white border border-neutral-200 hover:border-neutral-400 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono font-semibold text-sm tabular-nums">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${entry.item.name}`}
                        onClick={() => onUpdateQty(entry.item.id, entry.portion, 1)}
                        className="w-8 h-8 rounded-lg bg-white border border-neutral-200 hover:border-neutral-400 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Customer Details for WhatsApp Order */}
          <div className="space-y-3 pt-3 border-t border-neutral-200">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                Order Preference
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-100 rounded-xl">
                {(['Takeaway', 'Dine-In', 'Delivery Inquiry'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOrderType(mode)}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      orderType === mode
                        ? 'bg-[#141416] text-white'
                        : 'text-neutral-600 hover:text-[#141416]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="order-customer-name"
                className="block text-xs font-semibold text-neutral-600 mb-1"
              >
                Your Name (Optional)
              </label>
              <input
                id="order-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Rahul Kumar"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <div>
              <label
                htmlFor="order-notes"
                className="block text-xs font-semibold text-neutral-600 mb-1"
              >
                Spice / Chutney Note (Optional)
              </label>
              <input
                id="order-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Extra spicy red chutney"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#DC2626]"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-neutral-200 bg-[#FAF9F6] space-y-3">
          {cart.length > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-neutral-600">Estimated Total</span>
              <span className="font-mono font-bold text-base tabular-nums text-[#141416]">
                {numericTotal > 0
                  ? `₹${numericTotal}${hasUnpricedItems ? ' + TBD' : ''}`
                  : 'Price TBD'}
              </span>
            </div>
          )}

          {cleanWaNumber.length >= 10 ? (
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Send Order on WhatsApp</span>
            </button>
          ) : (
            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-[#FEF9C3] border border-[#FACC15] text-xs text-[#713F12]">
                WhatsApp number is not confirmed yet. Copy your order summary or
                add the shop’s WhatsApp number in Store Settings.
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyOrder}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-[#141416] text-white text-xs font-semibold cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[#FACC15]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Order</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOwnerEditor();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Set WhatsApp #</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
