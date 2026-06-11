import React, { useState } from 'react';
import { Bookmark, Plus, Trash2, AlertTriangle, ChevronDown, ChevronUp, X } from 'lucide-react';
import useSimulationStore from '../store/useSimulationStore';
import api from '../services/api';
import type { BoundaryPreset, BoundaryConditions } from '@shared/types';

const TEMP_DIFF_WARNING_THRESHOLD = 80;

function getMaxTempDiff(bc: BoundaryConditions): number {
  const temps = [bc.top, bc.bottom, bc.left, bc.right];
  return Math.max(...temps) - Math.min(...temps);
}

function checkStabilityRisk(bc: BoundaryConditions): boolean {
  return getMaxTempDiff(bc) > TEMP_DIFF_WARNING_THRESHOLD;
}

const TYPE_LABELS: Record<string, string> = {
  dirichlet: 'Dirichlet (定温)',
  neumann: 'Neumann (绝热)',
};

export const BoundaryPresetPanel: React.FC = () => {
  const {
    boundaryConditions,
    boundaryPresets,
    currentExperimentId,
    experiments,
    setBoundaryConditions,
    addBoundaryPreset,
    updateBoundaryPreset,
    removeBoundaryPreset,
  } = useSimulationStore();

  const [expanded, setExpanded] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [saveBcType, setSaveBcType] = useState<BoundaryConditions['type']>(boundaryConditions.type);
  const [warningPreset, setWarningPreset] = useState<BoundaryPreset | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const handleSave = async () => {
    if (!presetName.trim()) return;

    const preset: BoundaryPreset = {
      id: `bp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: presetName.trim(),
      boundaryConditions: { ...boundaryConditions, type: saveBcType },
      createdAt: Date.now(),
      lastUsedAt: null,
      refExperimentIds: [],
      lastUsedExperimentName: null,
    };

    try {
      await api.boundaryPresets.create(preset);
      addBoundaryPreset(preset);
      setPresetName('');
      setShowSaveDialog(false);
    } catch (error) {
      console.error('保存预设失败:', error);
    }
  };

  const handleApply = async (preset: BoundaryPreset) => {
    if (checkStabilityRisk(preset.boundaryConditions)) {
      setWarningPreset(preset);
      return;
    }
    applyPreset(preset);
  };

  const applyPreset = async (preset: BoundaryPreset) => {
    setWarningPreset(null);
    setApplyingId(preset.id);

    setBoundaryConditions(preset.boundaryConditions);

    const partial: Partial<BoundaryPreset> = {
      lastUsedAt: Date.now(),
    };

    if (currentExperimentId) {
      const currentExp = experiments.find((e) => e.id === currentExperimentId);
      const experimentName = currentExp?.name || '未命名实验';

      const existingIds = preset.refExperimentIds || [];
      const updatedIds = existingIds.includes(currentExperimentId)
        ? existingIds
        : [...existingIds, currentExperimentId];

      partial.refExperimentIds = updatedIds;
      partial.lastUsedExperimentName = experimentName;
    }

    try {
      await api.boundaryPresets.update(preset.id, partial);
      updateBoundaryPreset(preset.id, partial);
    } catch (error) {
      console.error('更新预设引用失败:', error);
    } finally {
      setApplyingId(null);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.boundaryPresets.delete(id);
      removeBoundaryPreset(id);
    } catch (error) {
      console.error('删除预设失败:', error);
    }
  };

  const dismissWarning = () => {
    setWarningPreset(null);
  };

  const confirmWarning = () => {
    if (warningPreset) {
      applyPreset(warningPreset);
    }
  };

  return (
    <div className="space-y-3">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between text-sm font-semibold text-slate-300 hover:text-slate-100 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Bookmark className="w-4 h-4 text-amber-400" />
          边界条件预设
        </span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {expanded && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <button
              onClick={() => { setSaveBcType(boundaryConditions.type); setShowSaveDialog(true); }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 rounded-lg text-xs font-medium transition-all border border-amber-500/30"
            >
              <Plus className="w-3.5 h-3.5" />
              保存当前为预设
            </button>
          </div>

          {showSaveDialog && (
            <div className="bg-slate-800/80 rounded-lg p-3 border border-slate-600 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">预设名称</span>
                <button
                  onClick={() => {
                    setShowSaveDialog(false);
                    setPresetName('');
                  }}
                  className="text-slate-500 hover:text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="输入预设名称..."
                className="w-full px-3 py-1.5 bg-slate-900 border border-slate-600 rounded-md text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-amber-500 placeholder:text-slate-600"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                }}
              />
              <div className="text-xs text-slate-500 space-y-0.5">
                <div className="flex justify-between">
                  <span>上: {boundaryConditions.top}°C</span>
                  <span>下: {boundaryConditions.bottom}°C</span>
                </div>
                <div className="flex justify-between">
                  <span>左: {boundaryConditions.left}°C</span>
                  <span>右: {boundaryConditions.right}°C</span>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-slate-400">边界类型</span>
                <select
                  value={saveBcType}
                  onChange={(e) => setSaveBcType(e.target.value as BoundaryConditions['type'])}
                  className="w-full px-2 py-1.5 bg-slate-900 border border-slate-600 rounded-md text-slate-100 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="dirichlet">Dirichlet (定温)</option>
                  <option value="neumann">Neumann (绝热)</option>
                </select>
              </div>
              <button
                onClick={handleSave}
                disabled={!presetName.trim()}
                className="w-full py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md text-sm font-medium transition-all"
              >
                保存
              </button>
            </div>
          )}

          {warningPreset && (
            <div className="bg-red-900/40 rounded-lg p-3 border border-red-500/50 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-medium text-red-300">稳定性风险警告</p>
                  <p className="text-xs text-red-400/90">
                    预设「{warningPreset.name}」最大温差为 {getMaxTempDiff(warningPreset.boundaryConditions)}°C，
                    超过 {TEMP_DIFF_WARNING_THRESHOLD}°C 安全阈值。大温差边界条件可能导致数值模拟不稳定或发散。
                  </p>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={dismissWarning}
                  className="px-3 py-1 text-xs text-slate-400 hover:text-slate-300 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={confirmWarning}
                  className="px-3 py-1 bg-red-500/80 hover:bg-red-500 text-white rounded text-xs font-medium transition-all"
                >
                  仍然应用
                </button>
              </div>
            </div>
          )}

          {boundaryPresets.length === 0 ? (
            <div className="text-center py-4 text-slate-500">
              <Bookmark className="w-8 h-8 mx-auto mb-1 opacity-30" />
              <p className="text-xs">暂无预设</p>
              <p className="text-xs mt-0.5">点击上方按钮保存当前边界条件</p>
            </div>
          ) : (
            <div className="space-y-2">
              {boundaryPresets.map((preset) => {
                const risk = checkStabilityRisk(preset.boundaryConditions);
                const refCount = preset.refExperimentIds?.length || 0;
                const isApplying = applyingId === preset.id;

                return (
                  <div
                    key={preset.id}
                    className="bg-slate-800/50 rounded-lg p-2.5 border border-slate-700 hover:border-amber-500/40 transition-all cursor-pointer group"
                    onClick={() => handleApply(preset)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Bookmark className="w-3 h-3 text-amber-400 shrink-0" />
                          <h5 className="text-xs font-medium text-slate-200 truncate">
                            {preset.name}
                          </h5>
                          {risk && (
                            <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />
                          )}
                        </div>
                      </div>
                      <button
                        onClick={(e) => handleDelete(preset.id, e)}
                        className="p-1 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 rounded text-red-400 transition-all shrink-0"
                        title="删除预设"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-slate-400">
                      <span>上: {preset.boundaryConditions.top}°C</span>
                      <span>下: {preset.boundaryConditions.bottom}°C</span>
                      <span>左: {preset.boundaryConditions.left}°C</span>
                      <span>右: {preset.boundaryConditions.right}°C</span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-xs px-1.5 py-0.5 bg-purple-900/40 text-purple-400 rounded">
                        {TYPE_LABELS[preset.boundaryConditions.type]}
                      </span>
                      {isApplying && (
                        <span className="text-xs text-amber-400">应用中...</span>
                      )}
                    </div>

                    {(refCount > 0 || preset.lastUsedExperimentName) && (
                      <div className="mt-1.5 pt-1.5 border-t border-slate-700/50 space-y-0.5">
                        {refCount > 0 && (
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <span>被 {refCount} 个实验引用</span>
                          </div>
                        )}
                        {preset.lastUsedExperimentName && (
                          <div className="text-xs text-slate-500 truncate">
                            最近使用: {preset.lastUsedExperimentName}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BoundaryPresetPanel;
