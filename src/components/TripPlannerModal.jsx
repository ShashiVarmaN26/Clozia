import { useState } from 'react';
import { X, Sparkles, Loader2, CloudSun } from 'lucide-react';
import {
  ACTIVITY_TAGS,
  TRAVEL_STYLES,
  buildSmartTripPlan,
  fetchDestinationWeather,
} from '../services/tripPlanner';

export default function TripPlannerModal({ isOpen, onClose, closet, profile, onCreateTrip }) {
  const [destination, setDestination] = useState('Goa');
  const [startDate, setStartDate] = useState('2026-12-26');
  const [endDate, setEndDate] = useState('2026-12-29');
  const [travelStyle, setTravelStyle] = useState('Light Carry-On');
  const [activities, setActivities] = useState(['Beaches', 'Cafes', 'Nightlife']);
  const [generating, setGenerating] = useState(false);

  if (!isOpen) return null;

  const toggleActivity = (tag) => {
    setActivities((prev) =>
      prev.includes(tag) ? (prev.length > 1 ? prev.filter((t) => t !== tag) : prev) : [...prev, tag]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!destination.trim()) return;
    setGenerating(true);
    try {
      const weather = await fetchDestinationWeather(destination.trim());
      const trip = buildSmartTripPlan({
        destination: destination.trim(),
        startDate,
        endDate,
        travelStyle,
        activities,
        weather,
        closet,
        profile,
      });
      onCreateTrip(trip);
      onClose();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-[#FBF9F5] rounded-t-[28px] sm:rounded-[28px] border border-[#EAE6DF] shadow-2xl overflow-hidden flex flex-col animate-slide-up"
        role="dialog"
        aria-label="New Trip Planner Wizard"
      >
        <div className="px-5 py-4 bg-white border-b border-[#EAE6DF] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
              AI Trip Planner
            </h2>
            <p className="text-[11px] text-[#8A8278]">
              Matches Clean closet outfits to live weather & activity tags.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F1EA] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <label className="block text-xs text-[#78716A]">
            Destination
            <input
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Goa, Jaipur, Udaipur, Manali"
              className="mt-1 w-full px-4 py-2.5 rounded-2xl bg-white border border-[#EAE6DF] text-sm text-[#231F1D] focus:outline-none focus:border-[#231F1D]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-[#78716A]">
              Start Date
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full px-3.5 py-2 rounded-2xl bg-white border border-[#EAE6DF] text-xs text-[#231F1D]"
              />
            </label>
            <label className="text-xs text-[#78716A]">
              End Date
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full px-3.5 py-2 rounded-2xl bg-white border border-[#EAE6DF] text-xs text-[#231F1D]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
              Travel Style
            </span>
            <div className="grid grid-cols-3 gap-2">
              {TRAVEL_STYLES.map((ts) => (
                <button
                  key={ts.id}
                  type="button"
                  onClick={() => setTravelStyle(ts.id)}
                  className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    travelStyle === ts.id
                      ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                      : 'bg-white text-[#231F1D] border-[#EAE6DF]'
                  }`}
                >
                  <p className="text-[11px] font-medium leading-tight">{ts.label}</p>
                  <p
                    className={`text-[9.5px] mt-1 leading-tight ${
                      travelStyle === ts.id ? 'text-[#D4CEC5]' : 'text-[#8A8278]'
                    }`}
                  >
                    {ts.note}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
              Activity Tags (Select all that apply)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ACTIVITY_TAGS.map((tag) => {
                const active = activities.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleActivity(tag)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                        : 'bg-white text-[#5C544C] border-[#EAE6DF] hover:border-[#CFC7BB]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF] text-[11px] text-[#6A635C]">
            <CloudSun className="w-4 h-4 text-[#A98652] shrink-0" />
            <span>
              Auto-fetches live <strong>Open-Meteo</strong> weather for {destination || 'your trip'} with a seasonal fallback offline.
            </span>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] disabled:opacity-60 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Building smart packing plan...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#E8C58E]" />
                <span>Generate Trip & Outfits</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
