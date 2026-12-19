import { BarChart3, Boxes, Banknote, HardHat, LineChart, PiggyBank, Plus, ShoppingCart, Truck, Warehouse, NotebookPen, Landmark, ArrowLeftRight } from "lucide-react";
import type { QuickSection } from "./quickOpen";

/** Khoroch page: every button for writing down and reading the money the company spends day to day. */
export const KHOROCH_PAGE_SECTIONS: QuickSection[] = [
  {
    title: "Most used",
    blurb: "The spending jobs done every day. The first three write the entry right on one screen.",
    items: [
      { id: "k-today", label: "Write today's khoroch", hint: "Labour, transport, food… amount, cash or bank, save", icon: NotebookPen, need: "none", href: "/admin/daily?mode=expense", permission: "finance.manage" },
      { id: "k-labour", label: "Pay a mistri / labour team", hint: "Money given to a contractor", icon: HardHat, need: "none", href: "/admin/daily?mode=contractor", permission: "construction.manage" },
      { id: "k-project", label: "Write khoroch for one project", hint: "Choose the project, the entry screen opens on it", icon: NotebookPen, need: "project", href: "/admin/daily?mode=expense&project={id}", permission: "finance.manage" },
      { id: "k-list", label: "All expenses", hint: "Every cost on record, search and filter", icon: PiggyBank, need: "none", href: "/admin/finance/expenses", permission: "finance.view" },
      { id: "k-full", label: "Add an expense (full form)", hint: "With phase, building, vendor, invoice number", icon: Plus, need: "none", href: "/admin/finance/expenses/new", permission: "finance.manage" },
      { id: "k-day", label: "Today's khata", hint: "What was spent and received today, cash and bank", icon: Banknote, need: "none", href: "/admin/daily", permission: "finance.manage" },
    ],
  },
  {
    title: "Khoroch of one project",
    blurb: "Choose the project to see its spending, its budget and where the money went.",
    items: [
      { id: "kp-list", label: "Expenses — this project", hint: "The expenses list filtered to the project", icon: PiggyBank, need: "project", href: "/admin/finance/expenses?projectId={id}", permission: "finance.view" },
      { id: "kp-tab", label: "Expenses (project tab)", hint: "What this project spent", icon: PiggyBank, need: "project", href: "/admin/projects/{id}/expenses", permission: "finance.view" },
      { id: "kp-finance", label: "Project finance & budget", hint: "Budget against what was actually spent", icon: Landmark, need: "project", href: "/admin/projects/{id}/finance", permission: "finance.view" },
      { id: "kp-labour", label: "Pay labour — this project", hint: "Entry screen opens on the project, labour tab", icon: HardHat, need: "project", href: "/admin/daily?mode=contractor&project={id}", permission: "construction.manage" },
      { id: "kp-reports", label: "Project reports", hint: "Numbers for this project", icon: BarChart3, need: "project", href: "/admin/projects/{id}/reports", permission: "reports.view" },
    ],
  },
  {
    title: "Labour & contractors",
    blurb: "Who you pay to build, and what each was paid.",
    items: [
      { id: "kc-list", label: "Contractors", hint: "Builders and labour teams", icon: HardHat, need: "none", href: "/admin/construction/contractors", permission: "construction.view" },
      { id: "kc-report", label: "Contractor payments report", hint: "What each contractor was paid", icon: HardHat, need: "none", href: "/admin/finance/reports/contractor-payments", permission: "reports.view" },
    ],
  },
  {
    title: "Accounts & reports",
    blurb: "Where the cash and bank money sits, and where it went.",
    items: [
      { id: "kr-accounts", label: "Accounts", hint: "Cash and bank accounts", icon: Banknote, need: "none", href: "/admin/finance/accounts", permission: "finance.view" },
      { id: "kr-cash", label: "Cash flow", hint: "Money in and out", icon: ArrowLeftRight, need: "none", href: "/admin/finance/reports/cash-flow", permission: "reports.view" },
      { id: "kr-cat", label: "Spending by category", hint: "Labour, transport, material… how much each", icon: LineChart, need: "none", href: "/admin/finance/reports/categories", permission: "reports.view" },
      { id: "kr-all", label: "All finance reports", hint: "The reports index", icon: BarChart3, need: "none", href: "/admin/finance/reports", permission: "reports.view" },
    ],
  },
];

/** Materials page: buying, receiving and counting materials. */
export const MATERIALS_PAGE_SECTIONS: QuickSection[] = [
  {
    title: "Most used",
    blurb: "The material jobs done every day. The first two write the entry right on one screen: quantity × rate = total.",
    items: [
      { id: "ma-today", label: "Write a material bought", hint: "Material, quantity, rate, shop, paid or baki", icon: NotebookPen, need: "none", href: "/admin/daily?mode=material", permission: "procurement.manage" },
      { id: "ma-project", label: "Material bought for one project", hint: "Choose the project, the entry screen opens on it", icon: NotebookPen, need: "project", href: "/admin/daily?mode=material&project={id}", permission: "procurement.manage" },
      { id: "ma-purchases", label: "All purchases", hint: "Every material bought, paid or not", icon: ShoppingCart, need: "none", href: "/admin/procurement/purchases", permission: "procurement.view" },
      { id: "ma-full", label: "Record a purchase (full form)", hint: "With invoice number, phase and notes", icon: Plus, need: "none", href: "/admin/procurement/purchases/new", permission: "procurement.manage" },
      { id: "ma-stock", label: "Stock", hint: "What is in store right now", icon: Warehouse, need: "none", href: "/admin/procurement/stock", permission: "procurement.view" },
      { id: "ma-materials", label: "Materials list", hint: "Cement, rod, sand… and their units", icon: Boxes, need: "none", href: "/admin/procurement/materials", permission: "procurement.view" },
    ],
  },
  {
    title: "Materials of one project",
    blurb: "Choose the project to see what was bought and what is in its store.",
    items: [
      { id: "mp-bought", label: "Purchases — this project", hint: "The purchases list filtered to the project", icon: ShoppingCart, need: "project", href: "/admin/procurement/purchases?projectId={id}", permission: "procurement.view" },
      { id: "mp-tab", label: "Materials (project tab)", hint: "Materials and stock of the project", icon: Boxes, need: "project", href: "/admin/projects/{id}/materials", permission: "procurement.view" },
    ],
  },
  {
    title: "Store & stock",
    blurb: "When goods arrive and when they are used.",
    items: [
      { id: "ms-stock", label: "Stock", hint: "Current quantity of every material", icon: Warehouse, need: "none", href: "/admin/procurement/stock", permission: "procurement.view" },
      { id: "ms-ledger", label: "Stock ledger", hint: "Every move in and out", icon: LineChart, need: "none", href: "/admin/procurement/stock/ledger", permission: "procurement.view" },
      { id: "ms-move", label: "Record a stock movement", hint: "Material used, returned or moved", icon: Plus, need: "none", href: "/admin/procurement/stock/new", permission: "procurement.manage" },
    ],
  },
  {
    title: "Materials & shops",
    blurb: "The lists that the entry screen picks from. New ones can also be typed in on the spot.",
    items: [
      { id: "mm-new", label: "New material", hint: "Add a material and its unit", icon: Plus, need: "none", href: "/admin/procurement/materials/new", permission: "procurement.manage" },
      { id: "mm-vendors", label: "Vendors (shops & suppliers)", hint: "Who you buy from", icon: Truck, need: "none", href: "/admin/procurement", permission: "procurement.view" },
      { id: "mm-vendor-new", label: "New vendor", hint: "Add a shop or supplier", icon: Plus, need: "none", href: "/admin/procurement/new", permission: "procurement.manage" },
      { id: "mm-spend", label: "Money spent on materials", hint: "Spending by category report", icon: PiggyBank, need: "none", href: "/admin/finance/reports/categories", permission: "reports.view" },
    ],
  },
];
