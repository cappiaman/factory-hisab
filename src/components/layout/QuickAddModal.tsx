import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FlaskConical,
  FolderPlus,
  Layers,
  PackagePlus,
  ReceiptText,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  Truck,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { useAuth, hasPermission, type FeatureKey } from '@/store/useAuthStore';
import { SheetModal } from '@/components/ui/Atelier';

interface QuickCreateItem {
  id: string;
  label: string;
  desc: string;
  to: string;
  feature?: FeatureKey;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
}

const QUICK_CREATE_ITEMS: QuickCreateItem[] = [
  { id: 'qc-project', label: 'New Project / Order', desc: 'Bulk order with sizes, tracksuits & separate top/bottom combos', to: '/projects/new', feature: 'projects', icon: FolderPlus, keywords: 'order project po buyer tracksuit uniform' },
  { id: 'qc-po', label: 'New Purchase Order (PO)', desc: 'Raise supplier PO for cloth, trims or packing & share on WhatsApp', to: '/ops?tab=po', feature: 'purchase_orders', icon: ShoppingCart, keywords: 'purchase order vendor supplier buy po' },
  { id: 'qc-product', label: 'New Product / Design', desc: 'Add unisex/free size/bundle product, size chart (cm/in) & profit', to: '/products', feature: 'products', icon: Layers, keywords: 'product design cap tshirt tracksuit size chart bom' },
  { id: 'qc-cloth', label: 'New Cloth / Fabric', desc: 'Add fabric with cloth code, quality, unit & rate ₹', to: '/store', feature: 'store', icon: Store, keywords: 'cloth fabric roll than meter lycra cotton' },
  { id: 'qc-supplier', label: 'New Supplier / Shop', desc: 'Shop photo, GPS geo-tag, alternate number, MOQ, items & GST bill', to: '/suppliers?new=1', feature: 'suppliers', icon: Store, keywords: 'supplier vendor shop photo geo location moq gst' },
  { id: 'qc-acc', label: 'New Accessory / Packing', desc: 'Add zippers, badges, buttons, polybags or cartons', to: '/store', feature: 'store', icon: PackagePlus, keywords: 'accessory trim zipper badge button polybag carton' },
  { id: 'qc-sample', label: 'New Sample (with Extra Cost)', desc: 'Duplicate a product, add sample cloth/tailor surcharge & post to P&L', to: '/ops?tab=sampling', feature: 'sampling', icon: FlaskConical, keywords: 'sample sampling proto pitch tender color cost' },
  { id: 'qc-expense', label: 'New Expense', desc: 'Log porter, freight, courier, electricity, repair or overhead ₹', to: '/bills', feature: 'bills', icon: Wallet, keywords: 'expense porter freight courier bill money spend' },
  { id: 'qc-bill', label: 'New Vendor Bill', desc: 'Enter supplier bill with deductions, receipt & payment status', to: '/bills', feature: 'bills', icon: ReceiptText, keywords: 'bill vendor invoice payment gst deduction' },
  { id: 'qc-cut', label: 'New Cut Plan', desc: 'Schedule cutting table, layers, sizes & marker efficiency', to: '/cutting', feature: 'cutting', icon: Scissors, keywords: 'cutting cut plan table layer' },
  { id: 'qc-aql', label: 'New Quality (AQL) Check', desc: 'Inspect batch lot size, sample, defects & pass rate', to: '/quality', feature: 'quality', icon: ShieldCheck, keywords: 'quality aql inspection defect dhu qc' },
  { id: 'qc-dispatch', label: 'New Dispatch / LR', desc: 'Log cartons shipped, transporter & tracking LR number', to: '/ops?tab=dispatch', feature: 'dispatch', icon: Truck, keywords: 'dispatch ship delivery carton lr transporter' },
  { id: 'qc-team', label: 'New Team Member / Login ID', desc: 'Add worker Aadhaar/bank details or create Login ID & permissions', to: '/hr', feature: 'hr', icon: UserPlus, keywords: 'worker staff team login user tailor partner manager ca' },
];

export const QuickAddModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return QUICK_CREATE_ITEMS.filter((item) => {
      if (item.feature && !hasPermission(currentUser, item.feature)) return false;
      if (!q) return true;
      return `${item.label} ${item.desc} ${item.keywords}`.toLowerCase().includes(q);
    });
  }, [query, currentUser]);

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="What do you want to add?"
      subtitle="Search or pick any new entry to open it directly."
      maxWidthClass="md:max-w-lg"
    >
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-navy absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          className="atelier-input pl-10"
          placeholder="Search: order, PO, cloth, accessory, sample, expense, bill…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[58dvh] overflow-y-auto pr-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onClose();
                setQuery('');
                navigate(item.to);
              }}
              className="flex items-start gap-2.5 p-3 rounded-xl border border-border-warm bg-white hover:bg-navy-soft/60 hover:border-navy/35 text-left transition min-h-[60px] group"
            >
              <span className="w-8 h-8 rounded-lg bg-navy-soft text-navy flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-bold text-slate-ink flex items-center justify-between gap-1">
                  <span className="truncate">{item.label}</span>
                  <ArrowRight className="w-3 h-3 text-navy opacity-0 group-hover:opacity-100 shrink-0 transition" />
                </div>
                <div className="text-[11px] text-slate-subtle leading-snug mt-0.5 line-clamp-2">
                  {item.desc}
                </div>
              </div>
            </button>
          );
        })}
        {items.length === 0 && (
          <p className="sm:col-span-2 text-center text-xs text-slate-subtle py-6">
            No matching option for &ldquo;{query}&rdquo;.
          </p>
        )}
      </div>
    </SheetModal>
  );
};
