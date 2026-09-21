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
  "All time": "هەموو کاتەکان",
  "Recipe quantities are for one selling unit: {unit}.":
    "بڕی پێکهاتەکان بۆ یەک یەکەی فرۆشتنن: {unit}.",
  "Cash Drawer": "سندووقی پارە",
  "Reports & Accounting": "ڕاپۆرت و ژمێریاری",
  "Drawer open": "سندووق کراوەتەوە",
  "Open drawer required": "پێویستە سندووق بکەیتەوە",
  "Open cash drawer": "سندووقی پارە بکەرەوە",
  "Close cash drawer": "سندووقی پارە دابخە",
  "Close drawer form": "فۆڕمی سندووق دابخە",
  "Open cash drawers": "سندووقە کراوەکان",
  "Open a cash drawer with opening cash":
    "سندووقێکی پارە بە بڕی سەرەتایی بکەرەوە",
  "Selling price per unit (IQD)": "نرخی فرۆشتنی یەکە (دینار)",
  "Sold by": "شێوازی فرۆشتن",
  "Fixed quantity (pieces)": "بە دانە",
  "Weight (kg, up to 3 decimals)": "بە کێش (کگم، تا ٣ خانەی دەیی)",
  "Purchase cost per unit (IQD)": "تێچووی کڕینی یەکە (دینار)",
  "Not recorded": "تۆمار نەکراوە",
  "Enter the cost per kg or per piece. Review it when closing the cash drawer.":
    "تێچووی هەر کیلۆ یان دانە بنووسە. لە کاتی داخستنی سندووق پێداچوونەوەی بۆ بکە.",
  "Edit weight": "دەستکاری کێش",
  "Weight (kg)": "کێش (کگم)",
  "Save quantity": "بڕەکە پاشەکەوت بکە",
  kg: "کگم",
  piece: "دانە",
  "Cost of goods": "تێچووی کاڵا",
  "Gross profit": "قازانجی گشتی",
  Margin: "ڕێژەی قازانج",
  "Incomplete cost": "تێچووی ناتەواو",
  "Recorded cost of goods": "تێچووی تۆمارکراوی کاڵا",
  "Net profit": "قازانجی پاک",
  "Gross margin": "ڕێژەی قازانجی گشتی",
  "Return on recorded costs": "گەڕانەوە لەسەر تێچووی تۆمارکراو",
  "Some sales have no recorded cost. Profit and return are incomplete until costs are recorded.":
    "تێچووی هەندێک فرۆشتن تۆمار نەکراوە. تا تێچوو تۆمار نەکرێت قازانج و گەڕانەوە ناتەواون.",
  "Net profit = sales + service − cost of goods − recorded expenses. Return = net profit / (cost of goods + expenses). Cash deposits and withdrawals do not change profit.":
    "قازانجی پاک = فرۆشتن + خزمەتگوزاری − تێچووی کاڵا − خەرجی تۆمارکراو. گەڕانەوە = قازانجی پاک / (تێچووی کاڵا + خەرجی). زیادکردن و دەرهێنانی پارە قازانج ناگۆڕێت.",
  "Cash & expense ledger": "تۆماری پارە و خەرجی",
  "Review costs & close cash drawer": "پێداچوونەوەی تێچوو و داخستنی سندووق",
  "Review the purchase cost per kg or piece for this drawer. These costs apply to its sales and become the default for future sales. Closed drawers stay unchanged.":
    "تێچووی کڕینی هەر کیلۆ یان دانە بۆ ئەم سندووقە بپشکنە. ئەم تێچووانە بۆ فرۆشتنەکانی ئەم سندووقە و فرۆشتنی داهاتوو بەکاردێن. سندووقە داخراوەکان ناگۆڕێن.",
  "Average selling price": "تێکڕای نرخی فرۆشتن",
  "Purchase cost": "تێچووی کڕین",
  "No paid sales in this cash drawer.":
    "هیچ فرۆشتنێکی پارەدراو لەم سندووقە نییە.",
  "Leave blank to keep existing sale costs. Sales without costs will be marked incomplete in reports.":
    "بەتاڵی بهێڵەوە بۆ پاراستنی تێچووی ئێستای فرۆشتن. فرۆشتنی بێ تێچوو لە ڕاپۆرتدا بە ناتەواو پیشان دەدرێت.",
  "Confirm costs & close drawer": "تێچوو پشتڕاست بکەرەوە و سندووق دابخە",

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
  Save: "Save",
  Saving: "Saving",
  "Saving…": "Saving…",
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
  "Save recipe": "Save recipe",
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
  "Save category": "Save category",
  "Save changes": "Save changes",
  Active: "چالاک",
  Inactive: "ناچالاک",
  "Every category needs an English name.":
    "هەر بەشێک پێویستی بە ناوێکی ئینگلیزی هەیە.",
  "New menu item": "بەرهەمی نوێی مینیو",
  "Edit menu item": "دەستکاری بەرهەمی مینیو",
  "Save menu item": "Save menu item",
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
  "Save item": "Save item",
  "Adjust stock": "ڕێکخستنی کۆگا",
  "Adjustment type": "جۆری ڕێکخستن",
  "Add stock": "زیادکردنی کۆگا",
  "Remove stock": "کەمکردنەوەی کۆگا",
  "Record waste": "تۆمارکردنی بەفیڕۆچوو",
  "Positive correction": "ڕاستکردنەوەی زیادکردن",
  "Reason or note": "هۆکار یان تێبینی",
  "Save adjustment": "Save adjustment",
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
  "Opening cash must be zero or a positive IQD amount.":
    "پارەی سەرەتایی دەبێت سفر یان بڕێکی ئەرێنی بە دینار بێت.",
  "Save purchase": "Save purchase",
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
  "Save user": "Save user",
  "User permissions": "دەسەڵاتەکانی بەکارهێنەر",
  "Save permissions": "Save permissions",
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
  "Save printer": "Save printer",
  "Today’s restaurant activity at a glance.":
    "چالاکیی ئەمڕۆی چێشتخانە بە کورتی.",
  "FIRST-RUN CHECKLIST": "لیستی پشکنینی یەکەم بەکارهێنان",
  "Finish restaurant setup": "ڕێکخستنی چێشتخانە تەواو بکە",
  "Use the matching sidebar modules; no configuration files are required.":
    "بەشە پەیوەندیدارەکانی لاتەنیشت بەکاربهێنە؛ هیچ فایلێکی ڕێکخستن پێویست نییە.",
  "Create menu categories": "بەشەکانی مینیو دروست بکە",
  "Add menu items and routes": "بەرهەمەکانی مینیو و ئاراستەی چاپ زیاد بکە",
  "Add inventory and recipes if used":
    "ئەگەر بەکاردێت کۆگا و ڕێچکەکان زیاد بکە",
  "Configure Cashier, Kitchen and Cafe printers":
    "چاپکەرەکانی کاشێر، چێشتخانە و کافێ ڕێکبخە",
  "Open a cashier shift with opening cash":
    "شەفتی کاشێر بە پارەی سەرەتایی بکەرەوە",
  "Immutable paid-order and cash history.":
    "مێژووی نەگۆڕی داواکاریی پارەدراو و نەقد.",
  Items: "دانەکان",
  Reprint: "دووبارە چاپکردن",
  Void: "هەڵوەشاندنەوە",
  "Receipt added to the print queue.": "پسووڵە زیادکرا بۆ ڕیزی چاپ.",
  "Reason for voiding this paid order":
    "هۆکاری هەڵوەشاندنەوەی ئەم داواکارییە پارەدراوە",
  "Void this order and create compensating cash and stock records?":
    "ئەم داواکارییە هەڵبوەشێتەوە و تۆماری پێچەوانەی نەقد و کۆگا دروست بکرێت؟",
  "Enter your Admin password or PIN to authorize this void":
    "وشەی نهێنی یان PINی بەڕێوەبەر بنووسە بۆ ڕێگەدان بە هەڵوەشاندنەوە.",
  "Restaurant cash and financial ledger for the last 30 days.":
    "سندووقی نەقد و دەپتەری دارایی چێشتخانە بۆ ٣٠ ڕۆژی ڕابردوو.",
  "Last 30 days": "٣٠ ڕۆژی ڕابردوو",
  "Last 7 days": "٧ ڕۆژی ڕابردوو",
  "Exports contain structured management data.":
    "فایلە دەرکراوەکان داتای ڕێکخراوی بەڕێوەبردن لەخۆدەگرن.",
  "Export PDF": "دەرکردن بە PDF",
  "Export XLSX": "دەرکردن بە XLSX",
  "From date (YYYY-MM-DD)": "لە بەرواری (YYYY-MM-DD)",
  "To date (YYYY-MM-DD)": "تا بەرواری (YYYY-MM-DD)",
  "Users & permissions": "بەکارهێنەران و دەسەڵاتەکان",
  "Role permissions are enforced in the main process.":
    "دەسەڵاتی ڕۆڵەکان لە پرۆسەی سەرەکی جێبەجێ دەکرێت.",
  "Display name": "ناوی پیشاندان",
  "New password (optional)": "وشەی نهێنی نوێ (ئارەزوومەندانە)",
  "PIN (optional)": "PIN (ئارەزوومەندانە)",
  "New PIN (optional)": "PINی نوێ (ئارەزوومەندانە)",
  "User can sign in": "بەکارهێنەر دەتوانێت بچێتە ژوورەوە",
  "Leave password and PIN blank to keep them unchanged.":
    "وشەی نهێنی و PIN بەتاڵ بهێڵەوە تا نەگۆڕدرێن.",
  "A password or PIN is required.": "وشەی نهێنی یان PIN پێویستە.",
  "Enter a password or a 4–8 digit PIN for the new user.":
    "وشەی نهێنی یان PINێکی ٤–٨ ژمارەیی بۆ بەکارهێنەری نوێ بنووسە.",
  "Printers & queue": "چاپکەرەکان و ڕیزی چاپ",
  "Customer, kitchen, and café jobs remain durable through failures.":
    "ئەرکەکانی کڕیار، چێشتخانە و کافێ لە کاتی هەڵەدا دەپارێزرێن.",
  "Add printer": "زیادکردنی چاپکەر",
  "Edit printer": "دەستکاری چاپکەر",
  "Printer name": "ناوی چاپکەر",
  Destination: "ئاراستە",
  "Connection type": "جۆری پەیوەندی",
  "Windows printer": "چاپکەری ویندۆز",
  "Network printer (TCP)": "چاپکەری تۆڕ (TCP)",
  Port: "پۆرت",
  "Printer is active": "چاپکەرەکە چالاکە",
  "Configure the destination and printer connection.":
    "ئاراستە و پەیوەندی چاپکەر ڕێکبخە.",
  "Close printer form": "داخستنی فۆڕمی چاپکەر",
  "Test print": "تاقیکردنەوەی چاپ",
  "Test print sent successfully.": "چاپی تاقیکردنەوە بە سەرکەوتوویی نێردرا.",
  "Print queue": "ڕیزی چاپ",
  queued: "لە ڕیزدایە",
  failed: "سەرنەکەوتوو",
  "Last success": "دوا چاپی سەرکەوتوو",
  Never: "هەرگیز",
  Retry: "دووبارە هەوڵدانەوە",
  Attempts: "هەوڵەکان",
  Created: "دروستکراو",
  Job: "ئەرک",
  'Delete printer "{name}"? Existing print-job history will be kept.':
    "چاپکەری «{name}» بسڕدرێتەوە؟ مێژووی ئەرکەکانی چاپ دەپارێزرێت.",
  "Audit logs": "تۆمارەکانی پشکنین",
  "System logs": "تۆمارەکانی سیستەم",
  "Business-critical changes and actors.":
    "گۆڕانکارییە گرنگە بازرگانییەکان و ئەنجامدەران.",
  "Meaningful application interactions and operational events.":
    "مامەڵە گرنگەکانی بەرنامە و ڕووداوە کارپێکردنییەکان.",
  "Filter by user, date, module, action, event, order or entity":
    "پاڵاوتن بەپێی بەکارهێنەر، بەروار، بەش، کردار، ڕووداو، داواکاری یان تۆمار",
  "Type to filter logs…": "بۆ پاڵاوتنی تۆمارەکان بنووسە…",
  Event: "ڕووداو",
  Metadata: "زانیاریی زیادە",
  System: "سیستەم",
  "Backup & restore": "پاڵپشت و گەڕاندنەوە",
  "Verified database and media snapshots stored locally.":
    "وێنەی پشتڕاستکراوەی بنکەدراوە و میدیا بە ناوخۆیی هەڵدەگیرێت.",
  "Restore backup": "گەڕاندنەوەی پاڵپشت",
  "Backup to USB": "پاڵپشت بۆ USB",
  "Create backup": "دروستکردنی پاڵپشت",
  "Verifying…": "پشتڕاستکردنەوە…",
  "DANGER ZONE": "ناوچەی مەترسی",
  "Start with a clean slate": "دەستپێکردن بە داتای پاک",
  "Clear test-period orders and transactional data while keeping users, menu, printers, settings, and backup files.":
    "داواکاری و داتای مامەڵەکانی ماوەی تاقیکردنەوە پاک بکەرەوە، بەڵام بەکارهێنەران، مینیو، چاپکەرەکان، ڕێکخستنەکان و فایلە پاڵپشتەکان بپارێزە.",
  "Clear test data": "پاککردنەوەی داتای تاقیکردنەوە",
  "Show data reset options": "پیشاندانی هەڵبژاردەکانی پاککردنەوەی داتا",
  "Hide data reset options": "شاردنەوەی هەڵبژاردەکانی پاککردنەوەی داتا",
  "This permanently clears orders, shifts, accounting, purchases, print jobs, logs, and stock quantities. A verified emergency backup will be created first. Type RESET to continue.":
    "ئەم کردارە بە هەمیشەیی داواکاری، شەفت، ژمێریاری، کڕین، ئەرکی چاپ، تۆمار و بڕی کۆگا پاک دەکاتەوە. سەرەتا پاڵپشتێکی فریاکەوتنی پشتڕاستکراو دروست دەکرێت. بۆ بەردەوامبوون RESET بنووسە.",
  "Reset cancelled. Type RESET exactly.":
    "پاککردنەوە هەڵوەشایەوە. RESET بە هەمان شێوە بنووسە.",
  "Enter your Admin password or PIN to authorize the clean slate":
    "وشەی نهێنی یان PINی بەڕێوەبەر بنووسە بۆ ڕێگەدان بە پاککردنەوە.",
  "Test data was cleared. Emergency backup saved at: {path}":
    "داتای تاقیکردنەوە پاککرایەوە. پاڵپشتی فریاکەوتن لێرە هەڵگیرا: {path}",
  "Restaurant settings": "ڕێکخستنەکانی چێشتخانە",
  "Changes are versioned and audited; paid orders keep their historical values.":
    "گۆڕانکارییەکان وەشان و پشکنینیان هەیە؛ داواکارییە پارەدراوەکان بەها مێژووییەکانیان دەپارێزن.",
  "Receipt footer": "پێپەڕەی پسووڵە",
  "Service charge %": "ڕێژەی خزمەتگوزاری %",
  "Allow negative stock": "ڕێگەدان بە کۆگای نەرێنی",
  "Cashier shifts": "شەفتەکانی کاشێر",
  "Opening, expected, actual, and cash differences.":
    "پارەی سەرەتایی، چاوەڕوانکراو، ڕاستەقینە و جیاوازیی نەقد.",
  Opened: "کراوەتەوە",
  Opening: "سەرەتایی",
  Expected: "چاوەڕوانکراو",
  Actual: "ڕاستەقینە",
  Difference: "جیاوازی",
  "Close shift": "داخستنی شەفت",
  "Actual cash counted (IQD)": "پارەی نەقدی ژمێردراو (دینار)",
  ACTIVE: "چالاک",
  DISABLED: "ناچالاک",
  PAID: "پارەدراو",
  VOIDED: "هەڵوەشاوە",
  OPEN: "کراوە",
  CLOSED: "داخراو",
  PENDING: "چاوەڕوان",
  PRINTING: "لە چاپدایە",
  PRINTED: "چاپکراو",
  FAILED: "سەرنەکەوتوو",
  CANCELLED: "هەڵوەشاوە",
  CASHIER: "کاشێر",
  KITCHEN: "چێشتخانە",
  CAFE: "کافێ",
  WINDOWS: "ویندۆز",
  "4–8 digits": "٤–٨ ژمارە",
  "At least 8 characters": "لانیکەم ٨ پیت",
  "Close dialog": "داخستنی پەنجەرە",
  "Close permissions editor": "داخستنی دەستکاریکەری دەسەڵات",
  "Close shift form": "داخستنی فۆڕمی شەفت",
  "Close user editor": "داخستنی دەستکاریکەری بەکارهێنەر",
  "Create a category, then add the first item.":
    "بەشێک دروست بکە، پاشان یەکەم بەرهەم زیاد بکە.",
  "Create inventory ingredients first.": "سەرەتا پێکهاتەکانی کۆگا دروست بکە.",
  "Decrease {name} quantity": "بڕی {name} کەم بکە",
  "Delete “{name}”? Its movement and purchase history will be kept.":
    "«{name}» بسڕدرێتەوە؟ مێژووی جووڵە و کڕینەکانی دەپارێزرێت.",
  "Each ingredient can only appear once in a recipe.":
    "هەر پێکهاتەیەک تەنها جارێک دەتوانێت لە ڕێچکەدا بێت.",
  "Enter the cash currently inside the drawer. Use zero if the drawer is empty.":
    "بڕی نەقدی ئێستای ناو سندوق بنووسە. ئەگەر بەتاڵە سفر بەکاربهێنە.",
  "Enter your Admin password or PIN to authorize restore":
    "وشەی نهێنی یان PINی بەڕێوەبەر بنووسە بۆ ڕێگەدان بە گەڕاندنەوە.",
  "Every ingredient quantity must be a positive whole number.":
    "بڕی هەر پێکهاتەیەک دەبێت ژمارەیەکی تەواوی ئەرێنی بێت.",
  "IP address": "ناونیشانی IP",
  "Increase {name} quantity": "بڕی {name} زیاد بکە",
  "Menu item": "بەرهەمی مینیو",
  "No menu items yet": "هێشتا هیچ بەرهەمێکی مینیو نییە",
  "One menu powers cashier cards, recipes and printer routing.":
    "یەک مینیو کارتەکانی کاشێر، ڕێچکەکان و ئاراستەی چاپ بەڕێوەدەبات.",
  "Order #{number} completed and sent to the print queue.":
    "داواکاری #{number} تەواو بوو و نێردرا بۆ ڕیزی چاپ.",
  Print: "چاپکردن",
  "Restart the application. If the problem continues, contact the administrator.":
    "بەرنامەکە دووبارە بکەرەوە. ئەگەر کێشەکە بەردەوام بوو پەیوەندی بە بەڕێوەبەرەوە بکە.",
  "Restore a backup? cashierOS will first create an emergency backup, verify the selected archive, and restart.":
    "پاڵپشتێک بگەڕێندرێتەوە؟ cashierOS سەرەتا پاڵپشتێکی فریاکەوتن دروست دەکات، فایلە هەڵبژێردراوەکە پشتڕاست دەکاتەوە و دووبارە دەکرێتەوە.",
  "Starting cashierOS…": "cashierOS دەست پێدەکات…",
  "The secure desktop connection did not load.":
    "پەیوەندی پارێزراوی سەر مێز بارنەبوو.",
  "Windows printer name": "ناوی چاپکەر لە ویندۆز",
  "cashierOS could not start": "cashierOS نەیتوانی دەست پێبکات",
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
