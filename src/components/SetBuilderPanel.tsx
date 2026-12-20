import { RefreshCw, Layers, Shuffle, Lock } from 'lucide-react';
import { buildAutoRecommendedSets } from '../data/sa20Catalog';
import {
  CATEGORY_LETTERS,
  type CurrencyUnit,
  type PlayerCategory,
  type SetAllocationMode,
  type SetConfig,
  type SetDefinition,
  type SetGroupingStrategy,
} from '../types/cricket';

interface SetBuilderPanelProps {
  totalPlayers: number;
  value: SetConfig;
  currencyUnit: CurrencyUnit;
  onChange: (next: SetConfig) => void;
  compact?: boolean;
}

export function SetBuilderPanel({
  totalPlayers,
  value,
  currencyUnit,
  onChange,
  compact = false,
}: SetBuilderPanelProps) {
  const activeLetters = CATEGORY_LETTERS.slice(0, Math.max(2, Math.min(5, value.categoryCount)));

  const recommendSets = (partial?: Partial<SetConfig>) => {
    const merged: SetConfig = {
      ...value,
      ...partial,
    };
    const sets = buildAutoRecommendedSets(totalPlayers, {
      groupingStrategy: merged.groupingStrategy,
      allocationMode: merged.allocationMode,
      categoryCount: merged.categoryCount,
      setSize: merged.setSize,
      predefinedSetCount: merged.predefinedSetCount,
      categoryMinBids: merged.categoryMinBids,
    });
    onChange({ ...merged, sets });
  };

  const updateSetItem = (index: number, patch: Partial<SetDefinition>) => {
    const nextSets = value.sets.map((s, idx) => (idx === index ? { ...s, ...patch } : s));
    onChange({ ...value, sets: nextSets });
  };

  const currentSets =
    value.sets.length > 0
      ? value.sets
      : buildAutoRecommendedSets(totalPlayers, {
          groupingStrategy: value.groupingStrategy,
          allocationMode: value.allocationMode,
          categoryCount: value.categoryCount,
          setSize: value.setSize,
          predefinedSetCount: value.predefinedSetCount,
          categoryMinBids: value.categoryMinBids,
        });

  const predefinedCount = currentSets.filter((s) => s.type === 'predefined').length;
  const randomCount = currentSets.filter((s) => s.type === 'random').length;

  return (
    <div className="bg-white border border-[#DCE0DA]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#DCE0DA] bg-[#F6F7F5] flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0F6A46] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            Sets & Categories Blueprint
          </div>
          <div className="text-xs text-[#5B655F] mt-0.5 tabular-nums">
            {totalPlayers} players → {currentSets.length} sets ({predefinedCount} pre-designed
            {randomCount > 0 ? `, ${randomCount} random from remaining pool` : ''})
          </div>
        </div>
        <button
          type="button"
          onClick={() => recommendSets()}
          className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-[#111A16] text-white hover:bg-[#0F6A46] transition-colors inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3 h-3" />
          Auto-Recommend
        </button>
      </div>

      {/* Controls */}
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F] mb-1.5">
              Set Breakdown Strategy
            </label>
            <div className="grid grid-cols-3 border border-[#DCE0DA] divide-x divide-[#DCE0DA]">
              {(
                [
                  { id: 'quality', label: 'A, B, C, D...' },
                  { id: 'role', label: 'By Role' },
                  { id: 'marquee', label: 'Marquee' },
                ] as Array<{ id: SetGroupingStrategy; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => recommendSets({ groupingStrategy: opt.id })}
                  className={`py-2 px-1.5 text-[11px] font-bold uppercase tracking-wide transition-colors ${
                    value.groupingStrategy === opt.id
                      ? 'bg-[#0F6A46] text-white'
                      : 'bg-white text-[#5B655F] hover:bg-[#F6F7F5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F] mb-1.5">
              Set Design Mode
            </label>
            <div className="grid grid-cols-2 border border-[#DCE0DA] divide-x divide-[#DCE0DA]">
              {(
                [
                  { id: 'all_predefined', label: 'All Pre-Designed' },
                  { id: 'hybrid', label: 'Pre-Set + Random' },
                ] as Array<{ id: SetAllocationMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => recommendSets({ allocationMode: opt.id })}
                  className={`py-2 px-2 text-[11px] font-bold uppercase tracking-wide transition-colors ${
                    value.allocationMode === opt.id
                      ? 'bg-[#111A16] text-white'
                      : 'bg-white text-[#5B655F] hover:bg-[#F6F7F5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Numeric params */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F] mb-1">
              Categories (2–5)
            </label>
            <select
              value={value.categoryCount}
              onChange={(e) => recommendSets({ categoryCount: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
            >
              {[2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} ({CATEGORY_LETTERS.slice(0, n).join(', ')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F] mb-1">
              Target Set Size
            </label>
            <input
              type="number"
              min={4}
              max={30}
              value={value.setSize}
              onChange={(e) =>
                recommendSets({
                  setSize: Math.min(60, Math.max(2, Number(e.target.value) || 10)),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
            />
          </div>
          {value.allocationMode === 'hybrid' && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F] mb-1">
                Pre-Defined Sets
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, currentSets.length - 1)}
                value={value.predefinedSetCount}
                onChange={(e) =>
                  recommendSets({
                    predefinedSetCount: Math.min(40, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
              />
            </div>
          )}
        </div>

        {/* Category Min Bids */}
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F] mb-1.5">
            Minimum Bid per Category ({currencyUnit})
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {activeLetters.map((cat) => (
              <div key={cat} className="border border-[#DCE0DA] bg-[#F6F7F5] px-2.5 py-1.5">
                <div className="text-[10px] font-bold uppercase text-[#5B655F]">Cat {cat}</div>
                <input
                  type="number"
                  min={0}
                  step={currencyUnit === 'pts' ? 25 : 0.25}
                  value={value.categoryMinBids[cat] ?? 50}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      categoryMinBids: {
                        ...value.categoryMinBids,
                        [cat]: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full mt-0.5 bg-white border border-[#DCE0DA] px-1.5 py-1 text-xs font-mono font-bold tabular-nums text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Recommended Sets Preview */}
        <div className={`border border-[#DCE0DA] overflow-x-auto overflow-y-auto ${compact ? 'max-h-48' : 'max-h-72'}`}>
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#F6F7F5] border-b border-[#DCE0DA]">
              <tr className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F]">
                <th className="px-3 py-1.5">#</th>
                <th className="px-2 py-1.5">Set Name</th>
                <th className="px-2 py-1.5">Cat</th>
                <th className="px-2 py-1.5">Pool Type</th>
                <th className="px-3 py-1.5 text-right">Players</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFEA] text-xs">
              {currentSets.map((s, idx) => (
                <tr key={s.id} className="hover:bg-[#F6F7F5]/60">
                  <td className="px-3 py-1.5 font-mono text-[#7A847E] tabular-nums">{s.setOrder}</td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={s.name}
                      onChange={(e) => updateSetItem(idx, { name: e.target.value })}
                      className="w-full min-w-[130px] bg-transparent border-b border-transparent focus:border-[#0F6A46] focus:outline-none font-semibold text-[#161B18]"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <select
                      value={s.category}
                      onChange={(e) =>
                        updateSetItem(idx, { category: e.target.value as PlayerCategory })
                      }
                      className="bg-white border border-[#DCE0DA] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#161B18]"
                    >
                      {activeLetters.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateSetItem(idx, {
                          type: s.type === 'predefined' ? 'random' : 'predefined',
                        })
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                        s.type === 'predefined'
                          ? 'bg-[#F0F4F1] text-[#0F6A46] border-[#C9DBD0]'
                          : 'bg-[#FAF5E8] text-[#8E6518] border-[#E5D3A6]'
                      }`}
                    >
                      {s.type === 'predefined' ? (
                        <>
                          <Lock className="w-2.5 h-2.5" /> Pre-Set
                        </>
                      ) : (
                        <>
                          <Shuffle className="w-2.5 h-2.5" /> Random
                        </>
                      )}
                    </button>
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums font-semibold text-[#161B18]">
                    {s.playerCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
