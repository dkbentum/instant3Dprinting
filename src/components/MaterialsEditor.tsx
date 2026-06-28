import { useState } from "react";
import { Plus, Trash2, Save, Palette, Layers } from "lucide-react";

export interface ColorConfig {
  name: string;
  class: string;
}

export interface FilamentConfig {
  name: string;
}

interface MaterialsEditorProps {
  availableColors: ColorConfig[];
  availableFilaments: FilamentConfig[];
  onUpdateColors: (colors: ColorConfig[]) => void;
  onUpdateFilaments: (filaments: FilamentConfig[]) => void;
  handleSaveColors: (colors: ColorConfig[]) => Promise<void>;
  handleSaveFilaments: (filaments: FilamentConfig[]) => Promise<void>;
}

export const COLOR_PRESETS = [
  { name: "Imperial Violet", class: "bg-violet-600 border-violet-700 hover:ring-violet-300 text-violet-600" },
  { name: "Ultramarine Blue", class: "bg-blue-600 border-blue-700 hover:ring-blue-300 text-blue-600" },
  { name: "Serrated Red", class: "bg-red-500 border-red-600 hover:ring-red-200 text-red-500" },
  { name: "Toxic Green", class: "bg-emerald-500 border-emerald-600 hover:ring-emerald-200 text-emerald-500" },
  { name: "Neon Yellow", class: "bg-yellow-400 border-yellow-500 hover:ring-yellow-105 text-yellow-500" },
  { name: "Pure White", class: "bg-white border-gray-300 hover:ring-gray-100 text-gray-400" },
  { name: "Matte Black", class: "bg-neutral-900 border-black hover:ring-neutral-400 text-gray-800" },
  { name: "Rose Silk", class: "bg-rose-500 border-rose-600 hover:ring-rose-200 text-rose-500" },
  { name: "Lively Orange", class: "bg-orange-500 border-orange-600 hover:ring-orange-200 text-orange-500" },
  { name: "Teal Breeze", class: "bg-teal-500 border-teal-600 hover:ring-teal-200 text-teal-500" },
  { name: "Gunmetal Grey", class: "bg-gray-500 border-gray-650 hover:ring-gray-200 text-gray-500" },
];

export function MaterialsEditor({
  availableColors,
  availableFilaments,
  onUpdateColors,
  onUpdateFilaments,
  handleSaveColors,
  handleSaveFilaments,
}: MaterialsEditorProps) {
  // New color form state
  const [newColorName, setNewColorName] = useState("");
  const [selectedPresetClass, setSelectedPresetClass] = useState(COLOR_PRESETS[0].class);
  const [customClass, setCustomClass] = useState("");

  // New filament form state
  const [newFilamentName, setNewFilamentName] = useState("");

  const handleAddColor = () => {
    if (!newColorName.trim()) {
      alert("Please provide a name for the color swatch.");
      return;
    }
    const colorClass = customClass.trim() || selectedPresetClass;
    if (availableColors.some((c) => c.name.toLowerCase() === newColorName.trim().toLowerCase())) {
      alert("A color swatch with this name already exists.");
      return;
    }

    const updated = [...availableColors, { name: newColorName.trim(), class: colorClass }];
    onUpdateColors(updated);
    setNewColorName("");
    setCustomClass("");
  };

  const handleDeleteColor = (index: number) => {
    const updated = availableColors.filter((_, idx) => idx !== index);
    onUpdateColors(updated);
  };

  const handleAddFilament = () => {
    if (!newFilamentName.trim()) {
      alert("Please provide a name for the filament class/material.");
      return;
    }
    if (availableFilaments.some((f) => f.name.toLowerCase() === newFilamentName.trim().toLowerCase())) {
      alert("This filament material category already exists.");
      return;
    }

    const updated = [...availableFilaments, { name: newFilamentName.trim() }];
    onUpdateFilaments(updated);
    setNewFilamentName("");
  };

  const handleDeleteFilament = (index: number) => {
    const updated = availableFilaments.filter((_, idx) => idx !== index);
    onUpdateFilaments(updated);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start pt-6 font-sans">
      {/* 1. MANAGE COLORS CARD */}
      <div className="frosted-card p-6 rounded-2xl border border-white/60 shadow-xl space-y-6">
        <div className="flex items-center space-x-3 border-b border-gray-200/50 pb-3">
          <Palette className="w-5 h-5 text-violet-600" />
          <div>
            <h3 className="font-extrabold text-gray-900 text-sm tracking-tight">Set/Add Available Color Swatches</h3>
            <p className="text-[11px] text-gray-500">Configure client-selectable filaments and colors</p>
          </div>
        </div>

        {/* Local colors previews list */}
        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Currently Visible Swatches ({availableColors.length})</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
            {availableColors.map((col, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 bg-white/45 backdrop-blur-sm border border-gray-200/40 rounded-xl">
                <div className="flex items-center space-x-2.5 truncate">
                  <span className={`w-5 h-5 rounded-full border border-gray-250 shrink-0 ${col.class}`} />
                  <span className="text-xs font-bold text-gray-800 truncate" title={col.name}>{col.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteColor(idx)}
                  className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Remove color"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {availableColors.length === 0 && (
              <p className="col-span-2 py-6 text-center text-xs text-gray-400 font-medium">No color swatches registered.</p>
            )}
          </div>
        </div>

        {/* Add swatch control desk */}
        <div className="space-y-4 bg-gray-50/50 p-4 rounded-xl border border-gray-200/30">
          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Create New Swatch</h4>
          
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-gray-700">Swatch Name</label>
            <input
              type="text"
              placeholder="e.g. Silk Silver"
              value={newColorName}
              onChange={(e) => setNewColorName(e.target.value)}
              className="w-full p-2 bg-white border border-gray-300 rounded-lg text-xs font-medium input-focus"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-gray-700 block">Choose Visual Theme Accent (Style Preset)</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset, pIdx) => (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() => {
                    setSelectedPresetClass(preset.class);
                    setCustomClass("");
                  }}
                  className={`w-7 h-7 rounded-full border transition-all hover:scale-115 flex items-center justify-center ${preset.class} ${
                    selectedPresetClass === preset.class && !customClass ? "ring-2 ring-violet-500 scale-110 shadow-sm" : ""
                  }`}
                  title={`${preset.name} Preset`}
                >
                  {selectedPresetClass === preset.class && !customClass && (
                    <span className="w-1 h-1 bg-white rounded-full" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-gray-700">Custom CSS classes (Optional)</label>
            <input
              type="text"
              placeholder="e.g. bg-slate-400 border-slate-500 hover:ring-slate-200 text-slate-500"
              value={customClass}
              onChange={(e) => setCustomClass(e.target.value)}
              className="w-full p-2 bg-white border border-gray-300 rounded-lg font-mono text-[10px] input-focus"
            />
            <p className="text-[9px] text-gray-400">Specifying this will override the active swatch selection above.</p>
          </div>

          <button
            type="button"
            onClick={handleAddColor}
            className="w-full py-2 bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold text-xs rounded-lg flex items-center justify-center space-x-1.5 border border-violet-200"
          >
            <Plus className="w-4 h-4" />
            <span>Add to list</span>
          </button>
        </div>

        {/* Global Action Box */}
        <div className="pt-2 border-t border-gray-150">
          <button
            type="button"
            onClick={() => handleSaveColors(availableColors)}
            className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-2 shadow-sm transition-all"
          >
            <Save className="w-4 h-4" />
            <span>Save Color Options to Server</span>
          </button>
        </div>
      </div>

      {/* 2. MANAGE FILAMENTS CARD */}
      <div className="frosted-card p-6 rounded-2xl border border-white/60 shadow-xl space-y-6">
        <div className="flex items-center space-x-3 border-b border-gray-200/50 pb-3">
          <Layers className="w-5 h-5 text-violet-600" />
          <div>
            <h3 className="font-extrabold text-gray-900 text-sm tracking-tight">Set/Add Available Filaments & Materials</h3>
            <p className="text-[11px] text-gray-500">Configure custom FDM filaments & resin options for Quote Engine</p>
          </div>
        </div>

        {/* Local filaments list */}
        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Currently Visible Filaments ({availableFilaments.length})</label>
          <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-1">
            {availableFilaments.map((f, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 bg-white/45 backdrop-blur-sm border border-gray-200/40 rounded-xl">
                <span className="text-xs font-bold text-gray-800 truncate" title={f.name}>{f.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteFilament(idx)}
                  className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Remove material"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {availableFilaments.length === 0 && (
              <p className="py-6 text-center text-xs text-gray-400 font-medium">No filaments or materials registered.</p>
            )}
          </div>
        </div>

        {/* Add filament input desk */}
        <div className="space-y-4 bg-gray-50/50 p-4 rounded-xl border border-gray-200/30">
          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Create New Material Category</h4>
          
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-gray-700">Material Name & Specifier</label>
            <input
              type="text"
              placeholder="e.g. ASA (Weatherproof Outdoors)"
              value={newFilamentName}
              onChange={(e) => setNewFilamentName(e.target.value)}
              className="w-full p-2 bg-white border border-gray-300 rounded-lg text-xs font-medium input-focus"
            />
          </div>

          <button
            type="button"
            onClick={handleAddFilament}
            className="w-full py-2 bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold text-xs rounded-lg flex items-center justify-center space-x-1.5 border border-violet-200"
          >
            <Plus className="w-4 h-4" />
            <span>Add to list</span>
          </button>
        </div>

        {/* Global Action Box */}
        <div className="pt-2 border-t border-gray-150">
          <button
            type="button"
            onClick={() => handleSaveFilaments(availableFilaments)}
            className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-2 shadow-sm transition-all"
          >
            <Save className="w-4 h-4" />
            <span>Save Filament Options to Server</span>
          </button>
        </div>
      </div>
    </div>
  );
}
