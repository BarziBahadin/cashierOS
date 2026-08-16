import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Languages } from "lucide-react";

export type Language = "en" | "ckb";

const ckb: Record<string, string> = {
  IQD: "دینار",
  "IQD — Iraqi dinar": "دینار — دیناری عێراقی",
  Dashboard: "داشبۆرد",
  POS: "فرۆشتن",
  Orders: "داواکارییەکان",
  Menu: "مینیو",
  Inventory: "کۆگا",
  Purchases: "کڕینەکان",
  Accounting: "ژمێریاری",
  Shifts: "شەفتەکان",
  Users: "بەکارهێنەران",
  Printers: "چاپکەرەکان",
  "System Logs": "تۆمارەکانی سیستەم",
  "Audit Logs": "تۆمارەکانی پشکنین",
  "Backup & Restore": "پاڵپشت و گەڕاندنەوە",
  Settings: "ڕێکخستنەکان",
  "Expand sidebar": "مینیوەکە فراوان بکە",
  "Collapse sidebar": "مینیوەکە بچووک بکە",
  "Log out": "چوونەدەرەوە",
  ADMINISTRATION: "بەڕێوەبردن",
  "FIRST RUN": "یەکەم بەکارهێنان",
  "OFFLINE RESTAURANT SYSTEM": "سیستەمی ئۆفلاینی چێشتخانە",
  "Welcome to cashierOS": "بەخێربێیت بۆ cashierOS",
  "Sign in": "چوونەژوورەوە",
  Username: "ناوی بەکارهێنەر",
  "Password or PIN": "وشەی نهێنی یان PIN",
  "Open cashierOS": "cashierOS بکەرەوە",
  "Checking…": "پشکنین…",
  "Local system ready": "سیستەمی ناوخۆیی ئامادەیە",
  "Your data never leaves this device.": "داتاکانت لەم ئامێرە دەرناچن.",
  "Fast service.": "خزمەتگوزاریی خێرا.",
  "Clear numbers.": "ژمارەی ڕوون.",
  "Orders, stock, cash and printers—working together even when the internet does not.":
    "داواکاری، کۆگا، پارە و چاپکەرەکان پێکەوە کار دەکەن تەنانەت بەبێ ئینتەرنێت.",
  "Restaurant name": "ناوی چێشتخانە",
  "Your name": "ناوی تۆ",
  "Manager name": "ناوی بەڕێوەبەر",
  "Admin username": "ناوی بەکارهێنەری بەڕێوەبەر",
  "Admin password": "وشەی نهێنی بەڕێوەبەر",
  Currency: "دراو",
  "Service charge (%)": "کرێی خزمەتگوزاری (%)",
  "Complete setup": "ڕێکخستن تەواو بکە",
  "Creating secure database…": "دروستکردنی بنکەدراوەی پارێزراو…",
  "Set up the restaurant and first administrator. Everything stays on this computer.":
    "چێشتخانە و یەکەم بەڕێوەبەر ڕێکبخە. هەموو شتێک لەم کۆمپیوتەرە دەمێنێتەوە.",
  MENU: "مینیو",
  "ORDER STATION": "وێستگەی داواکاری",
  "Search products…": "گەڕان بەدوای بەرهەم…",
  "Shift open": "شەفت کراوەتەوە",
  "Shift required": "پێویستی بە شەفتە",
  "OUT OF STOCK": "لە کۆگا نەماوە",
  "No products in this category": "هیچ بەرهەمێک لەم بەشەدا نییە",
  "An administrator can add items in Menu.":
    "بەڕێوەبەر دەتوانێت لە مینیو بەرهەم زیاد بکات.",
  "CURRENT ORDER": "داواکاریی ئێستا",
  items: "دانە",
  Clear: "پاککردنەوە",
  "Your order is empty": "داواکارییەکەت بەتاڵە",
  "Tap a product to add it.": "بۆ زیادکردن لەسەر بەرهەمێک بکە.",
  Subtotal: "کۆی لاوەکی",
  Service: "خزمەتگوزاری",
  Total: "کۆی گشتی",
  "Complete cash sale": "فرۆشتنی نەقدی تەواو بکە",
  Sell: "فرۆشتن",
  "Selling…": "فرۆشتن…",
  "Completing…": "تەواوکردن…",
  "Open shift": "شەفت بکەرەوە",
  "Open cashier shift": "شەفتی کاشێر بکەرەوە",
  "Opening cash (IQD)": "پارەی سەرەتایی (دینار)",
  "CASH DRAWER": "سندوقی پارە",
  "Cash receipt": "پسووڵەی نەقدی",
  Order: "داواکاری",
  Date: "بەروار",
  Qty: "بڕ",
  Price: "نرخ",
  "Thank you": "سوپاس",
  Cancel: "هەڵوەشاندنەوە",
  Confirm: "پشتڕاستکردنەوە",
  OK: "باشە",
  Close: "داخستن",
  Save: "پاشەکەوتکردن",
  Saving: "پاشەکەوتکردن",
  "Saving…": "پاشەکەوتکردن…",
  Edit: "دەستکاری",
  Delete: "سڕینەوە",
  Action: "کردار",
  Status: "دۆخ",
  Time: "کات",
  Type: "جۆر",
  User: "بەکارهێنەر",
  Name: "ناو",
  "Kurdish name (Sorani)": "ناوی کوردی (سۆرانی)",
  optional: "ئارەزوومەندانە",
  Category: "بەش",
  Station: "وێستگە",
  Configuration: "ڕێکخستن",
  Kitchen: "چێشتخانە",
  Cafe: "کافێ",
  Available: "بەردەستە",
  "Out of stock": "لە کۆگا نەماوە",
  "Make available": "بەردەستی بکە",
  Hide: "شاردنەوە",
  Activate: "چالاککردن",
  Image: "وێنە",
  "Product photo": "وێنەی بەرهەم",
  "Current product photo": "وێنەی ئێستای بەرهەم",
  "Current photo": "وێنەی ئێستا",
  "Remove photo": "لابردنی وێنە",
  "Photo will be removed when you save.":
    "کاتێک پاشەکەوت دەکەیت وێنەکە لادەبرێت.",
  Undo: "گەڕاندنەوە",
  Recipe: "ڕێچکە",
  Ingredients: "پێکهاتەکان",
  Ingredient: "پێکهاتە",
  Quantity: "بڕ",
  "Add ingredient": "پێکهاتە زیاد بکە",
  "Save recipe": "ڕێچکە پاشەکەوت بکە",
  "Loading recipe…": "بارکردنی ڕێچکە…",
  "No ingredients": "هیچ پێکهاتەیەک نییە",
  "This product will not deduct inventory.":
    "ئەم بەرهەمە لە کۆگا کەم ناکاتەوە.",
  "Menu management": "بەڕێوەبردنی مینیو",
  "Search menu items…": "گەڕان لە بەرهەمەکانی مینیو…",
  "Search menu items": "گەڕان لە بەرهەمەکانی مینیو",
  "No matching menu items": "هیچ بەرهەمێکی هاوتا نەدۆزرایەوە",
  "Try another name, category, or station.":
    "ناو، بەش یان وێستگەیەکی تر تاقی بکەرەوە.",
  "Edit categories": "دەستکاری بەشەکان",
  "New category": "بەشی نوێ",
  "Save category": "بەش پاشەکەوت بکە",
  "Save changes": "گۆڕانکارییەکان پاشەکەوت بکە",
  Active: "چالاک",
  Inactive: "ناچالاک",
  "Every category needs an English name.":
    "هەر بەشێک پێویستی بە ناوێکی ئینگلیزی هەیە.",
  "New menu item": "بەرهەمی نوێی مینیو",
  "Edit menu item": "دەستکاری بەرهەمی مینیو",
  "Save menu item": "بەرهەم پاشەکەوت بکە",
  "Display order": "ڕیزبەندی پیشاندان",
  "Preparation station": "وێستگەی ئامادەکردن",
  "Available for sale": "بەردەست بۆ فرۆشتن",
  "Visible on the menu": "لە مینیو پیشان بدرێت",
  Item: "ماددە",
  Unit: "یەکە",
  "On hand": "بەردەست",
  Minimum: "کەمترین",
  Cost: "تێچوو",
  State: "دۆخ",
  Adjust: "ڕێکخستن",
  "View movements": "بینینی جووڵەکان",
  "View stock": "بینینی کۆگا",
  "New inventory item": "ماددەی نوێی کۆگا",
  "Edit inventory item": "دەستکاری ماددەی کۆگا",
  "Ingredient name": "ناوی پێکهاتە",
  "Base unit": "یەکەی بنەڕەتی",
  "Purchase cost (IQD)": "تێچووی کڕین (دینار)",
  "Item is active": "ماددەکە چالاکە",
  "Save item": "ماددە پاشەکەوت بکە",
  "Adjust stock": "ڕێکخستنی کۆگا",
  "Adjustment type": "جۆری ڕێکخستن",
  "Add stock": "زیادکردنی کۆگا",
  "Remove stock": "کەمکردنەوەی کۆگا",
  "Record waste": "تۆمارکردنی بەفیڕۆچوو",
  "Positive correction": "ڕاستکردنەوەی زیادکردن",
  "Reason or note": "هۆکار یان تێبینی",
  "Save adjustment": "ڕێکخستن پاشەکەوت بکە",
  Change: "گۆڕان",
  Before: "پێشتر",
  After: "دوای",
  Actor: "ئەنجامدەر",
  Note: "تێبینی",
  Supplier: "دابینکەر",
  "Created by": "دروستکراوە لەلایەن",
  Purchase: "کڕین",
  "New purchase": "کڕینی نوێ",
  "Inventory item": "ماددەی کۆگا",
  "Purchase date and time": "بەروار و کاتی کڕین",
  "Total cost (IQD)": "کۆی تێچوو (دینار)",
  "Price (IQD)": "نرخ (دینار)",
  "Amount (IQD)": "بڕی پارە (دینار)",
  "Actual cash counted (IQD)": "پارەی نەقدی ژمێردراو (دینار)",
  "Opening cash must be zero or a positive IQD amount.":
    "پارەی سەرەتایی دەبێت سفر یان بڕێکی ئەرێنی بە دینار بێت.",
  "Save purchase": "کڕین پاشەکەوت بکە",
  "Local supplier": "دابینکەری ناوخۆیی",
  "Sales today": "فرۆشتنی ئەمڕۆ",
  "Service today": "خزمەتگوزاریی ئەمڕۆ",
  "Paid orders": "داواکارییە پارەدراوەکان",
  "Open shifts": "شەفتە کراوەکان",
  "Failed prints": "چاپی سەرنەکەوتوو",
  "Low stock": "کۆگای کەم",
  Sales: "فرۆشتن",
  Expenses: "خەرجییەکان",
  "Estimated result": "ئەنجامی خەمڵێنراو",
  Amount: "بڕی پارە",
  Description: "وەسف",
  "Cash in": "پارەی هاتوو",
  "Cash out": "پارەی دەرچوو",
  Expense: "خەرجی",
  Reports: "ڕاپۆرتەکان",
  Today: "ئەمڕۆ",
  Yesterday: "دوێنێ",
  "7 days": "٧ ڕۆژ",
  "30 days": "٣٠ ڕۆژ",
  Custom: "تایبەت",
  Product: "بەرهەم",
  "Product sales": "فرۆشتنی بەرهەم",
  "Category sales": "فرۆشتنی بەش",
  "Average order": "تێکڕای داواکاری",
  Role: "ڕۆڵ",
  Permissions: "دەسەڵاتەکان",
  Password: "وشەی نهێنی",
  "Add user": "زیادکردنی بەکارهێنەر",
  "Edit user": "دەستکاری بەکارهێنەر",
  "Save user": "بەکارهێنەر پاشەکەوت بکە",
  "User permissions": "دەسەڵاتەکانی بەکارهێنەر",
  "Save permissions": "دەسەڵاتەکان پاشەکەوت بکە",
  Cashier: "کاشێر",
  Administrator: "بەڕێوەبەر",
  "No records yet": "هێشتا هیچ تۆمارێک نییە",
  "New activity will appear here.": "چالاکیی نوێ لێرە دەردەکەوێت.",
  "Current stock: {quantity} {unit}": "کۆگای ئێستا: {quantity} {unit}",
  inactive: "ناچالاک",
  "Create an inventory item first.": "سەرەتا ماددەیەک لە کۆگا دروست بکە.",
  "Receive inventory and record its total cost.":
    "کۆگا وەربگرە و کۆی تێچووەکەی تۆمار بکە.",
  "Every stock change is backed by a movement.":
    "هەر گۆڕانکارییەکی کۆگا بە جووڵەیەک تۆمار دەکرێت.",
  "Stock quantities are stored in the shown base unit.":
    "بڕی کۆگا بە یەکەی بنەڕەتیی پیشاندراو هەڵدەگیرێت.",
  "Low-stock level ({unit})": "ئاستی کۆگای کەم ({unit})",
  "Current: {quantity} {unit}": "ئێستا: {quantity} {unit}",
  "Close inventory editor": "داخستنی دەستکاریکەری کۆگا",
  "Close stock adjustment": "داخستنی ڕێکخستنی کۆگا",
  "Close purchase form": "داخستنی فۆڕمی کڕین",
  "Close recipe editor": "داخستنی دەستکاریکەری ڕێچکە",
  "Quantity is entered in each ingredient's base unit.":
    "بڕ بە یەکەی بنەڕەتیی هەر پێکهاتەیەک داخڵ دەکرێت.",
  "Quantity ({unit})": "بڕ ({unit})",
  "Remove {name}": "لابردنی {name}",
  "base unit": "یەکەی بنەڕەتی",
  Kilogram: "کیلۆگرام",
  Gram: "گرام",
  Liter: "لیتر",
  Milliliter: "میلیلیتر",
  Piece: "دانە",
  Box: "کارتۆن",
  Bottle: "بوتڵ",
  "Stock adjustment": "ڕێکخستنی کۆگا",
  "Receive stock and post its financial entry atomically.":
    "کۆگا وەربگرە و تۆماری دارایی لە هەمان کاتدا تۆمار بکە.",
};

let activeLanguage: Language = "en";

export function translate(
  text: string,
  variables?: Record<string, string | number>,
  language = activeLanguage,
): string {
  let result = language === "ckb" ? (ckb[text] ?? text) : text;
  for (const [key, value] of Object.entries(variables ?? {}))
    result = result.replaceAll(`{${key}}`, String(value));
  return result;
}

export function localizedName(
  value: { name: string; nameKu?: string | null },
  language = activeLanguage,
): string {
  return language === "ckb" && value.nameKu?.trim() ? value.nameKu : value.name;
}

type I18nValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: typeof translate;
  name: typeof localizedName;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() =>
    window.localStorage.getItem("cashierOS.language") === "ckb" ? "ckb" : "en",
  );
  activeLanguage = language;
  useEffect(() => {
    activeLanguage = language;
    window.localStorage.setItem("cashierOS.language", language);
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ckb" ? "rtl" : "ltr";
  }, [language]);
  const value = useMemo<I18nValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage: () =>
        setLanguage((current) => (current === "en" ? "ckb" : "en")),
      t: (text, variables) => translate(text, variables, language),
      name: (item) => localizedName(item, language),
    }),
    [language],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("I18nProvider is missing");
  return value;
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { language, toggleLanguage } = useI18n();
  const label = language === "en" ? "کوردی" : "EN";
  return (
    <button
      type="button"
      className={`language-toggle ${compact ? "compact" : ""}`}
      onClick={toggleLanguage}
      aria-label={language === "en" ? "Switch to Sorani" : "Switch to English"}
      title={language === "en" ? "کوردی" : "English"}
    >
      <Languages size={17} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
