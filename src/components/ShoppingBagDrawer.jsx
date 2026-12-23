import { useState } from 'react';
import { X, Plus, Minus, ShoppingBag, Check } from 'lucide-react';
import StoredImage from './StoredImage';

export default function ShoppingBagDrawer({ isOpen, onClose, bag, onUpdateQty, onCheckout }) {
  const [autoAdd, setAutoAdd] = useState(true);

  if (!isOpen) return null;

  const subtotal = bag.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/40 backdrop-blur-xs flex justify-end">
      <div
        className="w-full max-w-md h-full bg-[#FBF9F5] border-l border-[#EAE6DF] shadow-2xl flex flex-col animate-slide-left"
        role="dialog"
        aria-label="Shopping Bag"
      >
        <div className="px-5 py-4 bg-white border-b border-[#EAE6DF] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#231F1D]" />
            <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
              Shopping Bag ({bag.reduce((s, b) => s + b.qty, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F1EA] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {bag.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-9 h-9 text-[#CEC7BC] mb-3" />
              <p className="font-editorial text-xl text-[#231F1D]">Your bag is empty</p>
              <p className="text-xs text-[#78716A] mt-1 max-w-xs">
                Explore verified storefronts in Shop or ask CLOZIA AI to find gaps in your capsule.
              </p>
            </div>
          ) : (
            bag.map((item) => (
              <div
                key={item.key}
                className="flex gap-3 p-3 rounded-2xl bg-white border border-[#EAE6DF]"
              >
                <StoredImage
                  src={item.image}
                  variant="thumb"
                  bucket="public"
                  alt={item.name}
                  className="w-16 h-20 rounded-xl object-cover bg-[#F5F1EA] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[10.5px] uppercase tracking-wider text-[#8A8278] font-medium">
                    {item.brand} · Size {item.size}
                  </p>
                  <h3 className="text-xs font-medium text-[#231F1D] truncate mt-0.5">
                    {item.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#231F1D] mt-1">
                    ₹{(item.price * item.qty).toLocaleString('en-IN')}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.key, -1)}
                      className="w-6 h-6 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-medium w-4 text-center">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.key, 1)}
                      className="w-6 h-6 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {bag.length > 0 && (
          <div className="p-5 bg-white border-t border-[#EAE6DF] space-y-3">
            <label className="flex items-center gap-2.5 text-xs text-[#544C45] cursor-pointer select-none">
              <span
                onClick={() => setAutoAdd((v) => !v)}
                className={`w-4 h-4 rounded flex items-center justify-center border ${
                  autoAdd ? 'bg-[#231F1D] border-[#231F1D] text-[#FBF9F5]' : 'border-[#CFC7BB]'
                }`}
              >
                {autoAdd && <Check className="w-3 h-3" />}
              </span>
              <span>Auto-add purchased items into My Closet</span>
            </label>

            <div className="flex items-center justify-between text-sm">
              <span className="text-[#78716A]">Subtotal</span>
              <span className="font-semibold text-[#231F1D]">
                ₹{subtotal.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                onCheckout(autoAdd);
                onClose();
              }}
              className="w-full py-3 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium tracking-wide hover:bg-[#3A332F] cursor-pointer"
            >
              Complete Order · ₹{subtotal.toLocaleString('en-IN')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
