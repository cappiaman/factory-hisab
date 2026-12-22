import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calculator, Layers, Pencil, Plus, Trash2, TrendingUp, Upload } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { getItemRemainingStock, getPlannedStandardUnitCost } from '@/lib/calculations';
import { formatINR, formatQty, generateId } from '@/lib/format';
import type { BOMLine, ItemGroup, ProductDefaultFee, ProductTemplate, UnitType } from '@/types/erp';
import { Badge, Button, Card, PageHeader, SheetModal } from '@/components/ui/Atelier';

const DEFAULT_CATEGORIES = ['Tracksuits', 'Uniforms', 'T-Shirts', 'Caps', 'Custom'];
const NEW_CATEGORY_VALUE = '__new_category__';

interface EditableFee {
  id: string;
  operation: string;
  quotedStr: string;
  finalStr: string;
}

export const ProductsPage: React.FC = () => {
  const {
    state,
    addProductTemplate,
    updateProductTemplate,
    deleteProductTemplate,
    addInventoryItem,
    updateInventoryItemRate,
    pushToast,
  } = useERP();

  const inventoryMap = useMemo(
    () => new Map(state.inventory.map((i) => [i.id, i])),
    [state.inventory]
  );

  const fabricItems = useMemo(
    () => state.inventory.filter((i) => i.group === 'fabric'),
    [state.inventory]
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const p of state.products) {
      if (p.line && p.line.trim()) set.add(p.line.trim());
    }
    return Array.from(set);
  }, [state.products]);

  // Modal state (shared for Add & Edit)
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [designName, setDesignName] = useState('');
  const [designNotes, setDesignNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [line, setLine] = useState('Custom');
  const [customCategory, setCustomCategory] = useState('');
  const [unitLabel, setUnitLabel] = useState<'set' | 'pc'>('pc');
  const [gender, setGender] = useState<NonNullable<ProductTemplate['gender']>>('Unisex');
  const [sizingMode, setSizingMode] = useState<NonNullable<ProductTemplate['sizingMode']>>('standard');
  const [sizeChartUnit, setSizeChartUnit] = useState<'cm' | 'in'>('in');
  const [sizeChartMetrics, setSizeChartMetrics] = useState<string[]>(['Chest', 'Length', 'Shoulder']);
  const [newMetricName, setNewMetricName] = useState('');
  const [sizeChart, setSizeChart] = useState<Record<string, Record<string, string>>>({});
  const [viewChartProd, setViewChartProd] = useState<ProductTemplate | null>(null);
  const [saleRateStr, setSaleRateStr] = useState('');

  // Primary cloth + use case + editable rate
  const [primaryClothId, setPrimaryClothId] = useState('');
  const [clothQtyStr, setClothQtyStr] = useState('1');
  const [clothRateStr, setClothRateStr] = useState('');
  const [clothUseCase, setClothUseCase] = useState('');

  // Inline "Create New Primary Cloth" state
  const [showNewCloth, setShowNewCloth] = useState(false);
  const [ncName, setNcName] = useState('');
  const [ncCode, setNcCode] = useState('');
  const [ncUseCase, setNcUseCase] = useState('');
  const [ncUnit, setNcUnit] = useState<UnitType>('meters');
  const [ncRateStr, setNcRateStr] = useState('');
  const [ncQtyStr, setNcQtyStr] = useState('');

  // Accessories / Trims / Packing BOM lines
  const [extraBomLines, setExtraBomLines] = useState<BOMLine[]>([]);
  const [addBomItemId, setAddBomItemId] = useState('');
  const [addBomQtyStr, setAddBomQtyStr] = useState('');
  const [addBomUseCase, setAddBomUseCase] = useState('');

  // Inline "Create New Accessory / Trim / Packing" state
  const [showNewAcc, setShowNewAcc] = useState(false);
  const [naName, setNaName] = useState('');
  const [naGroup, setNaGroup] = useState<ItemGroup>('trim');
  const [naUseCase, setNaUseCase] = useState('');
  const [naUnit, setNaUnit] = useState<UnitType>('pcs');
  const [naRateStr, setNaRateStr] = useState('');
  const [naQtyPerPcStr, setNaQtyPerPcStr] = useState('1');
  const [naStockStr, setNaStockStr] = useState('');

  // Editable Making / Operation Prices (Quoted vs Bargained Final)
  const [fees, setFees] = useState<EditableFee[]>([
    { id: generateId('df'), operation: 'Cutting', quotedStr: '', finalStr: '18' },
    { id: generateId('df'), operation: 'Stitching', quotedStr: '', finalStr: '90' },
  ]);
  const [newOpName, setNewOpName] = useState('');

  // Requirement Calculator state
  const [calcProductId, setCalcProductId] = useState(state.products[0]?.id || '');
  const [calcQtyStr, setCalcQtyStr] = useState('500');
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openAddModal();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setDesignName('');
    setDesignNotes('');
    setImageUrl('');
    setLine('Custom');
    setCustomCategory('');
    setUnitLabel('pc');
    setGender('Unisex');
    setSizingMode('standard');
    setSizeChartUnit('in');
    setSizeChartMetrics(['Chest', 'Length', 'Shoulder']);
    setSizeChart({});
    setSaleRateStr('');
    const firstFabric = fabricItems[0]?.id || '';
    setPrimaryClothId(firstFabric);
    setClothQtyStr('1');
    setClothRateStr(fabricItems[0]?.weightedAvgRate ? String(fabricItems[0].weightedAvgRate) : '');
    setClothUseCase('');
    setExtraBomLines([]);
    setShowNewCloth(fabricItems.length === 0);
    setShowNewAcc(false);
    setFees([
      { id: generateId('df'), operation: 'Cutting', quotedStr: '', finalStr: '18' },
      { id: generateId('df'), operation: 'Stitching', quotedStr: '', finalStr: '90' },
    ]);
    setOpen(true);
  };

  const openEditModal = (prod: ProductTemplate) => {
    setEditingId(prod.id);
    setName(prod.name);
    setDesignName(prod.designName || '');
    setDesignNotes(prod.designNotes || prod.description || '');
    setImageUrl(prod.imageUrl || '');
    setLine(prod.line || 'Custom');
    setCustomCategory('');
    setUnitLabel(prod.unitLabel || 'pc');
    setGender(prod.gender || 'Unisex');
    setSizingMode(prod.sizingMode || 'standard');
    setSizeChartUnit(prod.sizeChartUnit || 'in');
    setSizeChartMetrics(
      prod.sizeChartMetrics && prod.sizeChartMetrics.length > 0
        ? prod.sizeChartMetrics
        : prod.sizingMode === 'universal'
        ? ['Head Circ.', 'Crown Height', 'Brim']
        : prod.sizingMode === 'bundle_separate'
        ? ['Jacket Chest', 'Jacket Length', 'Waist', 'Inseam']
        : ['Chest', 'Length', 'Shoulder']
    );
    setSizeChart(prod.sizeChart || {});
    setSaleRateStr(prod.defaultSaleRate ? String(prod.defaultSaleRate) : '');
    const firstBom = prod.bomLines[0];
    const firstInv = firstBom ? inventoryMap.get(firstBom.inventoryItemId) : fabricItems[0];
    setPrimaryClothId(firstBom?.inventoryItemId || fabricItems[0]?.id || '');
    setClothQtyStr(firstBom ? String(firstBom.qtyPerPiece) : '1');
    const effRate = firstBom?.unitRate ?? firstInv?.weightedAvgRate ?? 0;
    setClothRateStr(effRate > 0 ? String(effRate) : '');
    setClothUseCase(firstBom?.useCase || firstBom?.notes || '');
    setExtraBomLines(prod.bomLines.slice(1));
    setFees(
      (prod.defaultFees || []).map((f) => ({
        id: f.id,
        operation: f.operation,
        quotedStr: f.quotedRatePerPiece ? String(f.quotedRatePerPiece) : '',
        finalStr: String(f.ratePerPiece ?? ''),
      }))
    );
    setShowNewCloth(false);
    setShowNewAcc(false);
    setOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateInlineCloth = () => {
    if (!ncName.trim()) {
      pushToast({ title: 'Enter cloth name first', tone: 'warning' });
      return;
    }
    const created = addInventoryItem({
      sku: ncCode.trim() ? `FAB-${ncCode.trim().toUpperCase()}` : `FAB-${String(state.inventory.length + 1).padStart(3, '0')}`,
      clothCode: ncCode.trim().toUpperCase() || undefined,
      name: ncName.trim(),
      group: 'fabric',
      unit: ncUnit,
      specOrSize: ncUseCase.trim() || 'Primary Cloth',
      useCase: ncUseCase.trim() || undefined,
      openingQty: Number(ncQtyStr) || 0,
      inQty: 0,
      issuedQty: 0,
      returnedUsableQty: 0,
      scrapQty: 0,
      reorderLevel: 50,
      weightedAvgRate: Number(ncRateStr) || 0,
    });
    setPrimaryClothId(created.id);
    setClothRateStr(created.weightedAvgRate ? String(created.weightedAvgRate) : '');
    if (ncUseCase.trim()) setClothUseCase(ncUseCase.trim());
    setShowNewCloth(false);
    setNcName('');
    setNcCode('');
    setNcUseCase('');
    setNcRateStr('');
    setNcQtyStr('');
  };

  const handleCreateInlineAccessory = () => {
    if (!naName.trim()) {
      pushToast({ title: 'Enter accessory name first', tone: 'warning' });
      return;
    }
    const created = addInventoryItem({
      sku: `${naGroup === 'packing' ? 'PK' : naGroup === 'fabric' ? 'FAB' : 'ACC'}-${String(state.inventory.length + 1).padStart(3, '0')}`,
      name: naName.trim(),
      group: naGroup,
      unit: naUnit,
      specOrSize: naUseCase.trim() || (naGroup === 'packing' ? 'Packing Material' : 'Accessory'),
      useCase: naUseCase.trim() || undefined,
      openingQty: Number(naStockStr) || 0,
      inQty: 0,
      issuedQty: 0,
      returnedUsableQty: 0,
      scrapQty: 0,
      reorderLevel: 50,
      weightedAvgRate: Number(naRateStr) || 0,
    });
    const qtyPerPc = Number(naQtyPerPcStr) || 1;
    setExtraBomLines((prev) => [
      ...prev,
      {
        id: generateId('bm'),
        inventoryItemId: created.id,
        group: created.group,
        qtyPerPiece: qtyPerPc,
        unit: created.unit,
        unitRate: created.weightedAvgRate,
        wastageAllowancePct: 2,
        useCase: naUseCase.trim() || undefined,
      },
    ]);
    setShowNewAcc(false);
    setNaName('');
    setNaUseCase('');
    setNaRateStr('');
    setNaQtyPerPcStr('1');
    setNaStockStr('');
  };

  const handleAddExtraBom = () => {
    const item = inventoryMap.get(addBomItemId);
    const qty = Number(addBomQtyStr);
    if (!item || !qty || qty <= 0) return;
    setExtraBomLines((prev) => [
      ...prev,
      {
        id: generateId('bm'),
        inventoryItemId: item.id,
        group: item.group,
        qtyPerPiece: qty,
        unit: item.unit,
        unitRate: item.weightedAvgRate,
        wastageAllowancePct: 2,
        useCase: addBomUseCase.trim() || item.useCase || undefined,
      },
    ]);
    setAddBomItemId('');
    setAddBomQtyStr('');
    setAddBomUseCase('');
  };

  // LIVE 1-Qty Cost, Bargain Savings & Profit Calculator inside the Modal
  const livePricing = useMemo(() => {
    const primaryItem = inventoryMap.get(primaryClothId);
    const typedClothRate = clothRateStr !== '' ? Number(clothRateStr) || 0 : undefined;
    const primaryRate =
      typedClothRate !== undefined
        ? typedClothRate
        : primaryItem
        ? primaryItem.weightedAvgRate
        : Number(ncRateStr) || 0;
    const primaryQty = Number(clothQtyStr) || 0;
    const primaryClothCost = primaryRate * primaryQty;

    let accessoriesCost = 0;
    let extraFabricCost = 0;
    for (const b of extraBomLines) {
      const inv = inventoryMap.get(b.inventoryItemId);
      const effRate = b.unitRate !== undefined && b.unitRate > 0 ? b.unitRate : inv?.weightedAvgRate || 0;
      const lineCost = effRate * b.qtyPerPiece;
      if (b.group === 'fabric') extraFabricCost += lineCost;
      else accessoriesCost += lineCost;
    }
    const totalClothCost = primaryClothCost + extraFabricCost;
    const totalMaterialCost = totalClothCost + accessoriesCost;

    let totalMakingCost = 0;
    let totalQuotedMaking = 0;
    let bargainSavings = 0;
    for (const f of fees) {
      const fin = Number(f.finalStr) || 0;
      const q = Number(f.quotedStr) || fin;
      totalMakingCost += fin;
      totalQuotedMaking += q;
      if (q > fin) bargainSavings += q - fin;
    }

    const totalCostPerPc = totalMaterialCost + totalMakingCost;
    const salePrice = Number(saleRateStr) || 0;
    const profitPerPc = salePrice - totalCostPerPc;
    const marginPct = salePrice > 0 ? (profitPerPc / salePrice) * 100 : 0;

    return {
      primaryRate,
      primaryClothCost,
      totalClothCost,
      accessoriesCost,
      totalMaterialCost,
      totalMakingCost,
      totalQuotedMaking,
      bargainSavings,
      totalCostPerPc,
      salePrice,
      profitPerPc,
      marginPct,
    };
  }, [inventoryMap, primaryClothId, clothRateStr, ncRateStr, clothQtyStr, extraBomLines, fees, saleRateStr]);

  const handleSave = () => {
    if (!name.trim()) {
      pushToast({ title: 'Enter product name', tone: 'warning' });
      return;
    }
    const resolvedCategory =
      line === NEW_CATEGORY_VALUE ? customCategory.trim() || 'Custom' : line;

    let finalClothId = primaryClothId;
    if (showNewCloth && ncName.trim()) {
      const created = addInventoryItem({
        sku: ncCode.trim() ? `FAB-${ncCode.trim().toUpperCase()}` : `FAB-${String(state.inventory.length + 1).padStart(3, '0')}`,
        clothCode: ncCode.trim().toUpperCase() || undefined,
        name: ncName.trim(),
        group: 'fabric',
        unit: ncUnit,
        specOrSize: ncUseCase.trim() || 'Primary Cloth',
        useCase: ncUseCase.trim() || undefined,
        openingQty: Number(ncQtyStr) || 0,
        inQty: 0,
        issuedQty: 0,
        returnedUsableQty: 0,
        scrapQty: 0,
        reorderLevel: 50,
        weightedAvgRate: Number(ncRateStr) || 0,
      });
      finalClothId = created.id;
    }

    const cloth =
      inventoryMap.get(finalClothId) ||
      (finalClothId ? { id: finalClothId, group: 'fabric' as const, unit: ncUnit } : undefined);
    const qtyVal = Number(clothQtyStr) || 0;
    const clothRateNum =
      clothRateStr !== ''
        ? Number(clothRateStr) || 0
        : (inventoryMap.get(finalClothId)?.weightedAvgRate ?? (Number(ncRateStr) || 0));
    if (finalClothId && clothRateNum > 0) {
      updateInventoryItemRate(finalClothId, clothRateNum);
    }
    const primaryBom: BOMLine[] =
      cloth && qtyVal > 0
        ? [
            {
              id: generateId('bm'),
              inventoryItemId: cloth.id,
              group: cloth.group,
              qtyPerPiece: qtyVal,
              unit: cloth.unit,
              unitRate: clothRateNum,
              wastageAllowancePct: 2.5,
              useCase: clothUseCase.trim() || undefined,
            },
          ]
        : [];

    // Sync any edited accessory rates back to Store as well
    for (const b of extraBomLines) {
      if (b.unitRate !== undefined && b.unitRate > 0) {
        updateInventoryItemRate(b.inventoryItemId, b.unitRate);
      }
    }

    const cleanedFees: ProductDefaultFee[] = fees
      .filter((f) => f.operation.trim())
      .map((f) => ({
        id: f.id,
        operation: f.operation.trim(),
        quotedRatePerPiece: f.quotedStr ? Number(f.quotedStr) || undefined : undefined,
        ratePerPiece: Number(f.finalStr) || 0,
      }));

    const saleRateNum = Number(saleRateStr) || 0;

    if (editingId) {
      const existing = state.products.find((p) => p.id === editingId);
      if (existing) {
        updateProductTemplate({
          ...existing,
          name: name.trim(),
          line: resolvedCategory,
          unitLabel,
          gender,
          sizingMode,
          sizeChartUnit,
          sizeChartMetrics,
          sizeChart,
          description: designNotes.trim() || existing.description,
          designName: designName.trim() || `${name.trim()} Design v1`,
          designNotes: designNotes.trim(),
          imageUrl: imageUrl || undefined,
          defaultSaleRate: saleRateNum,
          bomLines: [...primaryBom, ...extraBomLines],
          defaultFees: cleanedFees,
        });
      }
    } else {
      addProductTemplate({
        code: `VL-${resolvedCategory.slice(0, 2).toUpperCase()}-${String(state.products.length + 1).padStart(2, '0')}`,
        name: name.trim(),
        line: resolvedCategory,
        unitLabel,
        gender,
        sizingMode,
        sizeChartUnit,
        sizeChartMetrics,
        sizeChart,
        description: designNotes.trim() || 'Custom garment template with image, materials, accessories & making price.',
        designName: designName.trim() || `${name.trim()} Design v1`,
        designNotes: designNotes.trim(),
        imageUrl: imageUrl || undefined,
        defaultSaleRate: saleRateNum,
        bomLines: [...primaryBom, ...extraBomLines],
        defaultFees: cleanedFees,
      });
    }

    setOpen(false);
    setEditingId(null);
  };

  const calcProduct = state.products.find((p) => p.id === calcProductId) || state.products[0];
  const calcQty = Math.max(0, Number(calcQtyStr) || 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products & Designs"
        subtitle="Add cloth, accessories & use cases, bargain making prices, and see exact profit over 1 pc/set."
        actions={
          <Button variant="primary" onClick={openAddModal}>
            <Plus className="w-4 h-4" /> Add Product
          </Button>
        }
      />

      {/* Quick Requirement Calculator */}
      {calcProduct && (
        <Card className="space-y-3 border-brass/30 bg-brass-soft/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-brass-dark shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-slate-ink">Quick Component Requirement Calculator</h2>
                <p className="text-xs text-slate-muted">Pick a product &amp; order quantity to see exact cloth/accessories/packing needed vs. Store Stock.</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select className="atelier-input w-auto min-h-[38px] text-xs" value={calcProductId} onChange={(e) => setCalcProductId(e.target.value)}>
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <input type="number" min={0} className="atelier-input w-24 min-h-[38px] text-xs tabular-nums" value={calcQtyStr} onChange={(e) => setCalcQtyStr(e.target.value)} placeholder="Qty" />
              <span className="text-xs text-slate-muted">pcs/sets</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
            {calcProduct.bomLines.slice(0, 8).map((b) => {
              const item = inventoryMap.get(b.inventoryItemId);
              const needed = b.qtyPerPiece * calcQty;
              const stock = item ? getItemRemainingStock(item) : 0;
              const short = stock < needed;
              return (
                <div key={b.id} className={`rounded-[10px] border p-2.5 text-xs ${short ? 'border-terracotta-border bg-terracotta-bg/60' : 'border-border-warm bg-white'}`}>
                  <div className="font-semibold text-slate-ink truncate">{item?.name || b.inventoryItemId}</div>
                  {(b.useCase || item?.useCase) && (
                    <div className="text-[10px] text-slate-subtle truncate">Use: {b.useCase || item?.useCase}</div>
                  )}
                  <div className="flex justify-between mt-1 tabular-nums text-[11px]">
                    <span className="text-slate-muted">Need: <strong>{formatQty(needed)} {b.unit}</strong></span>
                    <span className={short ? 'text-terracotta-text font-semibold' : 'text-sage-text'}>Stock: {formatQty(stock)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Product Cards */}
      {state.products.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <p className="text-sm text-slate-muted">No products added yet. Start by adding your first product with cloth, accessories, making price &amp; profit.</p>
          <Button variant="primary" onClick={openAddModal}>
            <Plus className="w-4 h-4" /> Create First Product
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {state.products.map((prod) => {
            const std = getPlannedStandardUnitCost(prod, inventoryMap);
            const profitPerPc = prod.defaultSaleRate - std.totalCost;
            const estMargin = prod.defaultSaleRate > 0 ? (profitPerPc / prod.defaultSaleRate) * 100 : 0;
            const fabricCodes = prod.bomLines.map((b) => inventoryMap.get(b.inventoryItemId)?.clothCode).filter(Boolean);
            const bargainSaved = (prod.defaultFees || []).reduce(
              (s, f) => s + Math.max(0, (f.quotedRatePerPiece || f.ratePerPiece) - f.ratePerPiece),
              0
            );

            return (
              <Card key={prod.id} padded={false} className="overflow-hidden flex flex-col">
                <div className="h-[150px] w-full bg-linen border-b border-border-warm overflow-hidden relative">
                  {prod.imageUrl ? (
                    <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-subtle gap-1">
                      <Layers className="w-7 h-7" />
                      <span className="text-xs">No image uploaded</span>
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex gap-1.5 flex-wrap">
                    <Badge tone="brass">{prod.line}</Badge>
                    {prod.gender && <Badge tone="linen">{prod.gender}</Badge>}
                    {prod.sizingMode === 'universal' && <Badge tone="sage">Free Size</Badge>}
                    {prod.sizingMode === 'bundle_separate' && <Badge tone="navy">Mix Top/Bottom</Badge>}
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    <button type="button" onClick={() => openEditModal(prod)} className="w-8 h-8 rounded-full bg-white/95 hover:bg-navy-soft text-navy flex items-center justify-center shadow-sm transition" title="Edit product">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => deleteProductTemplate(prod.id)} className="w-8 h-8 rounded-full bg-white/95 hover:bg-terracotta-bg text-slate-subtle hover:text-terracotta-text flex items-center justify-center shadow-sm transition" title="Delete product">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col space-y-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-ink">{prod.name}</h2>
                    <p className="text-xs text-slate-subtle mt-0.5">{prod.code} {prod.designName ? `• ${prod.designName}` : ''}</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {fabricCodes.map((cc) => (
                        <Badge key={cc} tone="navy">Cloth: {cc}</Badge>
                      ))}
                      {bargainSaved > 0 && (
                        <Badge tone="sage">Bargained −₹{bargainSaved}/{prod.unitLabel}</Badge>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[10px] bg-canvas border border-border-warm p-3 space-y-1.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-muted">All Materials / {prod.unitLabel}</span>
                      <span className="font-medium">{formatINR(std.materialCost, 2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-muted">Making Price / {prod.unitLabel}</span>
                      <span className="font-medium">{formatINR(std.feeCost, 2)}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-border-warm font-bold text-slate-ink">
                      <span>Total Cost / {prod.unitLabel}</span>
                      <span>{formatINR(std.totalCost, 2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-muted">Sale Rate / {prod.unitLabel}</span>
                      <span className="font-semibold">{formatINR(prod.defaultSaleRate, 2)}</span>
                    </div>
                    <div className={`flex justify-between pt-1.5 border-t border-border-warm font-bold ${profitPerPc >= 0 ? 'text-sage-text' : 'text-terracotta-text'}`}>
                      <span>Profit per 1 {prod.unitLabel}</span>
                      <span>{formatINR(profitPerPc, 2)} ({estMargin.toFixed(1)}%)</span>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs mt-auto">
                    <div className="font-bold text-slate-muted uppercase tracking-wide text-[10px]">
                      Cloth &amp; Accessories ({prod.bomLines.length})
                    </div>
                    <div className="space-y-1 max-h-[120px] overflow-y-auto pr-1">
                      {prod.bomLines.map((b) => {
                        const inv = inventoryMap.get(b.inventoryItemId);
                        const effRate = b.unitRate !== undefined && b.unitRate > 0 ? b.unitRate : inv?.weightedAvgRate || 0;
                        const cost = effRate * b.qtyPerPiece;
                        return (
                          <div key={b.id} className="flex justify-between gap-2 text-slate-ink">
                            <span className="truncate">
                              {inv?.name || b.inventoryItemId}
                              {b.useCase ? <span className="text-[10px] text-slate-subtle"> · {b.useCase}</span> : null}
                            </span>
                            <span className="tabular-nums text-slate-subtle shrink-0">
                              {formatINR(cost, 1)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" className="flex-1" onClick={() => openEditModal(prod)}>
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setViewChartProd(prod)}>
                      Size Chart
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Online-Store-Ready Size Chart Viewer Popup (cm & inches) */}
      {viewChartProd && (
        <SheetModal
          open={true}
          onClose={() => setViewChartProd(null)}
          title={`${viewChartProd.name} — Size Chart`}
          subtitle={`${viewChartProd.gender || 'Unisex'} • ${
            viewChartProd.sizingMode === 'universal'
              ? 'Universal / Free Size'
              : viewChartProd.sizingMode === 'bundle_separate'
              ? 'Bundle (Separate Top & Bottom Sizes)'
              : 'Standard Sizes'
          }`}
          maxWidthClass="md:max-w-xl"
        >
          {(() => {
            const sizes =
              viewChartProd.sizingMode === 'universal'
                ? ['Free Size']
                : ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
            const metrics = viewChartProd.sizeChartMetrics || ['Chest', 'Length', 'Shoulder'];
            const unit = viewChartProd.sizeChartUnit || 'in';
            const convert = (val: string) => {
              const num = parseFloat(val);
              if (Number.isNaN(num)) return '';
              return unit === 'in' ? `${(num * 2.54).toFixed(1)} cm` : `${(num / 2.54).toFixed(1)} in`;
            };
            return (
              <div className="touch-scroll-x">
                <table className="w-full text-xs border border-border-warm rounded-xl overflow-hidden">
                  <thead className="bg-canvas text-slate-muted">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Size</th>
                      {metrics.map((m) => (
                        <th key={m} className="text-center px-3 py-2 font-semibold">{m} ({unit})</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-warm tabular-nums">
                    {sizes.map((sz) => (
                      <tr key={sz}>
                        <td className="px-3 py-2 font-bold text-navy">{sz}</td>
                        {metrics.map((m) => {
                          const v = viewChartProd.sizeChart?.[sz]?.[m] || '';
                          return (
                            <td key={m} className="px-3 py-2 text-center">
                              {v ? (
                                <div>
                                  <span className="font-semibold text-slate-ink">{v} {unit}</span>
                                  <div className="text-[10px] text-slate-subtle">{convert(v)}</div>
                                </div>
                              ) : (
                                <span className="text-slate-subtle">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </SheetModal>
      )}

      {/* Add / Edit Product Modal */}
      <SheetModal
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? 'Edit Product & Costing' : 'Add New Product & Costing'}
        subtitle="Add cloth, accessories with use cases, bargain making prices, and see profit per 1 pc/set live."
        maxWidthClass="md:max-w-2xl"
      >
        <div className="space-y-4">
          {/* 1. Image + Name */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="atelier-label">Product Image</label>
              <label className="flex flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-border-strong bg-canvas p-3 cursor-pointer hover:bg-linen/60 transition text-[11px] text-slate-muted h-[88px] overflow-hidden relative">
                {imageUrl ? (
                  <img src={imageUrl} alt="Preview" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-brass-dark" />
                    <span>Upload photo</span>
                  </>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
            </div>
            <div className="sm:col-span-2 space-y-2.5">
              <div>
                <label className="atelier-label">Product Name</label>
                <input className="atelier-input" placeholder="e.g. Rawat Sir Cap, NCC Tracksuit" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="atelier-label">Category</label>
                  <select className="atelier-input" value={line} onChange={(e) => setLine(e.target.value)}>
                    {availableCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                    <option value={NEW_CATEGORY_VALUE}>+ Create New Category…</option>
                  </select>
                </div>
                <div>
                  <label className="atelier-label">Sale Price / 1 {unitLabel} (₹)</label>
                  <input type="number" className="atelier-input tabular-nums" placeholder="e.g. 550" value={saleRateStr} onChange={(e) => setSaleRateStr(e.target.value)} />
                </div>
              </div>
            </div>
          </div>

          {line === NEW_CATEGORY_VALUE && (
            <div className="rounded-xl border border-navy/30 bg-navy-soft/40 p-3 space-y-1.5">
              <label className="atelier-label mb-0 text-navy">New Product Category Name</label>
              <input className="atelier-input bg-white" placeholder="e.g. NCC Caps, Berets, Blazers, Belts…" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} autoFocus />
            </div>
          )}

          {/* Measured per, Gender & Sizing Mode */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="atelier-label">Gender</label>
                <select className="atelier-input bg-white min-h-[38px] text-xs" value={gender} onChange={(e) => setGender(e.target.value as typeof gender)}>
                  <option value="Unisex">Unisex</option>
                  <option value="Men">Men</option>
                  <option value="Women">Women</option>
                  <option value="Kids">Kids</option>
                </select>
              </div>
              <div>
                <label className="atelier-label">Sizing Mode</label>
                <select
                  className="atelier-input bg-white min-h-[38px] text-xs"
                  value={sizingMode}
                  onChange={(e) => {
                    const mode = e.target.value as typeof sizingMode;
                    setSizingMode(mode);
                    if (mode === 'universal') {
                      setSizeChartMetrics(['Head Circ.', 'Crown Height', 'Brim']);
                    } else if (mode === 'bundle_separate') {
                      setUnitLabel('set');
                      setSizeChartMetrics(['Jacket Chest', 'Jacket Length', 'Waist', 'Inseam']);
                    } else {
                      setSizeChartMetrics(['Chest', 'Length', 'Shoulder']);
                    }
                  }}
                >
                  <option value="universal">Universal / Free Size (Caps, Belts)</option>
                  <option value="standard">Standard Sizes (XS–XXL)</option>
                  <option value="bundle_separate">Bundle Set (Separate Top &amp; Bottom)</option>
                </select>
              </div>
              <div>
                <label className="atelier-label">Measured per</label>
                <div className="flex items-center gap-1.5">
                  {(['pc', 'set'] as const).map((u) => (
                    <button key={u} type="button" onClick={() => setUnitLabel(u)} className={`flex-1 py-2 rounded-lg border text-xs font-medium transition ${unitLabel === u ? 'bg-navy text-white border-navy' : 'bg-white text-slate-muted border-border-warm'}`}>
                      1 {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Collapsible/Inline Standard Size Chart Builder (cm / inches) */}
            <div className="pt-2 border-t border-border-warm space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-ink">Standard Size Chart (Ready for Website)</span>
                <div className="flex items-center gap-1 bg-white rounded-full border border-border-warm p-0.5 text-[11px]">
                  {(['in', 'cm'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setSizeChartUnit(u)}
                      className={`px-2.5 py-0.5 rounded-full font-semibold ${sizeChartUnit === u ? 'bg-navy text-white' : 'text-slate-muted'}`}
                    >
                      {u === 'in' ? 'Inches' : 'cm'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="touch-scroll-x">
                <table className="w-full text-[11px] bg-white rounded-lg border border-border-warm">
                  <thead className="bg-linen/60 text-slate-muted">
                    <tr>
                      <th className="px-2 py-1.5 text-left font-semibold whitespace-nowrap">Size</th>
                      {sizeChartMetrics.map((m, colIdx) => (
                        <th key={colIdx} className="px-1.5 py-1.5 text-center font-semibold whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="text"
                              className="w-24 rounded border border-transparent hover:border-border-strong focus:border-navy focus:bg-white bg-transparent px-1 py-0.5 text-center text-[11px] font-semibold text-slate-ink outline-none"
                              value={m}
                              title="Click to rename this measurement"
                              onChange={(e) => {
                                const nextName = e.target.value;
                                const oldName = m;
                                setSizeChartMetrics((prev) =>
                                  prev.map((x, i) => (i === colIdx ? nextName : x))
                                );
                                if (oldName !== nextName) {
                                  setSizeChart((prev) => {
                                    const copy: Record<string, Record<string, string>> = {};
                                    for (const [szKey, rowObj] of Object.entries(prev)) {
                                      const nextRow = { ...rowObj };
                                      if (oldName in nextRow) {
                                        nextRow[nextName] = nextRow[oldName];
                                        delete nextRow[oldName];
                                      }
                                      copy[szKey] = nextRow;
                                    }
                                    return copy;
                                  });
                                }
                              }}
                            />
                            <span className="text-[9px] text-slate-subtle">({sizeChartUnit})</span>
                            {sizeChartMetrics.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSizeChartMetrics((prev) => prev.filter((_, i) => i !== colIdx))
                                }
                                className="text-slate-subtle hover:text-terracotta-text font-bold px-0.5 leading-none"
                                title={`Remove ${m}`}
                                aria-label={`Remove ${m}`}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-warm">
                    {(sizingMode === 'universal' ? ['Free Size'] : ['XS', 'S', 'M', 'L', 'XL', 'XXL']).map((sz) => (
                      <tr key={sz}>
                        <td className="px-2 py-1 font-bold text-navy whitespace-nowrap">{sz}</td>
                        {sizeChartMetrics.map((m, colIdx) => (
                          <td key={colIdx} className="px-1.5 py-1 text-center">
                            <input
                              type="text"
                              className="w-20 rounded border border-border-warm px-1.5 py-1 text-center text-[11px] tabular-nums focus:outline-none focus:border-navy"
                              placeholder="—"
                              value={sizeChart[sz]?.[m] || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSizeChart((prev) => ({
                                  ...prev,
                                  [sz]: { ...(prev[sz] || {}), [m]: val },
                                }));
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 1-Click Preset Measurements */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {['Height', 'Chest', 'Shoulder', 'Arm Hole', 'Sleeve', 'Waist', 'Hip', 'Thigh', 'Inseam', 'Collar', 'Cuff', 'Hem', 'Length', 'Head Circ.', 'Crown Height', 'Brim'].map((preset) => {
                  const exists = sizeChartMetrics.some((x) => x.toLowerCase() === preset.toLowerCase());
                  if (exists) return null;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSizeChartMetrics((prev) => [...prev, preset])}
                      className="px-2 py-0.5 rounded-full border border-border-warm bg-white hover:border-navy/40 hover:bg-navy-soft/50 text-[10px] font-medium text-slate-muted hover:text-navy transition"
                    >
                      + {preset}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  className="atelier-input bg-white min-h-[34px] text-xs flex-1"
                  placeholder="Or type any custom measurement (e.g. Arm Hole, Knee, Rise)…"
                  value={newMetricName}
                  onChange={(e) => setNewMetricName(e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (!newMetricName.trim()) return;
                    setSizeChartMetrics((prev) => [...prev, newMetricName.trim()]);
                    setNewMetricName('');
                  }}
                >
                  + Column
                </Button>
              </div>
            </div>
          </div>

          {/* 1. Cloths & Fabrics (Multiple Colors / Materials) */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-slate-ink">
                1. Cloths &amp; Fabrics ({1 + extraBomLines.filter((b) => b.group === 'fabric').length} — Multiple Colors / Materials)
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const firstFab = fabricItems[0];
                    setExtraBomLines((prev) => [
                      ...prev,
                      {
                        id: generateId('bm'),
                        inventoryItemId: firstFab?.id || '',
                        group: 'fabric',
                        qtyPerPiece: 0.5,
                        unit: firstFab?.unit || 'meters',
                        unitRate: firstFab?.weightedAvgRate || 0,
                        wastageAllowancePct: 2.5,
                        useCase: '',
                      },
                    ]);
                  }}
                  className="text-[11px] font-semibold text-navy hover:underline"
                >
                  + Add Another Cloth
                </button>
                <button type="button" onClick={() => setShowNewCloth((v) => !v)} className="text-[11px] font-semibold text-brass-dark hover:underline">
                  {showNewCloth ? 'Cancel' : '+ Create New Cloth'}
                </button>
              </div>
            </div>

            {/* Cloth #1 (Primary) */}
            <div className="rounded-lg bg-white border border-border-warm p-2.5 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-5">
                  <label className="atelier-label text-[10px]">Cloth #1 (Primary)</label>
                  <select
                    className="atelier-input bg-white min-h-[38px] text-xs"
                    value={primaryClothId}
                    onChange={(e) => {
                      if (e.target.value === '__new__') {
                        setShowNewCloth(true);
                      } else {
                        setPrimaryClothId(e.target.value);
                        const picked = inventoryMap.get(e.target.value);
                        setClothRateStr(picked?.weightedAvgRate ? String(picked.weightedAvgRate) : '');
                        setShowNewCloth(false);
                      }
                    }}
                  >
                    <option value="">— Choose or create —</option>
                    {fabricItems.map((i) => (
                      <option key={i.id} value={i.id}>{i.clothCode ? `${i.clothCode} — ` : ''}{i.name} (₹{i.weightedAvgRate}/{i.unit})</option>
                    ))}
                    <option value="__new__">+ Create New Cloth…</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="atelier-label text-[10px]">Rate (₹/unit)</label>
                  <input
                    type="number"
                    step="0.5"
                    className="atelier-input bg-white tabular-nums font-semibold min-h-[38px] text-xs"
                    placeholder="₹/m"
                    value={clothRateStr}
                    onChange={(e) => setClothRateStr(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="atelier-label text-[10px]">Qty / {unitLabel}</label>
                  <input type="number" step="0.05" className="atelier-input bg-white tabular-nums min-h-[38px] text-xs" placeholder="0.4" value={clothQtyStr} onChange={(e) => setClothQtyStr(e.target.value)} />
                </div>
                <div className="sm:col-span-3 flex flex-col justify-end">
                  <div className="text-[10px] text-slate-subtle text-right">Amount</div>
                  <div className="text-sm font-bold text-navy tabular-nums text-right leading-[38px]">
                    {formatINR(livePricing.primaryClothCost, 2)}
                  </div>
                </div>
              </div>
              <input className="atelier-input bg-canvas/50 min-h-[34px] text-xs" placeholder="Color & Use Case (e.g. Navy Blue — Main body & visor)" value={clothUseCase} onChange={(e) => setClothUseCase(e.target.value)} />
            </div>

            {/* Additional Cloth Rows (Contrast colors, lining, rib, second material) */}
            {extraBomLines.map((b, idx) => {
              if (b.group !== 'fabric') return null;
              const inv = inventoryMap.get(b.inventoryItemId);
              const effRate = b.unitRate !== undefined && b.unitRate > 0 ? b.unitRate : inv?.weightedAvgRate || 0;
              const rowAmt = effRate * b.qtyPerPiece;
              return (
                <div key={b.id} className="rounded-lg bg-white border border-border-warm p-2.5 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-5">
                      <label className="atelier-label text-[10px]">Extra Cloth #{idx + 2}</label>
                      <select
                        className="atelier-input bg-white min-h-[38px] text-xs"
                        value={b.inventoryItemId}
                        onChange={(e) => {
                          const picked = inventoryMap.get(e.target.value);
                          setExtraBomLines((prev) =>
                            prev.map((x) =>
                              x.id === b.id
                                ? {
                                    ...x,
                                    inventoryItemId: e.target.value,
                                    unit: picked?.unit || x.unit,
                                    unitRate: picked?.weightedAvgRate || 0,
                                  }
                                : x
                            )
                          );
                        }}
                      >
                        <option value="">— Select cloth —</option>
                        {fabricItems.map((i) => (
                          <option key={i.id} value={i.id}>{i.clothCode ? `${i.clothCode} — ` : ''}{i.name} (₹{i.weightedAvgRate}/{i.unit})</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="atelier-label text-[10px]">Rate (₹/unit)</label>
                      <input
                        type="number"
                        step="0.5"
                        className="atelier-input bg-white tabular-nums font-semibold min-h-[38px] text-xs"
                        value={effRate || ''}
                        placeholder="₹/m"
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setExtraBomLines((prev) => prev.map((x) => (x.id === b.id ? { ...x, unitRate: val } : x)));
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="atelier-label text-[10px]">Qty / {unitLabel}</label>
                      <input
                        type="number"
                        step="0.05"
                        className="atelier-input bg-white tabular-nums min-h-[38px] text-xs"
                        value={b.qtyPerPiece || ''}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setExtraBomLines((prev) => prev.map((x) => (x.id === b.id ? { ...x, qtyPerPiece: val } : x)));
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2 text-right">
                      <div className="text-[10px] text-slate-subtle">Amount</div>
                      <div className="text-sm font-bold text-navy tabular-nums leading-[38px]">{formatINR(rowAmt, 2)}</div>
                    </div>
                    <div className="sm:col-span-1 flex justify-end pb-2">
                      <button type="button" onClick={() => setExtraBomLines((prev) => prev.filter((x) => x.id !== b.id))} className="text-slate-subtle hover:text-terracotta-text" title="Remove cloth">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <input
                    className="atelier-input bg-canvas/50 min-h-[34px] text-xs"
                    placeholder="Color & Use Case (e.g. White contrast stripe, Inner mesh lining)"
                    value={b.useCase || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExtraBomLines((prev) => prev.map((x) => (x.id === b.id ? { ...x, useCase: val } : x)));
                    }}
                  />
                </div>
              );
            })}

            <div className="text-[11px] text-slate-subtle text-right tabular-nums">
              Total All Cloths / 1 {unitLabel}:{' '}
              <strong className="text-slate-ink">{formatINR(livePricing.totalClothCost, 2)}</strong>
              {livePricing.primaryRate === 0 && (
                <span className="ml-2 text-terracotta-text font-semibold">
                  (Enter Rate ₹/unit above!)
                </span>
              )}
            </div>

            {showNewCloth && (
              <div className="rounded-xl border border-navy/30 bg-white p-3 space-y-2">
                <div className="text-[11px] font-bold text-navy">Add New Cloth to Store &amp; Link</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input className="atelier-input" placeholder="Cloth name (e.g. Navy Serge)" value={ncName} onChange={(e) => setNcName(e.target.value)} />
                  <input className="atelier-input" placeholder="Cloth code (NCC-01)" value={ncCode} onChange={(e) => setNcCode(e.target.value)} />
                  <input className="atelier-input" placeholder="Use case (Body cloth)" value={ncUseCase} onChange={(e) => setNcUseCase(e.target.value)} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select className="atelier-input" value={ncUnit} onChange={(e) => setNcUnit(e.target.value as UnitType)}>
                    <option value="meters">meters</option><option value="kg">kg</option><option value="rolls">rolls</option><option value="pcs">pcs</option>
                  </select>
                  <input type="number" className="atelier-input tabular-nums" placeholder="Rate ₹/unit" value={ncRateStr} onChange={(e) => setNcRateStr(e.target.value)} />
                  <input type="number" className="atelier-input tabular-nums" placeholder="Opening Stock" value={ncQtyStr} onChange={(e) => setNcQtyStr(e.target.value)} />
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={handleCreateInlineCloth}>
                  <Plus className="w-3.5 h-3.5" /> Add Cloth &amp; Select
                </Button>
              </div>
            )}
          </div>

          {/* 3. Accessories, Trims & Packing with Use Case & Cost */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-ink">2. Accessories, Trims &amp; Packing ({extraBomLines.length})</span>
              <button type="button" onClick={() => setShowNewAcc((v) => !v)} className="text-[11px] font-semibold text-navy hover:underline">
                {showNewAcc ? 'Cancel' : '+ Create New Accessory'}
              </button>
            </div>

            {extraBomLines.filter((b) => b.group !== 'fabric').length > 0 && (
              <div className="space-y-1.5">
                {extraBomLines.filter((b) => b.group !== 'fabric').map((b) => {
                  const inv = inventoryMap.get(b.inventoryItemId);
                  const rate = b.unitRate !== undefined && b.unitRate > 0 ? b.unitRate : inv?.weightedAvgRate || 0;
                  const cost = rate * b.qtyPerPiece;
                  return (
                    <div key={b.id} className="grid grid-cols-12 items-center gap-2 bg-white rounded-lg px-2.5 py-2 border border-border-warm text-xs">
                      <div className="col-span-5 min-w-0">
                        <div className="font-semibold text-slate-ink truncate">{inv?.name || b.inventoryItemId}</div>
                        {b.useCase && <div className="text-[10px] text-slate-subtle truncate">Use: {b.useCase}</div>}
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          step="0.1"
                          className="atelier-input min-h-[32px] text-xs px-2 py-1 tabular-nums"
                          value={b.qtyPerPiece}
                          title={`Qty (${b.unit})`}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setExtraBomLines((prev) => prev.map((x) => (x.id === b.id ? { ...x, qtyPerPiece: val } : x)));
                          }}
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          step="0.5"
                          className="atelier-input min-h-[32px] text-xs px-2 py-1 tabular-nums"
                          value={rate}
                          title="Rate ₹/unit"
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setExtraBomLines((prev) => prev.map((x) => (x.id === b.id ? { ...x, unitRate: val } : x)));
                          }}
                        />
                      </div>
                      <span className="col-span-2 font-bold tabular-nums text-navy text-right">{formatINR(cost, 1)}</span>
                      <button type="button" onClick={() => setExtraBomLines((prev) => prev.filter((x) => x.id !== b.id))} className="col-span-1 flex justify-end text-slate-subtle hover:text-terracotta-text">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {showNewAcc && (
              <div className="rounded-xl border border-navy/30 bg-white p-3 space-y-2">
                <div className="text-[11px] font-bold text-navy">Add New Accessory / Packing Item &amp; Link</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input className="atelier-input" placeholder="Name (e.g. NCC Brass Badge)" value={naName} onChange={(e) => setNaName(e.target.value)} />
                  <select className="atelier-input" value={naGroup} onChange={(e) => setNaGroup(e.target.value as ItemGroup)}>
                    <option value="trim">Accessory / Trim</option>
                    <option value="packing">Packing Material</option>
                    <option value="fabric">Extra Cloth / Lining</option>
                  </select>
                  <input className="atelier-input" placeholder="Use case (e.g. Front crest)" value={naUseCase} onChange={(e) => setNaUseCase(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <select className="atelier-input" value={naUnit} onChange={(e) => setNaUnit(e.target.value as UnitType)}>
                    <option value="pcs">pcs</option><option value="meters">meters</option><option value="cones">cones</option><option value="boxes">boxes</option><option value="sets">sets</option>
                  </select>
                  <input type="number" className="atelier-input tabular-nums" placeholder="Rate ₹/unit" value={naRateStr} onChange={(e) => setNaRateStr(e.target.value)} />
                  <input type="number" step="0.1" className="atelier-input tabular-nums" placeholder={`Qty/1 ${unitLabel}`} value={naQtyPerPcStr} onChange={(e) => setNaQtyPerPcStr(e.target.value)} />
                  <input type="number" className="atelier-input tabular-nums" placeholder="Opening stock" value={naStockStr} onChange={(e) => setNaStockStr(e.target.value)} />
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={handleCreateInlineAccessory}>
                  <Plus className="w-3.5 h-3.5" /> Add Accessory to Product
                </Button>
              </div>
            )}

            {state.inventory.length > 0 && !showNewAcc && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select className="atelier-input sm:col-span-5 min-h-[38px] text-xs bg-white" value={addBomItemId} onChange={(e) => setAddBomItemId(e.target.value)}>
                  <option value="">Pick existing accessory / packing…</option>
                  {state.inventory.map((i) => (
                    <option key={i.id} value={i.id}>{i.name} (₹{i.weightedAvgRate}/{i.unit})</option>
                  ))}
                </select>
                <input className="atelier-input sm:col-span-4 min-h-[38px] text-xs bg-white" placeholder="Use case (e.g. Zipper)" value={addBomUseCase} onChange={(e) => setAddBomUseCase(e.target.value)} />
                <input type="number" step="0.1" className="atelier-input sm:col-span-2 min-h-[38px] text-xs bg-white tabular-nums" placeholder="Qty" value={addBomQtyStr} onChange={(e) => setAddBomQtyStr(e.target.value)} />
                <Button type="button" variant="secondary" size="sm" className="sm:col-span-1" onClick={handleAddExtraBom}>Add</Button>
              </div>
            )}
          </div>

          {/* 4. Making / Operation Prices with Bargain Support */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="text-xs font-bold text-slate-ink">3. Making / Operation Prices (Edit &amp; Bargain)</div>
                <div className="text-[10px] text-slate-subtle">Compare Quoted Rate vs. Final Bargained Rate per 1 {unitLabel}.</div>
              </div>
              {livePricing.bargainSavings > 0 && (
                <Badge tone="sage">Saved {formatINR(livePricing.bargainSavings, 1)}/{unitLabel} bargaining</Badge>
              )}
            </div>

            <div className="space-y-1.5">
              {fees.map((f, idx) => {
                const fin = Number(f.finalStr) || 0;
                const q = Number(f.quotedStr) || 0;
                const saved = q > fin ? q - fin : 0;
                return (
                  <div key={f.id} className="grid grid-cols-12 gap-2 items-center bg-white rounded-lg p-2 border border-border-warm">
                    <input
                      className="atelier-input col-span-5 min-h-[36px] text-xs"
                      value={f.operation}
                      onChange={(e) => setFees((prev) => prev.map((x, i) => (i === idx ? { ...x, operation: e.target.value } : x)))}
                      placeholder="Operation"
                    />
                    <input
                      type="number"
                      className="atelier-input col-span-3 min-h-[36px] text-xs tabular-nums"
                      value={f.quotedStr}
                      onChange={(e) => setFees((prev) => prev.map((x, i) => (i === idx ? { ...x, quotedStr: e.target.value } : x)))}
                      placeholder="Ask ₹"
                      title="Initial quoted / asked making rate"
                    />
                    <div className="col-span-3 relative">
                      <input
                        type="number"
                        className="atelier-input min-h-[36px] text-xs tabular-nums font-semibold border-navy/30"
                        value={f.finalStr}
                        onChange={(e) => setFees((prev) => prev.map((x, i) => (i === idx ? { ...x, finalStr: e.target.value } : x)))}
                        placeholder="Final ₹"
                        title="Final bargained making rate"
                      />
                      {saved > 0 && <span className="absolute -top-2 right-1 bg-sage-bg text-sage-text text-[9px] px-1 rounded font-bold">−₹{saved}</span>}
                    </div>
                    <button type="button" onClick={() => setFees((prev) => prev.filter((x) => x.id !== f.id))} className="col-span-1 flex justify-center text-slate-subtle hover:text-terracotta-text">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input className="atelier-input flex-1 min-h-[36px] text-xs bg-white" placeholder="Add operation (e.g. Embroidery, Piping, Finishing)…" value={newOpName} onChange={(e) => setNewOpName(e.target.value)} />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (!newOpName.trim()) return;
                  setFees((prev) => [...prev, { id: generateId('df'), operation: newOpName.trim(), quotedStr: '', finalStr: '' }]);
                  setNewOpName('');
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Op
              </Button>
            </div>
          </div>

          {/* 5. LIVE PROFIT OVER 1 QUANTITY SUMMARY CARD */}
          <div className={`rounded-2xl border p-4 space-y-2 text-xs tabular-nums ${livePricing.profitPerPc >= 0 ? 'bg-sage-bg/50 border-sage-border' : 'bg-terracotta-bg/60 border-terracotta-border'}`}>
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-ink flex items-center gap-1.5 text-sm">
                <TrendingUp className="w-4 h-4 text-navy" /> Profit Summary (Per 1 {unitLabel})
              </span>
              <Badge tone={livePricing.profitPerPc >= 0 ? 'sage' : 'terracotta'}>
                {livePricing.marginPct.toFixed(1)}% margin
              </Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div className="bg-white/90 rounded-lg p-2">
                <div className="text-[10px] text-slate-subtle">Cloth Cost</div>
                <div className="font-bold text-slate-ink">{formatINR(livePricing.totalClothCost, 2)}</div>
              </div>
              <div className="bg-white/90 rounded-lg p-2">
                <div className="text-[10px] text-slate-subtle">Accessories &amp; Pack</div>
                <div className="font-bold text-slate-ink">{formatINR(livePricing.accessoriesCost, 2)}</div>
              </div>
              <div className="bg-white/90 rounded-lg p-2">
                <div className="text-[10px] text-slate-subtle">Total Making Price</div>
                <div className="font-bold text-slate-ink">{formatINR(livePricing.totalMakingCost, 2)}</div>
              </div>
              <div className="bg-white/90 rounded-lg p-2">
                <div className="text-[10px] text-slate-subtle">Total Cost / 1 {unitLabel}</div>
                <div className="font-bold text-navy">{formatINR(livePricing.totalCostPerPc, 2)}</div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-black/10 text-sm font-bold">
              <span className="text-slate-ink">Profit on 1 {unitLabel} (Sale ₹{livePricing.salePrice || 0} − Cost {formatINR(livePricing.totalCostPerPc, 2)})</span>
              <span className={livePricing.profitPerPc >= 0 ? 'text-sage-text' : 'text-terracotta-text'}>
                {formatINR(livePricing.profitPerPc, 2)}
              </span>
            </div>
          </div>

          {/* 6. Design Name & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Design Name</label>
              <input className="atelier-input" placeholder="e.g. Khaki Parade Pattern v1" value={designName} onChange={(e) => setDesignName(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Design Notes</label>
              <input className="atelier-input" placeholder="Piping, collar style, embroidery position…" value={designNotes} onChange={(e) => setDesignNotes(e.target.value)} />
            </div>
          </div>

          <Button variant="primary" className="w-full" onClick={handleSave}>
            {editingId ? 'Save Changes & Costing' : 'Save Product & Costing'}
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
