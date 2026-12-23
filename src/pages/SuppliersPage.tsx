import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Camera,
  ExternalLink,
  MapPin,
  MessageCircle,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Search,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { formatINR, generateId } from '@/lib/format';
import type { SupplierExpectedProduct, Vendor } from '@/types/erp';
import { Badge, Button, Card, PageHeader, SheetModal, StatCard } from '@/components/ui/Atelier';

const SUPPLIER_TYPE_PRESETS = [
  'Tracksuit Fabric',
  'T-Shirt Cotton / Lycra',
  'Uniform Cloth',
  'Rib & Collar',
  'Zippers & Runners',
  'Badges & Buttons',
  'Thread & Elastic',
  'Polybags & Cartons',
  'Embroidery / Print',
  'Stitching Job-Work',
  'Transport',
];

export const SuppliersPage: React.FC = () => {
  const { state, addVendor, updateVendor, deleteVendor, pushToast } = useERP();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [gstFilter, setGstFilter] = useState<'all' | 'gst' | 'no_gst'>('all');
  const [catFilter, setCatFilter] = useState('All');

  // Add / Edit Modal state
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [shopPhotoUrl, setShopPhotoUrl] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [altContactName, setAltContactName] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [category, setCategory] = useState<Vendor['category']>('Fabric Supplier');
  const [supplierType, setSupplierType] = useState('');
  const [moq, setMoq] = useState('');
  const [gstBillAvailable, setGstBillAvailable] = useState(true);
  const [gstin, setGstin] = useState('');
  const [stateName, setStateName] = useState('');
  const [address, setAddress] = useState('');
  const [geoLat, setGeoLat] = useState('');
  const [geoLng, setGeoLng] = useState('');
  const [geoMapUrl, setGeoMapUrl] = useState('');
  const [geoBusy, setGeoBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [expectedProducts, setExpectedProducts] = useState<SupplierExpectedProduct[]>([]);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('meters');

  const openAddModal = () => {
    setEditingId(null);
    setShopPhotoUrl('');
    setName('');
    setPhone('');
    setAltContactName('');
    setAltPhone('');
    setCategory('Fabric Supplier');
    setSupplierType('');
    setMoq('');
    setGstBillAvailable(true);
    setGstin('');
    setStateName('');
    setAddress('');
    setGeoLat('');
    setGeoLng('');
    setGeoMapUrl('');
    setNotes('');
    setExpectedProducts([]);
    setNewProdName('');
    setNewProdPrice('');
    setNewProdUnit('meters');
    setOpen(true);
  };

  const openEditModal = (v: Vendor) => {
    setEditingId(v.id);
    setShopPhotoUrl(v.shopPhotoUrl || '');
    setName(v.name);
    setPhone(v.phone || '');
    setAltContactName(v.altContactName || '');
    setAltPhone(v.altPhone || '');
    setCategory(v.category);
    setSupplierType(v.supplierType || '');
    setMoq(v.moq || '');
    setGstBillAvailable(v.gstBillAvailable !== undefined ? v.gstBillAvailable : Boolean(v.gstin));
    setGstin(v.gstin || '');
    setStateName(v.state || '');
    setAddress(v.address || '');
    setGeoLat(v.geoTag?.lat !== undefined ? String(v.geoTag.lat) : '');
    setGeoLng(v.geoTag?.lng !== undefined ? String(v.geoTag.lng) : '');
    setGeoMapUrl(v.geoTag?.mapUrl || '');
    setNotes(v.notes || '');
    setExpectedProducts(v.expectedProducts ? [...v.expectedProducts] : []);
    setNewProdName('');
    setNewProdPrice('');
    setNewProdUnit('meters');
    setOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openAddModal();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setShopPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureGeoTag = () => {
    if (!navigator.geolocation) {
      pushToast({ title: 'GPS not supported in this browser', tone: 'warning' });
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setGeoLat(String(lat));
        setGeoLng(String(lng));
        setGeoMapUrl(`https://www.google.com/maps?q=${lat},${lng}`);
        setGeoBusy(false);
        pushToast({ title: `Captured GPS location (${lat}, ${lng})`, tone: 'success' });
      },
      (err) => {
        setGeoBusy(false);
        pushToast({
          title: 'Could not get GPS location',
          description: err.message || 'Allow location access or paste a Google Maps link.',
          tone: 'warning',
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleAddExpectedProduct = () => {
    if (!newProdName.trim()) return;
    setExpectedProducts((prev) => [
      ...prev,
      {
        id: generateId('sp'),
        name: newProdName.trim(),
        expectedPrice: Number(newProdPrice) || 0,
        unit: newProdUnit,
      },
    ]);
    setNewProdName('');
    setNewProdPrice('');
  };

  const handleSave = () => {
    if (!name.trim()) {
      pushToast({ title: 'Enter supplier name', tone: 'warning' });
      return;
    }
    // Auto-include any pending expected product row the user typed without clicking Add
    const finalExpected = [...expectedProducts];
    if (newProdName.trim()) {
      finalExpected.push({
        id: generateId('sp'),
        name: newProdName.trim(),
        expectedPrice: Number(newProdPrice) || 0,
        unit: newProdUnit,
      });
    }

    const latNum = geoLat.trim() !== '' ? Number(geoLat) : undefined;
    const lngNum = geoLng.trim() !== '' ? Number(geoLng) : undefined;
    const derivedMapUrl =
      geoMapUrl.trim() ||
      (latNum !== undefined && lngNum !== undefined && !Number.isNaN(latNum) && !Number.isNaN(lngNum)
        ? `https://www.google.com/maps?q=${latNum},${lngNum}`
        : undefined);

    const payload: Partial<Vendor> = {
      name: name.trim(),
      phone: phone.trim(),
      altContactName: altContactName.trim() || undefined,
      altPhone: altPhone.trim() || undefined,
      category,
      supplierType: supplierType.trim() || undefined,
      moq: moq.trim() || undefined,
      gstBillAvailable,
      gstin: gstBillAvailable ? gstin.trim().toUpperCase() : '',
      state: stateName.trim(),
      address: address.trim() || undefined,
      shopPhotoUrl: shopPhotoUrl || undefined,
      geoTag:
        derivedMapUrl || latNum !== undefined || lngNum !== undefined
          ? {
              lat: latNum !== undefined && !Number.isNaN(latNum) ? latNum : undefined,
              lng: lngNum !== undefined && !Number.isNaN(lngNum) ? lngNum : undefined,
              mapUrl: derivedMapUrl,
            }
          : undefined,
      expectedProducts: finalExpected,
      notes: notes.trim() || undefined,
    };

    if (editingId) {
      updateVendor(editingId, payload);
    } else {
      addVendor({
        name: name.trim(),
        category,
        phone: phone.trim(),
        gstin: gstBillAvailable ? gstin.trim().toUpperCase() : '',
        upiOrBank: '',
        state: stateName.trim(),
        ...payload,
      });
    }
    setOpen(false);
    setEditingId(null);
  };

  const suppliers = state.vendors;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      const hasGst = s.gstBillAvailable !== undefined ? s.gstBillAvailable : Boolean(s.gstin);
      if (gstFilter === 'gst' && !hasGst) return false;
      if (gstFilter === 'no_gst' && hasGst) return false;
      if (catFilter !== 'All' && s.category !== catFilter) return false;
      if (!q) return true;
      const prodText = (s.expectedProducts || []).map((p) => p.name).join(' ');
      return `${s.name} ${s.phone} ${s.altContactName || ''} ${s.altPhone || ''} ${s.supplierType || ''} ${s.moq || ''} ${s.state} ${s.address || ''} ${s.gstin} ${prodText}`
        .toLowerCase()
        .includes(q);
    });
  }, [suppliers, search, gstFilter, catFilter]);

  const gstYesCount = suppliers.filter((s) =>
    s.gstBillAvailable !== undefined ? s.gstBillAvailable : Boolean(s.gstin)
  ).length;
  const geoTaggedCount = suppliers.filter((s) => Boolean(s.geoTag?.mapUrl || s.geoTag?.lat)).length;
  const totalExpectedItems = suppliers.reduce(
    (sum, s) => sum + (s.expectedProducts?.length || 0),
    0
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers Directory"
        subtitle="Shop photos, geo-tag locations, worker/alternate numbers, items sold, MOQ, expected buy prices (₹) & GST bill status."
        actions={
          <Button variant="primary" onClick={openAddModal}>
            <Plus className="w-4 h-4" /> Add Supplier
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total Suppliers"
          value={`${suppliers.length}`}
          sublabel="Synced with Vendors & Bills"
          tone="navy"
          icon={<Store className="w-4 h-4" />}
        />
        <StatCard
          label="GST Bill Available"
          value={`${gstYesCount}`}
          sublabel={`${suppliers.length - gstYesCount} without GST bill`}
          tone="sage"
        />
        <StatCard
          label="Geo-Tagged Shops"
          value={`${geoTaggedCount}`}
          sublabel="With Google Maps pin"
          tone="ochre"
          icon={<MapPin className="w-4 h-4" />}
        />
        <StatCard
          label="Expected Buy Items"
          value={`${totalExpectedItems}`}
          sublabel="Products & target prices"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="atelier-input pl-10 min-h-[40px]"
            placeholder="Search supplier, phone, item sold, MOQ, city…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="atelier-input w-auto min-h-[40px] text-xs"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="All">All Categories</option>
          <option value="Fabric Supplier">Fabric Supplier</option>
          <option value="Trim & Packing">Trim &amp; Packing</option>
          <option value="Job-Work Karigar">Job-Work Karigar</option>
          <option value="Transport / Misc">Transport / Misc</option>
        </select>
        <div className="inline-flex rounded-full border border-border-warm bg-white p-0.5 text-xs">
          {[
            { id: 'all', label: 'All' },
            { id: 'gst', label: 'GST Bill' },
            { id: 'no_gst', label: 'No GST' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setGstFilter(f.id as typeof gstFilter)}
              className={`px-3 py-1.5 rounded-full font-medium transition ${
                gstFilter === f.id ? 'bg-navy text-white' : 'text-slate-muted'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Supplier Cards */}
      {filtered.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <Store className="w-8 h-8 text-slate-subtle mx-auto" />
          <p className="text-sm text-slate-muted">
            {suppliers.length === 0
              ? 'No suppliers saved yet. Add your first supplier with shop photo, GPS pin, MOQ, expected items & GST bill status.'
              : 'No suppliers match your current search/filter.'}
          </p>
          <Button variant="primary" size="sm" onClick={openAddModal}>
            <Plus className="w-4 h-4" /> Add First Supplier
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => {
            const hasGst = s.gstBillAvailable !== undefined ? s.gstBillAvailable : Boolean(s.gstin);
            const mapHref =
              s.geoTag?.mapUrl ||
              (s.geoTag?.lat !== undefined && s.geoTag?.lng !== undefined
                ? `https://www.google.com/maps?q=${s.geoTag.lat},${s.geoTag.lng}`
                : '');
            const cleanPhone = (s.phone || '').replace(/[^\d]/g, '');

            return (
              <Card key={s.id} padded={false} className="overflow-hidden flex flex-col">
                {/* Shop Photo */}
                <div className="h-[155px] w-full bg-linen border-b border-border-warm relative overflow-hidden">
                  {s.shopPhotoUrl ? (
                    <img
                      src={s.shopPhotoUrl}
                      alt={`${s.name} shop`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-subtle gap-1">
                      <Store className="w-7 h-7" />
                      <span className="text-xs">No shop photo yet</span>
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    <Badge tone={hasGst ? 'sage' : 'ochre'}>
                      {hasGst ? 'GST Bill: Yes' : 'GST Bill: No'}
                    </Badge>
                    <Badge tone="linen">{s.category}</Badge>
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(s)}
                      className="w-8 h-8 rounded-full bg-white/95 hover:bg-navy-soft text-navy flex items-center justify-center shadow-sm transition"
                      title="Edit supplier"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteVendor(s.id)}
                      className="w-8 h-8 rounded-full bg-white/95 hover:bg-terracotta-bg text-slate-subtle hover:text-terracotta-text flex items-center justify-center shadow-sm transition"
                      title="Delete supplier"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Details */}
                <div className="p-4 flex-1 flex flex-col space-y-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-ink leading-tight">{s.name}</h3>
                    {s.supplierType && (
                      <p className="text-xs font-medium text-navy mt-0.5">{s.supplierType}</p>
                    )}
                    {s.gstin && (
                      <p className="text-[11px] text-slate-subtle mt-0.5 uppercase">GSTIN: {s.gstin}</p>
                    )}
                  </div>

                  {/* Contact Numbers */}
                  <div className="rounded-xl bg-canvas border border-border-warm p-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-slate-ink font-medium truncate">
                        <Phone className="w-3.5 h-3.5 text-navy shrink-0" />
                        {s.phone || 'No phone'}
                      </span>
                      {cleanPhone && (
                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={`tel:${s.phone}`}
                            className="px-2 py-0.5 rounded-md bg-white border border-border-warm text-[10px] font-semibold text-navy"
                          >
                            Call
                          </a>
                          <a
                            href={`https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-0.5 rounded-md bg-sage-bg text-sage-text text-[10px] font-semibold inline-flex items-center gap-0.5"
                          >
                            <MessageCircle className="w-3 h-3" /> WA
                          </a>
                        </div>
                      )}
                    </div>
                    {(s.altContactName || s.altPhone) && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-border-warm/70 text-[11px] text-slate-muted">
                        <span className="flex items-center gap-1.5 truncate">
                          <User className="w-3 h-3 shrink-0" />
                          {s.altContactName ? `${s.altContactName}: ` : 'Alt: '}
                          <strong className="text-slate-ink">{s.altPhone || '—'}</strong>
                        </span>
                        {s.altPhone && (
                          <a
                            href={`tel:${s.altPhone}`}
                            className="text-[10px] font-semibold text-navy hover:underline shrink-0"
                          >
                            Call
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* MOQ & Location */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-border-warm px-2.5 py-2">
                      <div className="text-[10px] text-slate-subtle">MOQ Expectation</div>
                      <div className="font-semibold text-slate-ink truncate mt-0.5">
                        {s.moq || 'Not specified'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border-warm px-2.5 py-2">
                      <div className="text-[10px] text-slate-subtle">Location</div>
                      {mapHref ? (
                        <a
                          href={mapHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-navy hover:underline inline-flex items-center gap-1 mt-0.5 text-[11px]"
                        >
                          <MapPin className="w-3 h-3 shrink-0" /> Open Map
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                        </a>
                      ) : (
                        <div className="font-medium text-slate-muted truncate mt-0.5">
                          {s.state || s.address || 'No pin'}
                        </div>
                      )}
                    </div>
                  </div>

                  {s.address && (
                    <p className="text-[11px] text-slate-subtle line-clamp-2">{s.address}</p>
                  )}

                  {/* Expected Products & Prices */}
                  {s.expectedProducts && s.expectedProducts.length > 0 && (
                    <div className="space-y-1 text-xs mt-auto pt-2 border-t border-border-warm">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-muted">
                        Expected Products &amp; Target Prices ({s.expectedProducts.length})
                      </div>
                      <div className="space-y-1 max-h-[110px] overflow-y-auto pr-1">
                        {s.expectedProducts.map((p) => (
                          <div key={p.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate text-slate-ink">{p.name}</span>
                            <span className="font-semibold text-navy tabular-nums shrink-0">
                              {formatINR(p.expectedPrice, 0)}/{p.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full mt-auto"
                    onClick={() => openEditModal(s)}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit Supplier
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Supplier Modal */}
      <SheetModal
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? 'Edit Supplier' : 'Add New Supplier'}
        subtitle="Capture shop photo, GPS geo-tag, worker/alternate number, items sold, MOQ, expected buy prices (₹) & GST bill info."
        maxWidthClass="md:max-w-2xl"
      >
        <div className="space-y-4">
          {/* Shop Photo + Name + Primary Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="atelier-label">Shop Photo</label>
              <label className="flex flex-col items-center justify-center gap-1 rounded-[12px] border border-dashed border-border-strong bg-canvas cursor-pointer hover:bg-linen/60 transition text-[11px] text-slate-muted h-[108px] overflow-hidden relative">
                {shopPhotoUrl ? (
                  <img
                    src={shopPhotoUrl}
                    alt="Shop preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <Camera className="w-5 h-5 text-navy" />
                    <span className="text-center px-2">Snap / Upload Shop Photo</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
              </label>
              {shopPhotoUrl && (
                <button
                  type="button"
                  onClick={() => setShopPhotoUrl('')}
                  className="text-[10px] font-semibold text-terracotta-text hover:underline mt-1"
                >
                  Remove photo
                </button>
              )}
            </div>

            <div className="sm:col-span-2 space-y-2.5">
              <div>
                <label className="atelier-label">Supplier / Shop Name *</label>
                <input
                  className="atelier-input"
                  placeholder="e.g. Gupta Fabrics & Trims"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="atelier-label">Owner / Main Phone</label>
                  <input
                    type="tel"
                    className="atelier-input tabular-nums"
                    placeholder="+91 98..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="atelier-label">Category</label>
                  <select
                    className="atelier-input"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Vendor['category'])}
                  >
                    <option value="Fabric Supplier">Fabric Supplier</option>
                    <option value="Trim & Packing">Trim &amp; Packing</option>
                    <option value="Job-Work Karigar">Job-Work Karigar</option>
                    <option value="Transport / Misc">Transport / Misc</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Worker / Alternate Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Worker / Alternate Person Name</label>
              <input
                className="atelier-input"
                placeholder="e.g. Ramesh (Manager / Counter Boy)"
                value={altContactName}
                onChange={(e) => setAltContactName(e.target.value)}
              />
            </div>
            <div>
              <label className="atelier-label">Worker / Alternate Phone Number</label>
              <input
                type="tel"
                className="atelier-input tabular-nums"
                placeholder="+91 98..."
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value)}
              />
            </div>
          </div>

          {/* Type of Supplier (Items He Sells) + MOQ */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="atelier-label">Type of Supplier / Items He Sells</label>
                <input
                  className="atelier-input bg-white"
                  placeholder="e.g. Tracksuit Lycra, Cotton Jersey, Zippers, Elastic"
                  value={supplierType}
                  onChange={(e) => setSupplierType(e.target.value)}
                />
              </div>
              <div>
                <label className="atelier-label">MOQ Expectation</label>
                <input
                  className="atelier-input bg-white"
                  placeholder="e.g. 500 m / 1 roll / 200 pcs"
                  value={moq}
                  onChange={(e) => setMoq(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUPPLIER_TYPE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setSupplierType((prev) =>
                      prev.toLowerCase().includes(preset.toLowerCase())
                        ? prev
                        : prev.trim()
                        ? `${prev.trim()}, ${preset}`
                        : preset
                    )
                  }
                  className="px-2 py-0.5 rounded-full border border-border-warm bg-white hover:border-navy/40 hover:text-navy text-[10px] font-medium text-slate-muted transition"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Geo-Tag Location & Address */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-ink flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-navy" /> Shop Geo-Tag Location
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCaptureGeoTag}
                disabled={geoBusy}
              >
                <Navigation className="w-3.5 h-3.5" />
                {geoBusy ? 'Getting GPS…' : 'Use My Current GPS Location'}
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="atelier-label text-[10px]">Latitude</label>
                <input
                  className="atelier-input bg-white min-h-[38px] text-xs tabular-nums"
                  placeholder="e.g. 28.6562"
                  value={geoLat}
                  onChange={(e) => setGeoLat(e.target.value)}
                />
              </div>
              <div>
                <label className="atelier-label text-[10px]">Longitude</label>
                <input
                  className="atelier-input bg-white min-h-[38px] text-xs tabular-nums"
                  placeholder="e.g. 77.2300"
                  value={geoLng}
                  onChange={(e) => setGeoLng(e.target.value)}
                />
              </div>
              <div>
                <label className="atelier-label text-[10px]">City / State</label>
                <input
                  className="atelier-input bg-white min-h-[38px] text-xs"
                  placeholder="e.g. Gandhi Nagar, Delhi"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </div>
            </div>
            <input
              className="atelier-input bg-white min-h-[38px] text-xs"
              placeholder="Paste Google Maps share link (optional)"
              value={geoMapUrl}
              onChange={(e) => setGeoMapUrl(e.target.value)}
            />
            <input
              className="atelier-input bg-white min-h-[38px] text-xs"
              placeholder="Full shop address / gali / landmark"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          {/* Expected Products & Target Prices (₹) */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-2.5">
            <div className="text-xs font-bold text-slate-ink">
              Products Expected to Buy &amp; Expected Price ({expectedProducts.length})
            </div>

            {expectedProducts.length > 0 && (
              <div className="space-y-1.5">
                {expectedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 bg-white rounded-lg px-3 py-2 border border-border-warm text-xs"
                  >
                    <span className="font-medium text-slate-ink truncate flex-1">{p.name}</span>
                    <span className="font-bold text-navy tabular-nums shrink-0">
                      {formatINR(p.expectedPrice, 0)} / {p.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpectedProducts((prev) => prev.filter((x) => x.id !== p.id))
                      }
                      className="text-slate-subtle hover:text-terracotta-text"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                className="atelier-input bg-white sm:col-span-5 min-h-[38px] text-xs"
                placeholder="Product (e.g. NS Lycra Navy)"
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
              />
              <input
                type="number"
                className="atelier-input bg-white sm:col-span-3 min-h-[38px] text-xs tabular-nums"
                placeholder="Expected ₹"
                value={newProdPrice}
                onChange={(e) => setNewProdPrice(e.target.value)}
              />
              <select
                className="atelier-input bg-white sm:col-span-2 min-h-[38px] text-xs"
                value={newProdUnit}
                onChange={(e) => setNewProdUnit(e.target.value)}
              >
                <option value="meters">meters</option>
                <option value="kg">kg</option>
                <option value="pcs">pcs</option>
                <option value="rolls">rolls</option>
                <option value="cones">cones</option>
                <option value="boxes">boxes</option>
                <option value="sets">sets</option>
              </select>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="sm:col-span-2"
                onClick={handleAddExpectedProduct}
              >
                + Add
              </Button>
            </div>
          </div>

          {/* GST Bill Available or Not */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-ink">GST Bill Available?</span>
              <div className="inline-flex rounded-full border border-border-warm bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setGstBillAvailable(true)}
                  className={`px-3.5 py-1 rounded-full font-semibold transition ${
                    gstBillAvailable ? 'bg-sage-text text-white' : 'text-slate-muted'
                  }`}
                >
                  Yes — GST Bill
                </button>
                <button
                  type="button"
                  onClick={() => setGstBillAvailable(false)}
                  className={`px-3.5 py-1 rounded-full font-semibold transition ${
                    !gstBillAvailable ? 'bg-ochre-text text-white' : 'text-slate-muted'
                  }`}
                >
                  No — Without GST
                </button>
              </div>
            </div>
            {gstBillAvailable && (
              <input
                className="atelier-input bg-white uppercase min-h-[38px] text-xs"
                placeholder="GST Number / GSTIN (optional, e.g. 07ABCDE1234F1Z5)"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
              />
            )}
          </div>

          <div>
            <label className="atelier-label">Notes (Payment Terms, Delivery Time, Behavior)</label>
            <textarea
              className="atelier-input min-h-[64px] text-xs"
              placeholder="e.g. Cash on delivery, 2-day dispatch, good finishing…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <Button variant="primary" className="w-full" onClick={handleSave}>
            {editingId ? 'Save Supplier Changes' : 'Save Supplier'}
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
