import { Calendar, Shirt, Compass, ShoppingBag, User } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'today', label: 'Today', icon: Calendar },
  { id: 'closet', label: 'Closet', icon: Shirt },
  { id: 'feed', label: 'Feed', icon: Compass },
  { id: 'shop', label: 'Shop', icon: ShoppingBag },
  { id: 'you', label: 'You', icon: User },
];

export default function BottomNav({ activeTab, onChange }) {
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-30 glass-cream border-t border-[#EAE6DF]"
      aria-label="Primary navigation"
    >
      <div className="max-w-lg mx-auto px-2 h-16 grid grid-cols-5 items-center">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-all cursor-pointer ${
                active
                  ? 'text-[#231F1D]'
                  : 'text-[#8F877E] hover:text-[#231F1D]'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className={`flex items-center justify-center w-8 h-6 rounded-full transition-colors ${
                  active ? 'bg-[#231F1D] text-[#FBF9F5]' : ''
                }`}
              >
                <Icon className="w-[15px] h-[15px]" strokeWidth={active ? 2.1 : 1.75} />
              </span>
              <span
                className={`text-[10.5px] tracking-wide ${
                  active ? 'font-semibold' : 'font-medium'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
