import { useEffect, useState } from 'react';
import {
  CloudSun,
  RefreshCw,
  ThumbsDown,
  Check,
  Plus,
  Luggage,
  Shuffle,
  Sparkles,
  Droplets,
} from 'lucide-react';
import { OCCASIONS } from '../data/categories';
import { generateSubSegmentOutfit } from '../services/cloziaAI';
import StoredImage from './StoredImage';

const WMO_LABELS = {
  0: 'Clear',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Misty',
  51: 'Light drizzle',
  61: 'Light rain',
  80: 'Brief showers',
};

export default function TodayTab({
  profile,
  closet,
  looks,
  todayLookId,
  activeOccasion,
  trendSignals,
  onChangeOccasion,
  onWearLook,
  onRefreshTodayLook,
  onLogRefresh,
  onLogDislike,
  onOpenAddPiece,
  onOpenPacking,
  onRemixCreatorLook,
  onOpenAI,
  onOpenCombos,
}) {
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weather, setWeather] = useState({
    temp: 24,
    label: 'Partly cloudy',
    humidity: 54,
    live: false,
  });
  const [dislikedIds, setDislikedIds] = useState([]);
  const [justWorn, setJustWorn] = useState(false);

  // Live Open-Meteo weather for Bengaluru (12.9716, 77.5946)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=12.9716&longitude=77.5946&current=temperature_2m,relative_humidity_2m,weather_code',
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.current) return;
        setWeather({
          temp: Math.round(data.current.temperature_2m),
          label: WMO_LABELS[data.current.weather_code] || 'Pleasant',
          humidity: Math.round(data.current.relative_humidity_2m),
          live: true,
        });
      })
      .catch(() => {
        // Fallback already set cleanly with zero console error
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const today = new Date();
  const formattedWeekday = today.toLocaleDateString('en-IN', { weekday: 'long' });
  const formattedDate = today.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const featuredLook =
    looks.find((l) => l.id === todayLookId) ||
    looks.find((l) => l.occasion === activeOccasion) ||
    looks[0];

  const featuredItems = (featuredLook?.itemIds || [])
    .map((id) => closet.find((c) => c.id === id))
    .filter(Boolean);
  const displayStrip = featuredItems.length >= 3 ? featuredItems.slice(0, 3) : closet.slice(0, 3);

  const piecesCount = closet.length;
  const wornThisWeekCount = closet.filter((i) => i.wornThisWeek).length;
  const inLaundryCount = closet.filter((i) => i.status === 'In Laundry').length;

  const handleWear = () => {
    if (!featuredLook) return;
    onWearLook(featuredLook.id);
    setJustWorn(true);
    setTimeout(() => setJustWorn(false), 1800);
  };

  const handleShuffle = (isDislike = false) => {
    const currentItems = featuredItems.length ? featuredItems : displayStrip;
    if (isDislike && featuredLook) {
      setDislikedIds((prev) => [...prev, ...(featuredLook.itemIds || [])]);
      onLogDislike?.(currentItems, featuredLook.occasion || activeOccasion);
    } else if (featuredLook) {
      onLogRefresh?.(currentItems, featuredLook.occasion || activeOccasion);
    }
    const generated = generateSubSegmentOutfit({
      closet,
      profile,
      occasion: activeOccasion,
      excludeIds: isDislike ? [...dislikedIds, ...(featuredLook?.itemIds || [])] : featuredLook?.itemIds || [],
    });
    onRefreshTodayLook(generated);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Editorial Date & Weather Row */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#8A8278]">
            {formattedWeekday} · {formattedDate}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[#231F1D] mt-1">
            Good morning, {profile.name.split(' ')[0]}
          </h1>
        </div>

        <div
          className="inline-flex items-center gap-3 self-start sm:self-auto px-4 py-2.5 rounded-2xl bg-white border border-[#EAE6DF] shadow-[0_2px_10px_rgba(35,31,29,0.03)] min-w-[168px]"
          title={weather.live ? 'Live Open-Meteo feed' : 'Bengaluru forecast'}
        >
          <CloudSun className={`w-5 h-5 text-[#A98652] shrink-0 ${weatherLoading ? 'animate-pulse' : ''}`} strokeWidth={1.7} />
          {weatherLoading ? (
            <div className="space-y-1.5 flex-1">
              <div className="h-3 w-20 rounded-full bg-[#EFEAE1] animate-pulse" />
              <div className="h-2.5 w-24 rounded-full bg-[#F5F1EA] animate-pulse" />
            </div>
          ) : (
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-[#231F1D]">{weather.temp}°C</span>
                <span className="text-xs text-[#78716A]">{profile.city}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#9A9288] mt-0.5">
                <span>{weather.label}</span>
                <span>·</span>
                <Droplets className="w-3 h-3 inline" />
                <span>{weather.humidity}%</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Occasion Pills */}
      <section className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {OCCASIONS.map((occ) => {
          const active = activeOccasion === occ;
          return (
            <button
              key={occ}
              type="button"
              onClick={() => onChangeOccasion(occ)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer border ${
                active
                  ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D] shadow-xs'
                  : 'bg-white text-[#655D55] border-[#EAE6DF] hover:border-[#CFC7BB] hover:text-[#231F1D]'
              }`}
            >
              {occ}
            </button>
          );
        })}
      </section>

      {/* Featured Daily Look Card */}
      <section className="bg-white rounded-[26px] border border-[#EAE6DF] overflow-hidden shadow-[0_8px_30px_rgba(35,31,29,0.04)]">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F2EEE7]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#A98652]">
                Daily Edit · {featuredLook?.occasion || activeOccasion}
              </span>
              {featuredLook?.creator && (
                <span className="text-[10.5px] text-[#9A9288]">· {featuredLook.creator}</span>
              )}
            </div>
            <h2 className="font-editorial text-2xl sm:text-[28px] font-medium text-[#231F1D] leading-tight">
              {featuredLook?.title || 'Soft Contrast'}
            </h2>
            <p className="text-xs sm:text-sm text-[#78716A] mt-1">
              {featuredLook?.subtitle || 'Quiet neutral layers suited to today’s Bengaluru breeze.'}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={() => handleShuffle(false)}
              className="w-10 h-10 rounded-full border border-[#EAE6DF] bg-[#FBF9F5] text-[#231F1D] flex items-center justify-center hover:bg-[#F1ECE3] transition-colors cursor-pointer"
              title="Refresh Look"
              aria-label="Refresh Look"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleShuffle(true)}
              className="w-10 h-10 rounded-full border border-[#EAE6DF] bg-[#FBF9F5] text-[#78716A] flex items-center justify-center hover:text-[#C83E37] hover:border-[#E8CFCB] transition-colors cursor-pointer"
              title="Not my mood — show another"
              aria-label="Thumbs down look"
            >
              <ThumbsDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Piece Studio Flat-Lay Strip */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 p-4 sm:p-6 bg-[#FAF7F2]">
          {displayStrip.map((item, idx) => (
            <div key={`${item.id}-${idx}`} className="group flex flex-col">
              <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#F5F1EA] border border-[#EAE6DF]">
                <StoredImage
                  src={item.image}
                  variant="full"
                  bucket="private"
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/90 text-[#231F1D] border border-[#EAE6DF] backdrop-blur-xs">
                  {item.subCategory || item.category}
                </span>
              </div>
              <p className="text-[11.5px] font-medium text-[#231F1D] truncate mt-2 px-0.5">
                {item.name}
              </p>
              <p className="text-[10.5px] text-[#8E867D] truncate px-0.5">
                {item.brand} · {item.color}
              </p>
            </div>
          ))}
        </div>

        {/* CTA Footer */}
        <div className="p-4 sm:px-6 sm:py-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white border-t border-[#F2EEE7]">
          <button
            type="button"
            onClick={handleWear}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium tracking-wide hover:bg-[#3A332F] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{justWorn ? 'Logged for Today' : 'Wear this'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAI('Style me for today')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-[#EAE6DF] text-xs font-medium text-[#231F1D] hover:bg-[#FBF9F5] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#A98652]" />
            <span>Ask CLOZIA AI to tweak</span>
          </button>
        </div>
      </section>

      {/* 3-Stat Wardrobe Pulse Card */}
      <section className="bg-white rounded-[24px] border border-[#EAE6DF] grid grid-cols-3 divide-x divide-[#EFEBE3] overflow-hidden shadow-[0_4px_20px_rgba(35,31,29,0.025)]">
        <div className="py-5 px-3 text-center">
          <p className="font-editorial text-3xl sm:text-[34px] font-medium text-[#231F1D] leading-none">
            {piecesCount}
          </p>
          <p className="text-[11px] font-medium tracking-wide uppercase text-[#8A8278] mt-2">
            Pieces
          </p>
        </div>
        <div className="py-5 px-3 text-center">
          <p className="font-editorial text-3xl sm:text-[34px] font-medium text-[#231F1D] leading-none">
            {wornThisWeekCount}
          </p>
          <p className="text-[11px] font-medium tracking-wide uppercase text-[#8A8278] mt-2">
            Worn This Week
          </p>
        </div>
        <div className="py-5 px-3 text-center">
          <p className="font-editorial text-3xl sm:text-[34px] font-medium text-[#231F1D] leading-none">
            {inLaundryCount}
          </p>
          <p className="text-[11px] font-medium tracking-wide uppercase text-[#8A8278] mt-2">
            In Laundry
          </p>
        </div>
      </section>

      {/* 2026–27 Live Trend Radar */}
      {trendSignals?.colors?.length > 0 && (
        <section className="bg-white rounded-[24px] border border-[#EAE6DF] p-5 space-y-3 shadow-[0_4px_20px_rgba(35,31,29,0.025)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#A98652]">
                {trendSignals.season || '2026–27 Edit'}
              </p>
              <h3 className="font-editorial text-xl font-medium text-[#231F1D]">
                Trend Radar
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenCombos}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-[11px] font-medium hover:bg-[#3A332F] cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#E8C58E]" />
              <span>Color Combos</span>
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {[...trendSignals.colors]
              .sort((a, b) => b.momentum - a.momentum)
              .map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  onClick={onOpenCombos}
                  title={tc.note}
                  className="shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF] hover:border-[#231F1D] transition-colors cursor-pointer"
                >
                  <span
                    className="w-6 h-6 rounded-full border border-black/10 shrink-0"
                    style={{ backgroundColor: tc.hex }}
                  />
                  <div className="text-left leading-tight">
                    <p className="text-[11.5px] font-medium text-[#231F1D] whitespace-nowrap">
                      {tc.name}
                    </p>
                    <p className="text-[10px] text-[#8A8278]">{tc.momentum}% momentum</p>
                  </div>
                </button>
              ))}
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section className="space-y-3 pb-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8278] px-1">
          Quick Actions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onOpenAddPiece}
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#EAE6DF] hover:border-[#CFC7BB] hover:shadow-xs transition-all text-left cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-full bg-[#F5F1EA] text-[#231F1D] flex items-center justify-center group-hover:bg-[#231F1D] group-hover:text-[#FBF9F5] transition-colors">
              <Plus className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-[#231F1D]">Add a piece</p>
              <p className="text-[11px] text-[#8A8278]">Catalog or Quick-10</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenPacking}
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#EAE6DF] hover:border-[#CFC7BB] hover:shadow-xs transition-all text-left cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-full bg-[#F5F1EA] text-[#231F1D] flex items-center justify-center group-hover:bg-[#231F1D] group-hover:text-[#FBF9F5] transition-colors">
              <Luggage className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-[#231F1D]">Pack for a trip</p>
              <p className="text-[11px] text-[#8A8278]">Goa checklist ready</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onRemixCreatorLook}
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#EAE6DF] hover:border-[#CFC7BB] hover:shadow-xs transition-all text-left cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-full bg-[#F5F1EA] text-[#231F1D] flex items-center justify-center group-hover:bg-[#231F1D] group-hover:text-[#FBF9F5] transition-colors">
              <Shuffle className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-[#231F1D]">Remix a creator look</p>
              <p className="text-[11px] text-[#8A8278]">Explore community edits</p>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}
